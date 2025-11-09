# CCV3规范完整实现设计方案

## 项目概述

本文档详细描述了如何基于现有架构完整实现Character Card V3 (CCV3)规范的所有功能。当前代码库仅实现了基础功能，本方案将逐步补全所有缺失特性。

## 现有架构分析

### 当前实现状态

#### ✅ 已实现
- 基础CCV3结构（spec、spec_version、data字段）
- 基础Lorebook（关键词匹配、use_regex、constant）
- 基础资产系统（AssetManager，支持embedded/http/data URI/file）
- 基础模板引擎（变量替换、过滤器）
- 会话管理（CCV3Session、消息持久化）

#### ❌ 缺失功能
- 装饰器系统（全部25+个装饰器）
- CBS扩展（Curly Braced Syntaxes）
- 高级Lorebook特性（scan_depth、recursive_scanning等）
- CHARX文件格式支持
- 完整多媒体资产支持
- 扩展字段支持（creator_notes_multilingual、source等）

## 设计方案

### 1. 装饰器系统 (Decorator System) 🎨

#### 1.1 架构设计

**核心类结构：**
```
DecoratorParser
├── DecoratorExtractor (提取装饰器)
├── DecoratorValidator (验证装饰器)
├── DecoratorApplier (应用装饰器)
└── DecoratorRegistry (装饰器注册表)
```

**装饰器类型分类：**
1. **数值型装饰器** - 接受数字参数
   - `@@depth`, `@@instruct_depth`, `@@reverse_depth`, `@@reverse_instruct_depth`
   - `@@activate_after`, `@@activate_every`, `@@scan_depth`, `@@instruct_scan_depth`
   - `@@is_greeting`, `@@order`, `@@percent`

2. **布尔型装饰器** - 接受true/false
   - `@@constant`, `@@always_display`, `@@is_greeting`, `@@recursive_scanning`
   - `@@keep_activate_after_match`, `@@dont_activate_after_match`
   - `@@activate`, `@@dont_activate`, `@@ignore_on_max_context`

3. **字符串型装饰器** - 接受字符串
   - `@@position` (before_desc, after_desc, personality, scenario)
   - `@@role` (assistant, system, user)
   - `@@is_user_icon`, `@@disable_ui_prompt`

4. **多值装饰器** - 接受逗号分隔列表
   - `@@additional_keys`, `@@exclude_keys`

#### 1.2 实现设计

**文件结构：**
```
src/lib/character/ccv3/decorators/
├── index.ts                 # 主入口
├── parser.ts                # DecoratorParser类
├── extractor.ts             # DecoratorExtractor
├── validator.ts             # DecoratorValidator
├── applier.ts               # DecoratorApplier
├── registry.ts              # DecoratorRegistry
├── types.ts                 # 类型定义
└── implementations/         # 装饰器实现
    ├── depth.ts
    ├── position.ts
    ├── activate.ts
    ├── role.ts
    └── ...
```

**关键接口：**

```typescript
interface LorebookDecorator {
  name: string;
  value: any;
  lineNumber: number;
  hasFallback?: boolean;
}

interface DecoratorContext {
  turnCount: number;
  messageCount: number;
  tokenCount: number;
  activeGreetingIndex?: number;
  userIconName?: string;
  currentPosition?: string;
  scanDepth?: number;
}

interface DecoratorHandler {
  validate(value: any): boolean;
  apply(entry: LorebookEntry, context: DecoratorContext): boolean;
  fallback?: string;
}
```

#### 1.3 与Lorebook集成

**在LorebookEntry中添加装饰器支持：**
```typescript
export type LorebookEntry = z.infer<typeof LorebookEntrySchema> & {
  _decorators?: Map<string, LorebookDecorator>;
  _processedContent?: string;  // 去除装饰器后的内容
};
```

**在MatchingContext中传递装饰器上下文：**
```typescript
export interface MatchingContext {
  turnCount: number;
  messageHistory: string[];
  tokenBudget?: number;
  // 新增装饰器上下文
  activeGreetingIndex?: number;
  userIconName?: string;
  currentPosition?: 'before_char' | 'after_char' | 'before_desc' | 'after_desc';
  scanDepth?: number;
}
```

