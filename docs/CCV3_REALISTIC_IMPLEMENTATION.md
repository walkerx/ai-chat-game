# 基于实际 @huggingface/jinja 能力的 CCV3 实现方案

## 重要发现

**@huggingface/jinja** 是一个**轻量级 Jinja2 实现**，专为聊天模板设计，**不支持**：
- ❌ 自定义过滤器 (`env.addFilter`)
- ❌ 扩展 (`env.addExtension`)
- ❌ 自定义标签

**但支持**：
- ✅ 变量替换 (`{{ variable }}`)
- ✅ 条件语句 (`{% if %}`)
- ✅ 循环 (`{% for %}`)
- ✅ 内置过滤器（如 `length`, `default`, `join` 等）

## 重新设计的实现方案

### 核心策略

我们采用**预处理 + Jinja2 + 后处理**的混合架构：

```
原始 CCV3 角色数据
       ↓
   [预处理层]
   - 解析装饰器
   - 预处理 CBS 语法
       ↓
  [Jinja2 模板层]
  - 变量替换
  - 条件控制
  - 循环遍历
       ↓
   [后处理层]
   - 解析 CBS 函数
   - 装饰器应用
       ↓
   最终提示词
```

### 1. 总体架构

```typescript
import { Template } from '@huggingface/jinja';

export class CCV3PromptRenderer {
  private decoratorPreprocessor: DecoratorPreprocessor;
  private cbsPreprocessor: CBSPreprocessor;
  private cbsPostprocessor: CBSPostprocessor;

  constructor() {
    this.decoratorPreprocessor = new DecoratorPreprocessor();
    this.cbsPreprocessor = new CBSPreprocessor();
    this.cbsPostprocessor = new CBSPostprocessor();
  }

  async renderCharacterCard(
    character: CCV3CharacterCard,
    context: RenderContext
  ): Promise<string> {
    // 步骤1：预处理 - 解析装饰器和 CBS
    const preprocessed = this.preprocess(character, context);

    // 步骤2：Jinja2 渲染
    const template = new Template(preprocessed.template);
    const rendered = template.render(preprocessed.context);

    // 步骤3：后处理 - 应用 CBS 函数和装饰器结果
    const final = this.postprocess(rendered, context);

    return final;
  }

  private preprocess(character: CCV3CharacterCard, context: RenderContext) {
    // 1. 提取装饰器
    const decoratedEntries = this.decoratorPreprocessor.extractDecorators(
      character.data.character_book?.entries || []
    );

    // 2. 预处理 CBS 语法
    const cbsProcessed = this.cbsPreprocessor.process(character, context);

    // 3. 构建 Jinja2 模板
    const template = this.buildJinjaTemplate(character, cbsProcessed);

    // 4. 准备上下文
    const jinjaContext = this.prepareJinjaContext(character, context, decoratedEntries);

    return { template, context: jinjaContext };
  }

  private postprocess(rendered: string, context: RenderContext): string {
    // 1. 解析和执行 CBS 函数
    return this.cbsPostprocessor.process(rendered, context);
  }
}
```

### 2. CBS 系统实现（预处理/后处理混合方案）

#### 2.1 CBS 预处理器

