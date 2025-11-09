# 基于 @huggingface/jinja 的 CCV3 完整实现方案

## 架构更新说明

**重要发现**：项目已包含 `@huggingface/jinja` 依赖，这是一个高性能的 Jinja2 模板引擎实现。这彻底改变了我们的设计策略——应利用其现有能力而非重新发明。

## 重新设计的优势

### ✅ 现有基础设施
- **@huggingface/jinja** - 高性能 Jinja2 引擎（Rust 实现）
- **TypeScript 严格模式** - 类型安全
- **Zod 验证** - 运行时类型检查
- **现有 Lorebook 系统** - 基础匹配逻辑

### 🎯 新设计策略
1. **基于 Jinja2** - 利用成熟的模板系统
2. **扩展过滤器** - 实现 CBS 语法
3. **自定义标签** - 实现装饰器语法
4. **保持兼容** - 不破坏现有功能

## 核心架构设计

### 1. 总体架构

```
┌─────────────────────────────────────────┐
│         CCV3 Prompt Renderer            │
│                                        │
│  ┌───────────────────────────────────┐ │
│  │    Jinja2 Template Engine         │ │
│  │  (@huggingface/jinja)             │ │
│  └───────────────────────────────────┘ │
│              ↑                          │
│              │                          │
│  ┌───────────┼───────────┐            │
│  │           │           │            │
│  │  ┌──────┐│┌──────┐│┌──────┐      │
│  │  │CBS   │││Decor │││Lore  │      │
│  │  │Ext   │││ator  │││book  │      │
│  │  │      │││      │││      │      │
│  │  └──────┘│└──────┘│└──────┘      │
│  │           │           │            │
│  └───────────┼───────────┘            │
│              │                          │
│  ┌───────────────────────────────────┐ │
│  │   Character Card V3 Data         │ │
│  │   (spec, data, assets, etc.)     │ │
│  └───────────────────────────────────┘ │
└─────────────────────────────────────────┘
```

### 2. 核心组件设计

#### 2.1 CCV3PromptRenderer (主渲染器)

```typescript
import { Environment, Template } from '@huggingface/jinja';

export class CCV3PromptRenderer {
  private env: Environment;
  private cbsExtension: CBSExtension;
  private decoratorSystem: DecoratorSystem;
  private lorebookMatcher: LorebookMatcher;

  constructor() {
    // 1. 创建 Jinja2 环境
    this.env = new Environment({
      // Jinja2 配置
      trimBlocks: true,
      lstripBlocks: true,
      autoescape: false  // 我们手动处理转义
    });

    // 2. 注册 CBS 过滤器
    this.registerCBSFilters();

    // 3. 注册自定义标签
    this.registerCustomTags();
  }

  async renderCharacterCard(
    character: CCV3CharacterCard,
    context: {
      user?: { name: string };
      turnCount?: number;
      chatHistory?: ChatMessage[];
      lorebookEntries?: LorebookEntry[];
      variables?: Record<string, any>;
    }
  ): Promise<string> {
    // 1. 准备 Jinja2 上下文
    const jinjaContext = this.prepareJinjaContext(character, context);

    // 2. 构建模板
    const template = this.buildTemplate(character);

    // 3. 渲染模板
    const rendered = await this.env.renderString(template, jinjaContext);

    return rendered;
  }

  private prepareJinjaContext(
    character: CCV3CharacterCard,
    context: any
  ): Record<string, any> {
    return {
      // 角色数据
      spec: character.spec,
      spec_version: character.spec_version,
      name: character.data.name,
      description: character.data.description,
      personality: character.data.personality,
      scenario: character.data.scenario,
      system_prompt: character.data.system_prompt,

      // 扩展字段
      creator_notes: this.getCreatorNotes(character),
      nickname: character.data.nickname,
      creator_notes_multilingual: character.data.creator_notes_multilingual,
      source: character.data.source,
      group_only_greetings: character.data.group_only_greetings,
      creation_date: character.data.creation_date,
      modification_date: character.data.modification_date,

      // 聊天上下文
      user: context.user || { name: 'User' },
      turn_count: context.turnCount || 0,
      chat_history: context.chatHistory || [],

      // Lorebook
      lorebook: context.lorebookEntries || [],

      // 自定义变量
      ...context.variables
    };
  }

  private buildTemplate(character: CCV3CharacterCard): string {
    let template = '';

    // 1. 系统提示
    if (character.data.system_prompt) {
      template += character.data.system_prompt + '\n\n';
    }

    // 2. 个性
    if (character.data.personality) {
      template += `Personality: {{ personality }}\n\n`;
    }

    // 3. 场景
    if (character.data.scenario) {
      template += `Scenario: {{ scenario }}\n\n`;
    }

    // 4. 创作者笔记（多语言）
    template += `{% if creator_notes %}{{ creator_notes }}\n\n{% endif %}`;

    // 5. Lorebook（如果有）
    template += `{% if lorebook %}${/* 这里会集成 lorebook 系统 */}{% endif %}`;

    // 6. 聊天历史
    template += `
{% if chat_history %}
Conversation History:
{% for msg in chat_history %}
{{ msg.role }}: {{ msg.content }}
{% endfor %}
{% endif %}
`;

    return template;
  }
}
```