#### 1.4 降级策略 (Fallback Decorators)

```typescript
const FALLBACK_MAP: Record<string, string> = {
  'risu_only_decorator': 'activate_after',
  'agn_only_decorator': 'activate_every',
  'depth': 'instruct_depth',
  // ...
};

function getEffectiveDecorator(name: string, available: Map<string, LorebookDecorator>): LorebookDecorator | undefined {
  // 1. 尝试原名
  if (available.has(name)) return available.get(name);

  // 2. 尝试降级链
  const fallback = FALLBACK_MAP[name];
  if (fallback && available.has(fallback)) {
    return available.get(fallback);
  }

  return undefined;
}
```

### 2. CBS扩展系统 (Curly Braced Syntaxes) 🔧

#### 2.1 架构设计

**核心组件：**
```
CBSExtension
├── CBSParser (解析CBS语法)
├── FunctionRegistry (函数注册表)
├── NicknameResolver (昵称解析器)
└── RandomGenerator (随机数生成器)
```

#### 2.2 CBS语法实现

**文件结构：**
```
src/lib/character/ccv3/cbs/
├── index.ts                 # 主入口
├── parser.ts                # CBSParser
├── functions/               # CBS函数实现
│   ├── random.ts            # {{random:}}
│   ├── pick.ts              # {{pick:}}
│   ├── roll.ts              # {{roll:}}
│   ├── reverse.ts           # {{reverse:}}
│   └── comment.ts           # {{// }}, {{comment:}}
├── nicknames.ts             # {{char}}, {{user}}, {{<bot>}}
└── types.ts                 # 类型定义
```

**关键接口：**

```typescript
interface CBSContext {
  character: CCV3CharacterCard;
  user: { name: string; [key: string]: any };
  turnCount: number;
  variables?: Record<string, any>;
}

interface CBSFunction {
  name: string;
  execute(args: string[], context: CBSContext): string;
  validate?(args: string[]): boolean;
}

interface CBSParseResult {
  output: string;
  errors?: Array<{ code: string; message: string }>;
  metadata?: {
    functionsUsed: string[];
    variablesAccessed: string[];
  };
}
```

#### 2.3 函数实现示例

**{{random}} 函数：**
```typescript
export class RandomFunction implements CBSFunction {
  name = 'random';

  execute(args: string[], context: CBSContext): string {
    if (args.length === 0) return '';
    const values = parseCommaList(args[0]);
    const index = Math.floor(Math.random() * values.length);
    return values[index];
  }
}
```

**{{pick}} 函数（确定性随机）：**
```typescript
export class PickFunction implements CBSFunction {
  name = 'pick';

  execute(args: string[], context: CBSContext): string {
    if (args.length === 0) return '';
    const values = parseCommaList(args[0]);
    // 基于turnCount的确定性随机
    const seed = context.turnCount * 9301 + 49297;
    const index = seed % values.length;
    return values[index];
  }
}
```

**{{roll}} 函数（掷骰）：**
```typescript
export class RollFunction implements CBSFunction {
  name = 'roll';

  execute(args: string[], context: CBSContext): string {
    let notation = args[0] || 'd6';
    notation = notation.toLowerCase();

    // 支持 "d6", "2d6", "1d20" 格式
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

#### 2.4 昵称系统

**实现{{char}}、{{user}}、{{<bot>}}：**
```typescript
export class NicknameResolver {
  resolve(template: string, context: CBSContext): string {
    return template
      .replace(/\{\{\s*char\s*\}\}/g, context.character.data.name)
      .replace(/\{\{\s*user\s*\}\}/g, context.user.name)
      .replace(/\{\{\s*<([^>]+)>\s*\}\}/g, (match, name) => {
        // 处理 <char>, <bot>, <user> 以及自定义昵称
        if (name === 'char' || name === 'bot') {
          return context.character.data.name;
        }
        if (name === 'user') {
          return context.user.name;
        }
        // 自定义昵称从 character.data.nickname 获取
        return context.character.data.nickname || context.character.data.name;
      });
  }
}
```

#### 2.5 与模板引擎集成

**扩展CCV3TemplateEngine：**
```typescript
export class CCV3TemplateEngine {
  private cbsExtension: CBSExtension;