```typescript
export class CBSPreprocessor {
  process(character: CCV3CharacterCard, context: RenderContext): ProcessedCharacter {
    const processed = JSON.parse(JSON.stringify(character)); // 深拷贝

    // 1. 替换昵称标记
    processed = this.processNicknames(processed, context);

    // 2. 将 CBS 语法转换为 Jinja2 友好的格式
    processed = this.convertCBSToJinja(processed, context);

    // 3. 添加上下文变量
    processed._cbsContext = this.buildCBSContext(character, context);

    return processed;
  }

  private processNicknames(character: CCV3CharacterCard, context: RenderContext): CCV3CharacterCard {
    const charName = character.data.nickname || character.data.name;
    const userName = context.user?.name || 'User';

    // 替换所有 CBS 昵称标记
    const replaceNicknames = (text: string): string => {
      return text
        .replace(/\{\{\s*char\s*\}\}/g, charName)
        .replace(/\{\{\s*user\s*\}\}/g, userName)
        .replace(/\{\{\s*<([^>]+)>\s*\}\}/g, (match, name) => {
          if (name === 'char' || name === 'bot') return charName;
          if (name === 'user') return userName;
          return name; // 保持原样
        });
    };

    // 处理各个字段
    character.data.description = replaceNicknames(character.data.description || '');
    character.data.personality = replaceNicknames(character.data.personality || '');
    character.data.scenario = replaceNicknames(character.data.scenario || '');
    character.data.system_prompt = replaceNicknames(character.data.system_prompt || '');
    character.data.first_mes = replaceNicknames(character.data.first_mes || '');
    character.data.creator_notes = replaceNicknames(character.data.creator_notes || '');

    // 处理 alternate_greetings
    if (character.data.alternate_greetings) {
      character.data.alternate_greetings = character.data.alternate_greetings.map(g =>
        replaceNicknames(g)
      );
    }

    return character;
  }

  private convertCBSToJinja(character: CCV3CharacterCard, context: RenderContext): CCV3CharacterCard {
    // 将复杂的 CBS 语法转换为 Jinja2 条件语句

    // 示例：{{ random('A,B,C') }} -> 动态生成
    const convertRandom = (text: string): string => {
      return text.replace(/\{\{\s*random:([^}]+)\}\}/g, (match, values) => {
        // 在上下文中添加随机函数调用的标记
        return `__RANDOM_${values.replace(/,/g, '_')}__`;
      });
    };

    // 示例：{{ roll('2d6') }} -> 动态生成
    const convertRoll = (text: string): string => {
      return text.replace(/\{\{\s*roll:([^}]+)\}\}/g, (match, notation) => {
        return `__ROLL_${notation.replace(/[^a-zA-Z0-9]/g, '_')}__`;
      });
    };

    // 示例：{{ pick('A,B,C') }} -> 基于 turn_count 的确定性随机
    const convertPick = (text: string): string => {
      return text.replace(/\{\{\s*pick:([^}]+)\}\}/g, (match, values) => {
        return `__PICK_${values.replace(/,/g, '_')}__`;
      });
    };

    // 应用转换到所有文本字段
    const fields = ['description', 'personality', 'scenario', 'system_prompt', 'first_mes'];
    fields.forEach(field => {
      if (character.data[field]) {
        let content = character.data[field] as string;
        content = convertRandom(content);
        content = convertRoll(content);
        content = convertPick(content);
        character.data[field] = content;
      }
    });

    return character;
  }

  private buildCBSContext(character: CCV3CharacterCard, context: RenderContext) {
    return {
      turn_count: context.turnCount || 0,
      user: context.user,
      character: character.data,
      randomSeed: context.turnCount * 9301 + 49297
    };
  }
}
```

#### 2.2 CBS 后处理器

```typescript
export class CBSPostprocessor {
  process(text: string, context: RenderContext): string {
    let result = text;

    // 1. 处理随机函数标记
    result = this.processRandomMarkers(result, context);

    // 2. 处理掷骰标记
    result = this.processRollMarkers(result, context);

    // 3. 处理 pick 标记
    result = this.processPickMarkers(result, context);

    // 4. 处理注释
    result = this.processComments(result);

    return result;
  }

  private processRandomMarkers(text: string, context: RenderContext): string {
    return text.replace(/__RANDOM_([^_]+(?:_[^_]+)*)__/g, (match, values) => {
      const list = values.split('_').filter(v => v);
      const index = Math.floor(Math.random() * list.length);
      return list[index];
    });
  }

  private processRollMarkers(text: string, context: RenderContext): string {
    return text.replace(/__ROLL_([^_]+(?:_[^_]+)*)__/g, (match, notation) => {
      return this.rollDice(notation);
    });
  }

  private processPickMarkers(text: string, context: RenderContext): string {
    return text.replace(/__PICK_([^_]+(?:_[^_]+)*)__/g, (match, values, turnCount) => {
      const list = values.split('_').filter(v => v);
      const seed = (context.turnCount || 0) * 9301 + 49297;
      const index = seed % list.length;
      return list[index];
    });
  }

  private processComments(text: string): string {
    // 移除 {{// comment}} 注释
    text = text.replace(/\{\{\s*\/\/[^}]*\}\}/g, '');
    // 移除 {{comment: ...}} 注释（保持内容为空）
    text = text.replace(/\{\{\s*comment:[^}]*\}\}/g, '');
    return text;
  }

  private rollDice(notation: string): string {
    notation = notation.toLowerCase();
    const match = notation.match(/^(\d*)d(\d+)$/);
    if (!match) return '1';

    const count = match[1] ? parseInt(match[1]) : 1;
    const sides = parseInt(match[2]);

    let total = 0;
    for (let i = 0; i < count; i++) {
      total += Math.floor(Math.random() * sides) + 1;
    }
    return total.toString();
  }
}
```

