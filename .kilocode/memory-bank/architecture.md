# 系统架构

## 整体架构概览

AI聊天游戏引擎采用分层架构设计，确保代码的可维护性和可扩展性。

```mermaid
graph TB
    subgraph "前端层"
        UI[React组件]
        Pages[Next.js页面]
        Hooks[自定义Hooks]
    end
    
    subgraph "API层"
        Routes[API路由]
        Middleware[中间件]
        Validation[数据验证]
    end
    
    subgraph "业务逻辑层"
        GameEngine[游戏引擎]
        TemplateEngine[模板引擎]
        StateManager[状态管理器]
    end
    
    subgraph "AI集成层"
        ProviderFactory[AI提供商工厂]
        OpenAI[OpenAI适配器]
        Anthropic[Anthropic适配器]
    end
    
    subgraph "数据层"
        Templates[模板存储]
        Sessions[会话存储]
        Cache[缓存层]
    end
    
    UI --> Routes
    Pages --> Routes
    Routes --> Validation
    Validation --> GameEngine
    GameEngine --> TemplateEngine
    GameEngine --> StateManager
    GameEngine --> ProviderFactory
    ProviderFactory --> OpenAI
    ProviderFactory --> Anthropic
    TemplateEngine --> Templates
    StateManager --> Sessions
    GameEngine --> Cache
```

## 核心组件架构

### 1. 游戏引擎 (GameEngine)

**位置**: [`src/lib/game-engine.ts`](src/lib/game-engine.ts:18)

**职责**:
- 游戏会话生命周期管理
- 回合处理逻辑
- AI响应验证和状态更新
- 历史记录管理

**关键设计决策**:
- 使用单例模式确保全局一致性
- globalThis存储解决Next.js热重载问题
- 异步初始化避免阻塞

**核心方法**:
- [`createSession()`](src/lib/game-engine.ts:35): 创建新游戏会话
- [`processTurn()`](src/lib/game-engine.ts:138): 处理玩家输入
- [`getSession()`](src/lib/game-engine.ts:239): 获取会话状态

### 2. 模板系统架构

**分层设计**:
```
基础规则层 (BaseRules)
    ↓
游戏类型层 (GenreRules)  
    ↓
世界设定层 (WorldSetting)
    ↓
实例配置层 (InstanceConfig)
```

**实现位置**: [`src/lib/templates/`](src/lib/templates/)

**核心组件**:
- [`PromptTemplate`](src/lib/types.ts:85): 模板接口定义
- [`TemplateRepository`](src/lib/templates/index.ts:10): 模板注册和管理
- [`NunjucksTemplateEngine`](src/lib/nunjucks-engine.ts:15): 模板渲染引擎

**设计优势**:
- 模块化：每层可独立开发和测试
- 可复用：基础规则和游戏类型可跨世界复用
- 可扩展：轻松添加新的游戏类型和世界设定

### 3. AI集成架构

**设计模式**: 工厂模式 + 适配器模式

**核心组件**:
- [`AIProviderFactory`](src/lib/ai-providers/factory.ts:8): 提供商工厂
- [`AIProvider`](src/lib/ai-providers/base.ts): 统一接口
- [`OpenAIProvider`](src/lib/ai-providers/openai.ts): OpenAI适配器
- [`AnthropicProvider`](src/lib/ai-providers/anthropic.ts): Anthropic适配器

**扩展性**:
- 新AI提供商只需实现AIProvider接口
- 工厂注册机制支持动态加载
- 统一的错误处理和重试逻辑

### 4. 状态管理架构

**组件**: [`GameStateManager`](src/lib/game-state-manager.ts:8)

**功能**:
- 游戏状态快照
- 历史记录压缩
- 分支管理
- 状态比较

**关键特性**:
- 智能历史压缩减少token使用
- 快照系统支持存档/读档
- 增量状态更新优化性能

## 数据流架构

### 游戏会话流程

```mermaid
sequenceDiagram
    participant Player
    participant UI
    participant API
    participant GameEngine
    participant AI
    participant Template
    
    Player->>UI: 选择模板
    UI->>API: POST /api/game/create-session
    API->>GameEngine: createSession()
    GameEngine->>Template: 获取模板
    GameEngine->>AI: 初始化场景
    AI-->>GameEngine: 场景描述
    GameEngine-->>API: 会话对象
    API-->>UI: 会话ID
    UI-->>Player: 显示游戏界面
    
    Player->>UI: 输入行动
    UI->>API: POST /api/game/process-turn
    API->>GameEngine: processTurn()
    GameEngine->>Template: 组装提示词
    GameEngine->>AI: 发送请求
    AI-->>GameEngine: 结构化响应
    GameEngine-->>API: 游戏响应
    API-->>UI: 响应数据
    UI-->>Player: 显示结果
```