  async render(
    template: string,
    context: Record<string, any> = {},
    lorebookEntries?: LorebookEntry[],
    lorebookContext?: MatchingContext
  ): Promise<string> {
    let output = template;

    // 1. 处理变量替换和过滤器（现有逻辑）
    output = await this.processVariables(output, context);

    // 2. 处理CBS语法（新增）
    output = this.cbsExtension.process(output, {
      character: context.character,
      user: context.user,
      turnCount: context.turnCount,
      variables: context.variables
    });

    // 3. 处理Lorebook（现有逻辑）
    if (lorebookEntries && lorebookContext) {
      output = await this.processLorebook(output, lorebookEntries, lorebookContext);
    }

    return output;
  }
}
```

### 3. 高级Lorebook特性 🚀

#### 3.1 scan_depth 实现

**在MatchingContext中传递消息历史：**
```typescript
export interface MatchingContext {
  turnCount: number;
  messageHistory: string[];  // 包含所有历史消息
  recentMessages?: string[]; // 最近的N条消息（基于scan_depth）
  tokenBudget?: number;
  scanDepth?: number;  // 检查匹配的消息深度
}
```

**实现scan_depth逻辑：**
```typescript
export class LorebookMatcher {
  match(entry: LorebookEntry, context: MatchingContext): MatchingResult {
    // 1. 确定要检查的消息范围
    const messagesToCheck = this.getMessagesForScanDepth(context);
    const content = messagesToCheck.join(' ').toLowerCase();

    // 2. 执行匹配
    let matches = false;
    if (entry.use_regex) {
      matches = this.matchRegex(entry.keys, content);
    } else {
      matches = this.matchKeywords(entry.keys, content);
    }

    return {
      entry,
      matches,
      score: this.calculateScore(entry, content),
      tokens: this.estimateTokens(entry.content)
    };
  }

  private getMessagesForScanDepth(context: MatchingContext): string[] {
    if (!context.scanDepth) {
      return context.messageHistory;
    }
    // 只返回最近scanDepth条消息
    return context.messageHistory.slice(-context.scanDepth);
  }
}
```

#### 3.2 recursive_scanning 实现

**递归匹配逻辑：**
```typescript
export class LorebookUpdater {
  async update(entries: LorebookEntry[], context: MatchingContext) {
    const results = entries.map(entry => this.matcher.match(entry, context));
    const matched = results.filter(r => r.matches);

    // 如果启用递归扫描，递归检查匹配条目的内容
    if (context.recursiveScanning) {
      const recursiveMatches = await this.performRecursiveScanning(matched, context);
      matched.push(...recursiveMatches);
    }

    return this.selectEntries(matched, context.tokenBudget);
  }

  private async performRecursiveScanning(matched: MatchingResult[], context: MatchingContext): Promise<MatchingResult[]> {
    const additional: MatchingResult[] = [];
    const processedContent = new Set<string>(); // 避免无限递归

    for (const result of matched) {
      // 从条目内容中提取关键词进行递归匹配
      const keysFromContent = this.extractKeysFromContent(result.entry.content);
      const recursiveContext = { ...context, messageHistory: [result.entry.content] };

      for (const entry of this.allEntries) {
        if (!processedContent.has(entry.content) && entry !== result.entry) {
          const match = this.matcher.match(entry, recursiveContext);
          if (match.matches) {
            additional.push(match);
            processedContent.add(entry.content);
          }
        }
      }
    }

    return additional;
  }
}
```

#### 3.3 性能优化

**Lorebook缓存：**
```typescript
export class LorebookCache {
  private cache = new Map<string, {
    entries: LorebookEntry[];
    lastUpdate: number;
    hitCount: number;
  }>();