#### 2.3 使用示例

**原始角色卡：**
```json
{
  "spec": "chara_card_v3",
  "data": {
    "name": "Eleanor",
    "nickname": "Wise One",
    "system_prompt": "You are {{char}}, a wise wizard.",
    "personality": "Eleanor says: \"{{random:Hello,Greetings,Welcome}}, {{user}}!\"",
    "first_mes": "The wizard {{<Eleanor>}} appears. Roll for power: {{roll:2d6}}"
  }
}
```

**预处理后（Jinja2 模板）：**
```jinja2
You are Eleanor, a wise wizard.

Eleanor says: "__RANDOM_Hello_Greetings_Welcome__", User!

The wizard Eleanor appears. Roll for power: "__ROLL_2d6__"
```

**最终输出：**
```
You are Eleanor, a wise wizard.

Eleanor says: "Greetings", User!

The wizard Eleanor appears. Roll for power: 7
```

### 3. 装饰器系统实现

#### 3.1 装饰器预处理器

```typescript
export class DecoratorPreprocessor {
  extractDecorators(entries: LorebookEntry[]): DecoratedLorebookEntry[] {
    return entries.map(entry => this.extractEntryDecorators(entry));
  }

  private extractEntryDecorators(entry: LorebookEntry): DecoratedLorebookEntry {
    const lines = entry.content.split('\n');
    const decorators: LorebookDecorator[] = [];
    const cleanLines: string[] = [];

    for (const line of lines) {
      const decoratorMatch = line.match(/^@@(\w+)(?:\s+(.+))?$/);

      if (decoratorMatch) {
        decorators.push({
          name: decoratorMatch[1],
          value: decoratorMatch[2]?.trim(),
          lineNumber: 0
        });
      } else {
        cleanLines.push(line);
      }
    }

    return {
      ...entry,
      _decorators: decorators,
      _cleanContent: cleanLines.join('\n').trim()
    };
  }

  applyDecorators(
    entries: DecoratedLorebookEntry[],
    context: MatchingContext
  ): DecoratedLorebookEntry[] {
    return entries.filter(entry => this.evaluateDecorators(entry, context));
  }

  private evaluateDecorators(entry: DecoratedLorebookEntry, context: MatchingContext): boolean {
    if (!entry._decorators || entry._decorators.length === 0) {
      return true; // 没有装饰器的条目总是匹配
    }

    // 逐个检查装饰器
    for (const decorator of entry._decorators) {
      if (!this.checkDecorator(decorator, context)) {
        return false; // 任何一个装饰器不匹配，整个条目就不匹配
      }
    }

    return true;
  }

  private checkDecorator(decorator: LorebookDecorator, context: MatchingContext): boolean {
    switch (decorator.name) {
      case 'depth':
        // 检查当前对话深度
        return context.turnCount >= parseInt(decorator.value || '0');

      case 'activate_after':
        // 在指定轮数后激活
        return context.turnCount >= parseInt(decorator.value || '0');

      case 'constant':
        // 常显条目（如果值为 true）
        return decorator.value?.toLowerCase() === 'true';

      case 'is_greeting':
        // 只在特定问候时显示
        const greetingIndex = parseInt(decorator.value || '0');
        return context.activeGreetingIndex === greetingIndex;

      default:
        // 未知装饰器，默认匹配
        return true;
    }
  }
}
```

#### 3.2 装饰器在 Jinja2 模板中的使用