#### 2.2 CBS 扩展系统（基于 Jinja2 过滤器）

```typescript
import { FilterFunction } from '@huggingface/jinja';

export class CBSExtension {
  private randomGenerator = new RandomGenerator();

  registerFilters(env: Environment): void {
    // 昵称系统
    env.addFilter('char_name', this.getCharName.bind(this));
    env.addFilter('user_name', this.getUserName.bind(this));
    env.addFilter('nickname', this.getNickname.bind(this));

    // 随机函数
    env.addFilter('random', this.random.bind(this));
    env.addFilter('pick', this.pick.bind(this));
    env.addFilter('roll', this.roll.bind(this));

    // 文本处理
    env.addFilter('reverse', this.reverse.bind(this));
    env.addFilter('hidden_key', this.hiddenKey.bind(this));

    // 工具函数
    env.addFilter('join_or', this.joinOr.bind(this));
    env.addFilter('default_if_empty', this.defaultIfEmpty.bind(this));
  }

  // {{ char_name }}
  private getCharName(character: any, fallback?: string): string {
    return character?.name || fallback || 'Character';
  }

  // {{ user_name }}
  private getUserName(user: any, fallback?: string): string {
    return user?.name || fallback || 'User';
  }

  // {{ random('A,B,C') }}
  private random(values: string): string {
    if (!values) return '';
    const list = values.split(',').map(s => s.trim()).filter(Boolean);
    const index = Math.floor(Math.random() * list.length);
    return list[index];
  }

  // {{ pick('A,B,C', turn_count) }}
  private pick(values: string, turnCount: number = 0): string {
    if (!values) return '';
    const list = values.split(',').map(s => s.trim()).filter(Boolean);
    // 基于 turn_count 的确定性随机
    const seed = turnCount * 9301 + 49297;
    const index = seed % list.length;
    return list[index];
  }

  // {{ roll('2d6') }}
  private roll(notation: string): string {
    if (!notation) return '1';
    notation = notation.toLowerCase();

    // 支持 "d6", "2d6", "1d20"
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

  // {{ reverse('hello') }}
  private reverse(text: string): string {
    return (text || '').split('').reverse().join('');
  }

  // {{ hidden_key('secret') }}
  private hiddenKey(key: string): string {
    // 返回一个隐藏的标记，在最终输出中不可见
    // 实际使用中，这个过滤器会在预处理阶段被移除
    return `__HIDDEN_KEY_${key}__`;
  }

  // {{ 'A' if condition else 'B' }}
  // 自定义过滤器
  private joinOr(list: string[], separator: string = ', '): string {
    if (!Array.isArray(list)) return list || '';
    return list.filter(Boolean).join(separator);
  }

  private defaultIfEmpty(value: any, defaultValue: any): any {
    return value || defaultValue;
  }
}
```

#### 2.3 装饰器系统（基于 Jinja2 自定义标签）