  get(characterId: string): LorebookEntry[] | null {
    const key = `lorebook:${characterId}`;
    const cached = this.cache.get(key);

    if (cached && Date.now() - cached.lastUpdate < 300000) { // 5分钟缓存
      cached.hitCount++;
      return cached.entries;
    }

    return null;
  }

  set(characterId: string, entries: LorebookEntry[]): void {
    const key = `lorebook:${characterId}`;
    this.cache.set(key, {
      entries,
      lastUpdate: Date.now(),
      hitCount: 0
    });
  }
}
```

### 4. CHARX文件格式支持 📦

#### 4.1 CHARX文件结构

**CHARX是ZIP容器，包含：**
```
character.cardx
├── card.json                    # CCV3角色数据
├── assets/
│   ├── icon/
│   │   └── images/              # 角色图标
│   ├── background/
│   │   └── images/              # 背景图
│   ├── user_icon/
│   │   └── images/              # 用户图标
│   ├── emotion/
│   │   └── images/              # 表情包
│   ├── audio/                   # 音频文件
│   ├── video/                   # 视频文件
│   ├── l2d/                     # Live2D模型
│   ├── 3d/                      # 3D模型
│   ├── ai/                      # AI模型
│   ├── fonts/                   # 字体
│   └── code/                    # 代码文件
└── app.json                     # 应用特定数据（可选）
```

#### 4.2 实现设计

**CHARXReader类：**
```typescript
export class CHARXReader {
  async read(filePath: string): Promise<{
    character: CCV3CharacterCard;
    assets: Map<string, Asset>;
    appData?: any;
  }> {
    const zip = await JSZip.loadAsync(await fs.readFile(filePath));

    // 1. 读取card.json
    const cardData = await zip.file('card.json')?.async('string');
    if (!cardData) throw new Error('card.json not found');
    const character = JSON.parse(cardData);

    // 2. 读取资产
    const assets = await this.loadAssets(zip);

    // 3. 读取应用数据（可选）
    const appData = await zip.file('app.json')?.async('string');
    const parsedAppData = appData ? JSON.parse(appData) : undefined;

    return { character, assets, appData: parsedAppData };
  }

  private async loadAssets(zip: JSZip): Promise<Map<string, Asset>> {
    const assets = new Map<string, Asset>();

    // 递归加载assets目录下的所有文件
    for (const fileName in zip.files) {
      if (fileName.startsWith('assets/') && !zip.files[fileName].dir) {
        const assetData = await zip.file(fileName)?.async('arraybuffer');
        const assetPath = fileName.replace('assets/', '');

        assets.set(`embedded://${assetPath}`, {
          type: this.getAssetType(fileName),
          uri: `embedded://${assetPath}`,
          name: path.basename(assetPath),
          ext: path.extname(assetPath).slice(1),
          data: Buffer.from(assetData)
        });
      }
    }

    return assets;
  }
}
```

**CHARXWriter类：**
```typescript
export class CHARXWriter {
  async write(character: CCV3CharacterCard, outputPath: string, assets?: Map<string, Asset>): Promise<void> {
    const zip = new JSZip();

    // 1. 添加card.json
    zip.file('card.json', JSON.stringify(character, null, 2));

    // 2. 添加资产
    if (assets) {
      for (const [uri, asset] of assets.entries()) {
        if (uri.startsWith('embedded://')) {
          const filePath = uri.replace('embedded://', '');
          if (asset.data) {
            zip.file(`assets/${filePath}`, asset.data);
          }
        }
      }
    }

    // 3. 生成ZIP文件
    const content = await zip.generateAsync({ type: 'nodebuffer' });
    await fs.writeFile(outputPath, content);
  }
}
```

#### 4.3 与AssetManager集成

**在AssetManager中添加CHARX支持：**
```typescript
export class AssetManager {
  private charxCache = new Map<string, CHARXReader>();