### 数据存储架构

**当前实现**: 内存存储
- Map结构存储活跃会话
- 服务器重启数据丢失

**计划实现**: 分层存储
```
内存层 (Redis缓存)
    ↓
数据库层 (PostgreSQL)
    ↓
备份层 (对象存储)
```

## 技术决策说明

### 1. Next.js 14 App Router

**选择原因**:
- 服务端渲染支持SEO
- API Routes简化后端开发
- 内置优化和缓存
- 优秀的开发体验

**优势**:
- 全栈TypeScript支持
- 自动代码分割
- 内置安全特性
- 丰富的生态系统

### 2. TypeScript严格模式

**实施**:
- 启用所有严格检查
- 完整的类型定义
- 运行时验证 (Zod)

**收益**:
- 编译时错误检测
- 更好的IDE支持
- 代码自文档化
- 重构安全性

### 3. 分层模板架构

**设计理念**:
- 关注点分离
- 可组合性
- 可测试性

**实现细节**:
- Nunjucks模板引擎
- 自定义过滤器扩展
- 响应验证Schema

### 4. 多AI提供商支持

**架构优势**:
- 避免供应商锁定
- 成本优化
- 性能比较
- 备用方案

**实现策略**:
- 统一接口抽象
- 工厂模式管理
- 配置驱动切换

## 性能优化策略

### 1. 前端优化

**代码分割**:
- 路由级别分割
- 组件懒加载
- 第三方库分离

**渲染优化**:
- React.memo优化重渲染
- useMemo缓存计算结果
- 虚拟滚动长列表

### 2. 后端优化

**缓存策略**:
- 模板编译缓存
- AI响应缓存
- 会话状态缓存

**并发处理**:
- 异步非阻塞操作
- 连接池管理
- 请求限流

### 3. AI优化

**Token管理**:
- 智能历史压缩
- 上下文窗口管理
- 提示词优化

**成本控制**:
- 模型选择策略
- 响应缓存
- 使用量监控

## 安全架构

### 1. 输入验证

**实施**:
- Zod Schema验证
- SQL注入防护
- XSS攻击防护
- 请求大小限制

### 2. 认证授权

**当前状态**: MVP阶段无认证
**计划实现**:
- JWT Token认证
- 角色权限控制
- API限流
- 会话管理

### 3. 数据保护

**措施**:
- 环境变量管理
- 敏感数据加密
- 日志脱敏
- 安全头设置

## 扩展性设计

### 1. 水平扩展

**无状态设计**:
- API无状态
- 会话外部存储
- 负载均衡支持

**微服务准备**:
- 模块化架构
- 清晰接口定义
- 独立部署能力

### 2. 功能扩展

**插件系统**:
- 模板插件化
- AI提供商插件
- 中间件系统
- 事件驱动架构

## 监控和调试

### 1. 日志系统

**实现**: [`src/lib/logger.ts`](src/lib/logger.ts)
- 结构化日志
- 多级别输出
- 性能指标记录
- 错误追踪

### 2. 错误处理

**策略**:
- 全局错误边界
- 优雅降级
- 用户友好提示
- 详细错误日志

### 3. 性能监控

**指标**:
- API响应时间
- AI调用延迟
- 内存使用情况
- 错误率统计

## 部署架构

### 1. 当前部署

**方式**: 单实例部署
- Vercel/Netlify支持
- 环境变量配置
- 自动SSL证书

### 2. 生产部署计划

**架构**:
```
CDN (静态资源)
    ↓
负载均衡器
    ↓
应用服务器集群
    ↓
数据库集群
```

**特性**:
- 自动扩缩容
- 健康检查
- 滚动更新
- 灾难恢复

## 未来架构演进

### 1. 微服务化

**拆分计划**:
- 游戏引擎服务
- AI网关服务
- 用户认证服务
- 模板管理服务

### 2. 实时功能

**WebSocket集成**:
- 实时游戏更新
- 多人协作
- 推送通知
- 状态同步

### 3. AI增强

**本地模型**:
- 私有部署支持
- 成本优化
- 延迟改善
- 数据隐私