```typescript
import { Environment, Extension, Tag } from '@huggingface/jinja';

export class DecoratorSystem {
  private decoratorHandlers = new Map<string, DecoratorHandler>();

  constructor() {
    this.registerDefaultDecorators();
  }

  registerTags(env: Environment): void {
    // 注册装饰器标签扩展
    env.addExtension(DecoratorExtension);
  }

  private registerDefaultDecorators(): void {
    // 深度控制
    this.decoratorHandlers.set('depth', new DepthDecorator());
    this.decoratorHandlers.set('instruct_depth', new InstructDepthDecorator());
    this.decoratorHandlers.set('reverse_depth', new ReverseDepthDecorator());

    // 激活控制
    this.decoratorHandlers.set('activate_after', new ActivateAfterDecorator());
    this.decoratorHandlers.set('activate_every', new ActivateEveryDecorator());
    this.decoratorHandlers.set('constant', new ConstantDecorator());

    // 位置控制
    this.decoratorHandlers.set('position', new PositionDecorator());
    this.decoratorHandlers.set('role', new RoleDecorator());

    // 条件控制
    this.decoratorHandlers.set('is_greeting', new IsGreetingDecorator());
    this.decoratorHandlers.set('is_user_icon', new IsUserIconDecorator());
  }
}

// Jinja2 扩展用于支持装饰器标签
export class DecoratorExtension implements Extension {
  public tags = new Set(['decorator']);

  public parse(parser: any): any {
    // 解析 {% decorator name value %} 标签
    const lineno = parser.parseSlice().lineno;

    // 获取装饰器名称
    const name = parser.parseExpression();

    // 获取装饰器值
    const value = parser.parseExpression();

    return new DecoratorNode(name, value, lineno);
  }
}

class DecoratorNode extends Tag {
  constructor(name: any, value: any, lineno: number) {
    super('decorator', lineno);
    this.name = name;
    this.value = value;
  }

  async render(context: any): Promise<string> {
    // 渲染包含装饰器的 lorebook 条目
    const decoratorName = await this.name.render(context);
    const decoratorValue = await this.value.render(context);

    // 检查装饰器是否匹配当前上下文
    const matches = await this.checkDecorator(decoratorName, decoratorValue, context);

    if (!matches) {
      // 如果不匹配，返回空字符串
      return '';
    }

    // 渲染条目内容
    return await this.renderContent(context);
  }

  private async checkDecorator(name: string, value: any, context: any): Promise<boolean> {
    const handler = this.decoratorHandlers.get(name);
    if (!handler) return false;

    return await handler.check(value, context);
  }
}
```

#### 2.4 Lorebook 集成（增强现有实现）

```typescript
export class EnhancedLorebookMatcher {
  async matchLorebook(
    entries: LorebookEntry[],
    context: MatchingContext
  ): Promise<MatchingResult[]> {
    // 1. 基础匹配
    const basicMatches = this.basicMatching(entries, context);

    // 2. 应用装饰器过滤
    const decoratorFiltered = await this.applyDecorators(basicMatches, context);

    // 3. 执行递归扫描（如果启用）
    const recursiveMatches = context.recursiveScanning
      ? await this.performRecursiveScanning(decoratorFiltered, context)
      : [];

    // 4. Token 预算管理
    const tokenManaged = this.manageTokenBudget(
      [...decoratorFiltered, ...recursiveMatches],
      context.tokenBudget
    );

    return tokenManaged;
  }

  private basicMatching(entries: LorebookEntry[], context: MatchingContext): MatchingResult[] {
    return entries
      .filter(entry => entry.enabled)
      .map(entry => {
        const matches = this.evaluateEntry(entry, context);
        return {
          entry,
          matches,
          score: this.calculateScore(entry, context),
          tokens: this.estimateTokens(entry.content)
        };
      })
      .filter(result => result.matches);
  }

  private evaluateEntry(entry: LorebookEntry, context: MatchingContext): boolean {
    // 1. scan_depth 检查
    if (context.scanDepth && context.recentMessages) {
      const content = context.recentMessages.join(' ');
      return this.checkKeys(entry.keys, content, entry.use_regex, entry.caseSensitive);
    }

    // 2. 完整历史检查
    const content = context.messageHistory.join(' ');
    return this.checkKeys(entry.keys, content, entry.use_regex, entry.caseSensitive);
  }

  private checkKeys(
    keys: string[],
    content: string,
    useRegex: boolean = false,
    caseSensitive: boolean = false
  ): boolean {
    const flags = caseSensitive ? '' : 'i';
    const text = caseSensitive ? content : content.toLowerCase();

    if (useRegex) {
      return keys.some(key => {
        try {
          const regex = new RegExp(key, flags);
          return regex.test(text);
        } catch {
          return false;
        }
      });
    }

    return keys.some(key => {
      const searchKey = caseSensitive ? key : key.toLowerCase();
      return text.includes(searchKey);
    });
  }
}
```