  async loadAssetFromCHARX(charxPath: string, uri: string): Promise<Asset> {
    // 检查CHARX缓存
    let charx = this.charxCache.get(charxPath);
    if (!charx) {
      charx = new CHARXReader();
      await charx.read(charxPath);
      this.charxCache.set(charxPath, charx);
    }

    // 从CHARX中加载资产
    return charx.getAsset(uri);
  }
}
```

### 5. 资产管理系统完善 💎

#### 5.1 扩展资产类型

**当前支持的类型：**
- `icon` - 角色图标
- `background` - 背景图
- `user_icon` - 用户图标
- `emotion` - 表情包

**需要添加的类型：**
- `audio` - 音频文件（.mp3, .wav, .ogg）
- `video` - 视频文件（.mp4, .webm）
- `l2d` - Live2D模型
- `3d` - 3D模型（.mmd, .obj）
- `ai` - AI模型（.safetensors, .ckpt, .onnx）
- `font` - 字体（.otf, .ttf）
- `code` - 代码文件（.lua, .js）
- `other` - 其他文件

#### 5.2 资产预加载系统

**PreloadManager类：**
```typescript
export class PreloadManager {
  private preloadQueue: Array<{ uri: string; priority: number }> = [];
  private loaded = new Set<string>();

  addToQueue(uri: string, priority: number = 0): void {
    this.preloadQueue.push({ uri, priority });
    this.preloadQueue.sort((a, b) => b.priority - a.priority);
  }

  async preloadBatch(uris: string[], concurrency: number = 5): Promise<void> {
    const batches = this.chunkArray(uris, concurrency);
    for (const batch of batches) {
      await Promise.all(batch.map(uri => this.preloadAsset(uri)));
    }
  }

  private async preloadAsset(uri: string): Promise<void> {
    if (this.loaded.has(uri)) return;

    try {
      await this.assetManager.loadAsset(uri);
      this.loaded.add(uri);
    } catch (error) {
      console.warn(`Failed to preload asset: ${uri}`, error);
    }
  }
}
```

#### 5.3 资产验证

**资产验证器：**
```typescript
export class AssetValidator {
  validate(asset: Asset): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 1. 验证URI格式
    if (!this.isValidURI(asset.uri)) {
      errors.push(`Invalid URI format: ${asset.uri}`);
    }

    // 2. 验证文件扩展名
    if (!this.isValidExtension(asset.ext)) {
      errors.push(`Invalid file extension: ${asset.ext}`);
    }

    // 3. 验证文件大小
    if (asset.data && asset.data.length > this.getMaxSize(asset.ext)) {
      errors.push(`File too large: ${asset.data.length} bytes`);
    }

