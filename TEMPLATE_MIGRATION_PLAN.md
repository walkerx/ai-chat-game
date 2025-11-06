# TypeScript 到 Nunjucks 模板迁移方案

## 1. 执行摘要

本文档描述了将 `src/lib/templates` 目录下的 TypeScript 模板定义完全替换为 `src/templates` 目录下的 Nunjucks 模板文件的详细迁移方案。该方案旨在保持 API 兼容性的同时，实现完全基于 Nunjucks 的模板系统，包括类型验证和数据完整性保证。

## 2. 当前系统架构分析

### 2.1 现有数据流

```mermaid
graph TD
    A[TypeScript 模板定义] --> B[TemplateRepository]
    B --> C[GameEngine]
    C --> D[NunjucksTemplateEngine]
    D --> E[Nunjucks 模板文件]
    F[游戏状态] --> D
    G[用户输入] --> D
```

### 2.2 现有问题识别

1. **数据结构未完全利用**：`world.characters` 和 `base.coreMechanics` 在当前 Nunjucks 模板中未被充分利用
2. **内容重复**：游戏特定模板中存在重复的结构和内容
3. **缺少细粒度模板**：缺少针对特定场景的 partial 模板

## 3. 新的 Nunjucks 模板文件结构

### 3.1 目录结构重组

```
src/templates/
├── base/                           # 基础模板
│   ├── game-system.njk            # 游戏系统基础模板
│   ├── response-schema.njk         # 响应格式定义
│   └── validation-rules.njk       # 数据验证规则
├── shared/                         # 共享 partials
│   ├── core-mechanics.njk        # 核心机制展示
│   ├── character-list.njk           # 角色列表展示
│   ├── location-list.njk            # 地点列表展示
│   └── game-status.njk            # 游戏状态综合展示
├── game/                          # 游戏特定模板
│   ├── fantasy-adventure/
│   │   ├── system.njk              # 主系统模板
│   │   ├── intro.njk              # 游戏介绍模板
│   │   └── character-detail.njk    # 角色详情模板
│   ├── mystery-detective/
│   │   ├── system.njk
│   │   ├── intro.njk
│   │   └── evidence-list.njk      # 证据列表模板
│   └── survival-horror/
│       ├── system.njk
│       ├── intro.njk
│       └── sanity-status.njk       # 理智状态模板
└── schemas/                        # 数据验证 schema
    ├── fantasy-adventure.json
    ├── mystery-detective.json
    └── survival-horror.json
```

### 3.2 模板继承关系

```mermaid
graph TD
    A[base/game-system.njk] --> B[game/fantasy-adventure/system.njk]
    A --> C[game/mystery-detective/system.njk]
    A --> D[game/survival-horror/system.njk]
    E[shared/core-mechanics.njk] --> B
    E --> C
    E --> D
    F[shared/character-list.njk] --> B
    F --> C
    F --> D
```

## 4. 数据验证和类型检查机制

### 4.1 Nunjucks 验证过滤器

```typescript
// 在 NunjucksTemplateEngine 中添加验证过滤器
class NunjucksTemplateEngine {
  private registerValidationFilters(): void {
    // 类型验证过滤器
    this.nunjucksEngine.addFilter('validateType', (value: any, expectedType: string) => {
      // 实现运行时类型检查
    });
    
    // 必填字段验证
    this.nunjucksEngine.addFilter('validateRequired', (obj: any, requiredFields: string[]) => {
      // 验证必填字段
    });
    
    // 数组长度验证
    this.nunjucksEngine.addFilter('validateArrayLength', (arr: any[], min: number, max: number) => {
      // 验证数组长度
    });
  }
}
```

### 4.2 JSON Schema 验证

每个游戏类型将有对应的 JSON Schema 文件：

```json
// src/templates/schemas/fantasy-adventure.json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "base": {
      "type": "object",
      "required": ["id", "description", "rules", "coreMechanics"],
      "properties": {
        "coreMechanics": {
          "type": "array",
          "minItems": 3,
          "items": { "type": "string" }
        }
      }
    },
    "world": {
      "type": "object",
      "required": ["characters"],
      "properties": {
        "characters": {
          "type": "array",
          "minItems": 1,
          "items": {
            "type": "object",
            "required": ["id", "name", "description", "relationship"]
          }
        }
      }
    }
  }
}
```

## 5. 新的模板加载和管理系统

### 5.1 NunjucksTemplateRepository

```typescript
export class NunjucksTemplateRepository {
  private templateConfigs = new Map<string, TemplateConfig>();
  private validationSchemas = new Map<string, any>();
  
  constructor() {
    this.loadTemplatesFromFiles();
    this.loadValidationSchemas();
  }
  
  private async loadTemplatesFromFiles(): Promise<void> {
    // 扫描 src/templates/game 目录
    // 加载每个游戏的配置文件
    // 解析模板元数据
  }
  
  private async loadValidationSchemas(): Promise<void> {
    // 加载 src/templates/schemas 中的 JSON Schema
  }
  
  getTemplate(id: string): TemplateConfig | null {
    return this.templateConfigs.get(id) || null;
  }
  
  validateTemplate(id: string, data: any): ValidationResult {
    const schema = this.validationSchemas.get(id);
    // 使用 JSON Schema 验证数据
  }
}

interface TemplateConfig {
  id: string;
  version: string;
  templatePath: string;
  schemaPath: string;
  metadata: {
    name: string;
    description: string;
    genre: string;
  };
}
```

### 5.2 模板配置文件

每个游戏目录包含 `config.json`：