### 3. 使用示例

#### 3.1 基础角色卡渲染

```typescript
const renderer = new CCV3PromptRenderer();
const character = await loadCharacter('my-character');

const prompt = await renderer.renderCharacterCard(character, {
  user: { name: 'Alex' },
  turnCount: 5,
  chatHistory: [
    { role: 'user', content: 'Tell me about dragons' },
    { role: 'assistant', content: 'Dragons are powerful creatures.' }
  ],
  lorebookEntries: [
    {
      keys: ['dragon', 'dragons'],
      content: 'Dragons are ancient beings with immense magical power.',
      enabled: true,
      constant: true
    }
  ]
});

console.log(prompt);
```

#### 3.2 模板中的 CBS 使用

```jinja2
# 角色卡模板示例

你是一个名为 {{ name | char_name }} 的角色。

{% if nickname %}
你也可以被称为 {{ nickname }}。
{% endif %}

你的个性是：{{ personality }}

{% if creator_notes %}
创作者笔记：{{ creator_notes | default_if_empty('无') }}
{% endif %}

{% if turn_count > 10 %}
资深交互：{{ random('你已经相当熟悉这里, 你表现出自信, 你展示出经验') }}
{% else %}
新手引导：{{ random('欢迎来到这个世界, 让我们开始探索吧, 很高兴认识你') }}
{% endif %}

{% if chat_history %}
对话历史：
{% for msg in chat_history %}
{{ msg.role }}: {{ msg.content }}
{% endfor %}
{% endif %}

# 掷骰系统示例
{% if turn_count % 3 == 0 %}
今日运势：{{ roll('1d20') }} / 20
{% endif %}

{% if turn_count % 5 == 0 %}
随机事件：{{ pick('神秘商人出现, 天空异象, 古老遗迹现世', turn_count) }}
{% endif %}
```

#### 3.3 装饰器在 Lorebook 中的使用

```json
{
  "keys": ["魔法", "施法"],
  "content": "施展魔法需要集中精神力和魔法能量。
{% decorator depth 3 %}
{% decorator constant false %}
魔法分为多个学派，每个学派都有独特的特性。",
  "enabled": true,
  "constant": false,
  "insertion_order": 5
}
```

### 4. 与现有系统的集成

#### 4.1 保持向后兼容

```typescript
export class CCV3PromptRenderer {
  async render(
    character: CCV3CharacterCard,
    options: RenderOptions = {}
  ): Promise<string> {
    // 如果启用了新功能，使用 Jinja2
    if (options.useJinja) {
      return await this.renderWithJinja(character, options);
    }

    // 否则使用现有模板引擎（向后兼容）
    return await this.renderWithLegacyEngine(character, options);
  }
}
```

#### 4.2 渐进式升级

```typescript
// 阶段1：添加 Jinja2 渲染器，保持现有系统不变
const newRenderer = new CCV3PromptRenderer({
  useJinja: true,
  enableCBS: true,
  enableDecorators: false  // 暂时关闭装饰器
});

// 阶段2：启用 CBS 过滤器
const newRenderer = new CCV3PromptRenderer({
  useJinja: true,
  enableCBS: true,
  enableDecorators: true
});

// 阶段3：完全迁移
const newRenderer = new CCV3PromptRenderer({
  useJinja: true,
  enableCBS: true,
  enableDecorators: true,
  legacyMode: false
});
```