    // 4. 验证MIME类型
    if (asset.data && !this.validateMIMEType(asset.data, asset.ext)) {
      errors.push(`MIME type mismatch for ${asset.ext}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  private isValidExtension(ext: string): boolean {
    const allowed = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp3', 'wav', 'mp4', 'webm'];
    return allowed.includes(ext.toLowerCase());
  }
}
```

### 6. 扩展字段支持 📋

#### 6.1 多语言创作者笔记

**更新CharacterData类型：**
```typescript
export interface CharacterData {
  // ... 现有字段
  creator_notes?: string;  // 默认语言（英语）
  creator_notes_multilingual?: Record<string, string>;  // 多语言支持
  source?: string[];  // 源追踪
  group_only_greetings?: string[];  // 群聊专用问候
  creation_date?: number;  // 创建时间
  modification_date?: number;  // 修改时间
}
```

**本地化服务：**
```typescript
export class LocalizationService {
  getCreatorNotes(character: CCV3CharacterCard, language: string): string {
    // 1. 优先从多语言字典获取
    if (character.data.creator_notes_multilingual?.[language]) {
      return character.data.creator_notes_multilingual[language];
    }

    // 2. 回退到默认语言
    if (language !== 'en' && character.data.creator_notes) {
      return character.data.creator_notes;
    }

    return '';
  }
}
```

#### 6.2 源追踪系统

**源验证器：**
```typescript
export class SourceValidator {
  async validateSource(source: string): Promise<{ valid: boolean; type: 'url' | 'id' | 'invalid' }> {
    // 验证URL格式
    if (source.startsWith('http://') || source.startsWith('https://')) {
      try {
        const response = await fetch(source, { method: 'HEAD' });
        return { valid: response.ok, type: 'url' };
      } catch {
        return { valid: false, type: 'url' };
      }
    }

    // 验证ID格式（简单检查）
    if (/^[a-zA-Z0-9_-]+$/.test(source)) {
      return { valid: true, type: 'id' };
    }

    return { valid: false, type: 'invalid' };
  }
}
```

### 7. 实现路线图 🗺️

#### 阶段1：装饰器系统（优先级：高）
**预计时间：2-3周**

1. 创建装饰器核心架构（1周）
   - DecoratorParser类
   - 装饰器类型系统
   - 基础装饰器验证

2. 实现核心装饰器（1周）
   - `@@depth`, `@@position`, `@@constant`
   - `@@activate_after`, `@@activate_every`
   - `@@role`, `@@scan_depth`

3. 集成到Lorebook系统（0.5周）
4. 测试和优化（0.5周）

#### 阶段2：CBS扩展系统（优先级：高）
**预计时间：2周**

1. 创建CBS核心架构（0.5周）
2. 实现基础函数（1周）
   - `{{char}}`, `{{user}}`, `{{<bot>}}`
   - `{{random}}`, `{{pick}}`, `{{roll}}`
   - `{{// }}`, `{{comment:}}`
3. 集成到模板引擎（0.5周）

#### 阶段3：高级Lorebook特性（优先级：中）
**预计时间：1-2周**

1. 实现scan_depth
2. 实现recursive_scanning
3. 性能优化和缓存

#### 阶段4：CHARX文件支持（优先级：中）
**预计时间：1-2周**

1. CHARXReader/Writer类
2. 资产加载/保存
3. 与AssetManager集成

#### 阶段5：资产系统完善（优先级：中）
**预计时间：1周**

1. 添加多媒体资产类型
2. 资产预加载
3. 资产验证

#### 阶段6：扩展字段支持（优先级：低）
**预计时间：0.5周**

1. 多语言创作者笔记
2. 源追踪
3. 时间戳支持

### 8. 测试策略 🧪

#### 8.1 单元测试
- 装饰器解析和验证（100%覆盖率）
- CBS函数实现（每个函数至少5个测试用例）
- Lorebook匹配逻辑（各种场景测试）

#### 8.2 集成测试
- 完整对话流程（使用真实角色卡片）
- CHARX文件导入/导出
- 资产加载和管理

#### 8.3 性能测试
- 大型Lorebook条目（100+条目）匹配性能
- 复杂模板渲染性能
- 内存使用情况

#### 8.4 兼容性测试
- 与现有V2角色卡片兼容
- 与其他CCV3应用兼容

### 9. 技术债务和风险管理 ⚠️

#### 9.1 技术债务
- 现有简化实现需要重构
- 测试文件需要更新
- 文档需要补充

#### 9.2 风险
1. **复杂性增加** - 装饰器和CBS系统可能增加系统复杂度
   - 缓解：模块化设计，清晰的接口定义
2. **性能问题** - 复杂的匹配逻辑可能影响响应速度
   - 缓解：缓存、预加载、性能监控
3. **兼容性问题** - 新功能可能破坏现有功能
   - 缓解：向后兼容、渐进式升级

### 10. 成功指标 📊

#### 10.1 功能完整性
- ✅ 95% 的CCV3规范功能得到实现
- ✅ 所有装饰器正常工作
- ✅ 所有CBS函数正确执行
- ✅ CHARX文件完整支持

#### 10.2 性能指标
- 响应时间 < 2秒（95%分位）
- 内存使用 < 512MB（典型会话）
- Lorebook匹配时间 < 100ms

#### 10.3 代码质量
- 测试覆盖率 > 90%
- TypeScript严格模式无错误
- ESLint无警告
- 完整的API文档

## 结论

本设计方案提供了完整的CCV3规范实现路径。通过分阶段实施、模块化设计和充分测试，我们可以在保持系统稳定性的同时，逐步补全所有缺失功能。关键是要确保向后兼容性，并持续监控性能和代码质量。

---

**作者：** Claude Code
**日期：** 2025-11-09
**版本：** 1.0.0