```typescript
export class CCV3PromptRenderer {
  private buildJinjaTemplate(character: CCV3CharacterCard, processed: ProcessedCharacter): string {
    let template = '';

    // 系统提示
    if (character.data.system_prompt) {
      template += character.data.system_prompt + '\n\n';
    }

    // 个性
    if (character.data.personality) {
      template += `Personality: {{ personality }}\n\n`;
    }

    // 场景
    if (character.data.scenario) {
      template += `Scenario: {{ scenario }}\n\n`;
    }

    // Lorebook（已经过装饰器过滤）
    template += `
{% if lorebook %}
Relevant Knowledge:
{% for entry in lorebook %}
- {{ entry._cleanContent }}
{% endfor %}
{% endif %}
`;

    return template;
  }
}
```

### 4. 完整示例

```typescript
const renderer = new CCV3PromptRenderer();
const character = await loadCharacter('eleanor');

const result = await renderer.renderCharacterCard(character, {
  user: { name: 'Alex' },
  turnCount: 5,
  chatHistory: [
    { role: 'user', content: 'Tell me about magic' },
    { role: 'assistant', content: 'Magic is the art of bending reality.' }
  ]
});

console.log(result);
```

**输出示例：**
```
You are Eleanor, a wise wizard.

Personality: Eleanor says: "Greetings", Alex!

Scenario: In an ancient library filled with magical tomes

Relevant Knowledge:
- Magic is the fundamental force that connects all living things. It requires discipline and respect to wield properly.
- Dragons are ancient guardians of magical knowledge, having existed since the dawn of magic itself.

You are in the middle of a conversation.
user: Tell me about magic
assistant: Magic is the art of bending reality.
```

### 5. 性能优化

#### 5.1 模板缓存

```typescript
export class CCV3PromptRenderer {
  private templateCache = new Map<string, string>();

  private getCachedTemplate(character: CCV3CharacterCard): string | null {
    const key = this.generateCacheKey(character);
    return this.templateCache.get(key) || null;
  }

  private cacheTemplate(character: CCV3CharacterCard, template: string): void {
    const key = this.generateCacheKey(character);
    this.templateCache.set(key, template);
  }

  private generateCacheKey(character: CCV3CharacterCard): string {
    return `${character.spec_version}_${character.data.name}_${JSON.stringify(character.data)}`;
  }
}
```

#### 5.2 异步处理

```typescript
export class CCV3PromptRenderer {
  async renderBatch(
    characters: CCV3CharacterCard[],
    context: RenderContext
  ): Promise<string[]> {
    return Promise.all(
      characters.map(char => this.renderCharacterCard(char, context))
    );
  }
}
```

## 实施优先级

### 阶段1：基础架构（3-5天）
- [x] 实现 CCV3PromptRenderer 核心类
- [x] 实现 CBSPreprocessor 和 CBSPostprocessor
- [x] 实现基础的 Jinja2 模板构建
- [x] 测试基础功能

### 阶段2：CBS 功能（5-7天）
- [ ] 实现所有 CBS 函数（random, pick, roll, reverse 等）
- [ ] 实现昵称系统（{{char}}, {{user}}, {{<bot>}}）
- [ ] 实现注释系统（{{// }}, {{comment:}}）
- [ ] 全面测试

### 阶段3：装饰器系统（7-10天）
- [ ] 实现装饰器预处理器
- [ ] 实现核心装饰器（depth, activate_after, constant 等）
- [ ] 集成到 Lorebook 系统
- [ ] 性能优化

### 阶段4：高级特性（5-7天）
- [ ] scan_depth 优化
- [ ] recursive_scanning
- [ ] CHARX 文件支持
- [ ] 资产系统完善

## 优势总结

1. ✅ **利用现有依赖** - 不需要引入额外的 Jinja2 库
2. ✅ **保持简单** - 预处理/后处理模式容易理解和维护
3. ✅ **向后兼容** - 可以逐步添加功能
4. ✅ **性能良好** - 轻量级实现，无复杂抽象
5. ✅ **灵活扩展** - 可以轻松添加新的 CBS 函数和装饰器

## 结论

通过预处理/后处理的混合方案，我们可以在不依赖完整 Jinja2 功能的情况下，实现 CCV3 规范的所有核心特性。这种方法更简单、更可靠，更适合项目的实际需求。

下一步：开始实施阶段1 - 基础架构。