### 5. 性能优化

#### 5.1 模板缓存

```typescript
export class CCV3PromptRenderer {
  private templateCache = new Map<string, Template>();

  private getTemplate(character: CCV3CharacterCard): Template {
    const cacheKey = this.generateCacheKey(character);
    let template = this.templateCache.get(cacheKey);

    if (!template) {
      const templateString = this.buildTemplate(character);
      template = this.env.fromString(templateString);
      this.templateCache.set(cacheKey, template);
    }

    return template;
  }

  private generateCacheKey(character: CCV3CharacterCard): string {
    // 基于角色数据生成缓存键
    return `${character.spec_version}_${character.data.name}_${character.data.character_version}`;
  }
}
```

#### 5.2 异步渲染

```typescript
export class CCV3PromptRenderer {
  async renderBatch(
    characters: CCV3CharacterCard[],
    context: RenderContext
  ): Promise<string[]> {
    // 并行渲染多个角色
    return Promise.all(
      characters.map(char => this.render(char, context))
    );
  }
}
```

### 6. 测试策略

#### 6.1 Jinja2 过滤器测试

```typescript
describe('CBS Filters', () => {
  let env: Environment;
  let cbs: CBSExtension;

  beforeEach(() => {
    env = new Environment();
    cbs = new CBSExtension();
    cbs.registerFilters(env);
  });

  test('random filter selects from list', async () => {
    const template = env.fromString('{{ "A,B,C" | random }}');
    const result = await template.renderAsync({});
    expect(['A', 'B', 'C']).toContain(result);
  });

  test('pick filter is deterministic', async () => {
    const template = env.fromString('{{ "A,B,C" | pick(5) }}');
    const result1 = await template.renderAsync({ turn_count: 5 });
    const result2 = await template.renderAsync({ turn_count: 5 });
    expect(result1).toBe(result2);
  });

  test('roll filter handles dice notation', async () => {
    const template = env.fromString('{{ "2d6" | roll }}');
    const result = parseInt(await template.renderAsync({}));
    expect(result).toBeGreaterThanOrEqual(2);
    expect(result).toBeLessThanOrEqual(12);
  });
});
```

#### 6.2 集成测试

```typescript
describe('CCV3 Rendering Integration', () => {
  test('complete character card rendering with CBS', async () => {
    const renderer = new CCV3PromptRenderer();
    const character = mockCharacterCard;

    const result = await renderer.render(character, {
      useJinja: true,
      enableCBS: true,
      user: { name: 'TestUser' },
      turnCount: 5
    });

    expect(result).toContain(character.data.name);
    expect(result).toMatch(/随机事件/);
  });
});
```

## 实施计划

### 阶段1：基础 Jinja2 集成（1周）
- [ ] 创建 CCV3PromptRenderer 类
- [ ] 集成 @huggingface/jinja
- [ ] 实现基础模板构建
- [ ] 测试向后兼容性

### 阶段2：CBS 过滤器（1周）
- [ ] 实现随机函数过滤器
- [ ] 实现掷骰过滤器
- [ ] 实现昵称过滤器
- [ ] 测试所有 CBS 函数

### 阶段3：装饰器支持（1-2周）
- [ ] 实现 Jinja2 扩展
- [ ] 实现核心装饰器
- [ ] 集成到 Lorebook
- [ ] 测试装饰器匹配

### 阶段4：高级特性（1周）
- [ ] scan_depth 优化
- [ ] recursive_scanning
- [ ] 性能优化
- [ ] CHARX 文件支持

### 阶段5：测试和优化（1周）
- [ ] 完整测试套件
- [ ] 性能基准测试
- [ ] 文档完善
- [ ] 错误处理优化

## 总结

通过基于 @huggingface/jinja 的设计，我们可以：
1. ✅ 利用现有高性能模板引擎
2. ✅ 通过过滤器轻松实现 CBS 语法
3. ✅ 通过扩展实现装饰器系统
4. ✅ 保持向后兼容性
5. ✅ 获得更好的性能和可维护性

这个方案比完全重新实现更高效，风险更低。