```json
// src/templates/game/fantasy-adventure/config.json
{
  "id": "fantasy-adventure",
  "version": "1.0.0",
  "templatePath": "system.njk",
  "schemaPath": "../schemas/fantasy-adventure.json",
  "metadata": {
    "name": "奇幻冒险",
    "description": "剑与魔法的奇幻世界，玩家扮演冒险者探索世界、完成任务",
    "genre": "fantasy-adventure"
  },
  "aiParameters": {
    "model": "deepseek-v3-1-250821",
    "temperature": 0.7,
    "maxTokens": 2000,
    "topP": 0.9
  }
}
```

## 6. API 兼容性策略

### 6.1 适配器模式

```typescript
// 创建适配器保持现有 API 兼容
class TemplateRepositoryAdapter {
  private nunjucksRepo: NunjucksTemplateRepository;
  
  constructor() {
    this.nunjucksRepo = new NunjucksTemplateRepository();
  }
  
  // 保持现有接口不变
  getTemplate(id: string): PromptTemplate | null {
    const config = this.nunjucksRepo.getTemplate(id);
    if (!config) return null;
    
    // 将 Nunjucks 配置转换为 PromptTemplate 格式
    return this.convertToPromptTemplate(config);
  }
  
  private convertToPromptTemplate(config: TemplateConfig): PromptTemplate {
    // 从 Nunjucks 模板和配置构建 PromptTemplate
    // 保持与现有 TypeScript 定义相同的结构
  }
}
```

### 6.2 渐进式迁移

1. **阶段 1**：保持现有 TypeScript 定义，并行开发 Nunjucks 系统
2. **阶段 2**：使用适配器模式，两种系统并存
3. **阶段 3**：完全切换到 Nunjucks，移除 TypeScript 定义

## 7. 分阶段实施计划

### 7.1 第一阶段：基础设施搭建（1-2 周）

- [ ] 创建新的目录结构
- [ ] 实现 NunjucksTemplateRepository
- [ ] 创建基础模板和共享 partials
- [ ] 实现 JSON Schema 验证系统
- [ ] 添加验证过滤器到 NunjucksTemplateEngine

### 7.2 第二阶段：模板迁移（2-3 周）

- [ ] 迁移 fantasy-adventure 模板
- [ ] 迁移 mystery-detective 模板
- [ ] 迁移 survival-horror 模板
- [ ] 补充缺失的数据结构（coreMechanics, characters）
- [ ] 创建游戏特定的 partial 模板

### 7.3 第三阶段：系统集成（1-2 周）

- [ ] 实现 TemplateRepositoryAdapter
- [ ] 更新 GameEngine 使用新系统
- [ ] 更新 API 路由
- [ ] 实现向后兼容性测试

### 7.4 第四阶段：清理和优化（1 周）

- [ ] 移除 TypeScript 模板定义
- [ ] 清理不再需要的代码
- [ ] 性能优化
- [ ] 文档更新

## 8. 风险评估和缓解策略

### 8.1 技术风险

| 风险 | 影响 | 概率 | 缓解策略 |
|--------|--------|--------|----------|
| 模板渲染性能下降 | 高 | 中 | 实现模板缓存，预编译常用模板 |
| 类型安全性降低 | 高 | 中 | 实现 JSON Schema 验证，运行时类型检查 |
| 数据完整性问题 | 中 | 高 | 全面测试，数据验证过滤器 |

### 8.2 业务风险

| 风险 | 影响 | 概率 | 缓解策略 |
|--------|--------|--------|----------|
| API 兼容性破坏 | 高 | 低 | 使用适配器模式，渐进式迁移 |
| 功能回归 | 中 | 中 | 全面测试套件，A/B 测试 |
| 开发周期延长 | 中 | 中 | 分阶段实施，并行开发 |

### 8.3 缓解措施

1. **全面测试**：创建完整的测试套件，覆盖所有模板和验证逻辑
2. **监控机制**：实现性能监控和错误追踪
3. **回滚计划**：保留快速回滚到 TypeScript 系统的能力
4. **文档同步**：确保文档与代码同步更新

## 9. 实施后的架构

### 9.1 新数据流

```mermaid
graph TD
    A[Nunjucks 模板文件] --> B[NunjucksTemplateRepository]
    B --> C[JSON Schema 验证]
    C --> D[TemplateRepositoryAdapter]
    D --> E[GameEngine]
    E --> F[NunjucksTemplateEngine]
    F --> A
    G[游戏状态] --> F
    H[用户输入] --> F
```

### 9.2 优势

1. **完全的模板驱动**：所有游戏逻辑通过 Nunjucks 模板定义
2. **类型安全**：通过 JSON Schema 确保数据完整性
3. **易于维护**：模板修改不需要重新编译 TypeScript
4. **更好的扩展性**：新游戏类型只需添加模板文件
5. **减少重复**：通过共享 partials 消除代码重复

## 10. 成功指标

### 10.1 技术指标

- 模板渲染时间 < 50ms
- 内存使用减少 20%
- 零类型安全错误
- 100% API 兼容性

### 10.2 业务指标

- 开发效率提升 30%
- 新游戏类型添加时间减少 50%
- 维护成本降低 40%

## 11. 总结

本迁移方案将 TypeScript 模板系统完全迁移到 Nunjucks，同时保持 API 兼容性和数据完整性。通过分阶段实施和全面的风险缓解策略，确保平滑过渡和系统稳定性。

迁移完成后，系统将更加灵活、易于维护，并为未来的扩展提供更好的基础。