# Conversation Module Architecture

## 📁 目录结构

```
src/lib/conversation/
├── core/                           # 核心组件
│   ├── index.ts                   # 核心组件导出
│   ├── manager.ts                 # 重构后的对话管理器 (~250行)
│   └── manager-legacy.ts          # 原始管理器备份 (1235行)
├── services/                       # 服务层
│   ├── index.ts                   # 服务统一导出
│   ├── lifecycle/                 # 生命周期服务
│   │   ├── index.ts
│   │   └── session-lifecycle-service.ts
│   ├── messaging/                 # 消息处理服务
│   │   ├── index.ts
│   │   ├── message-processing-service.ts
│   │   ├── message-service.ts
│   │   ├── message-service-factory.ts
│   │   └── lorebook-service.ts
│   └── maintenance/               # 维护服务
│       ├── index.ts
│       └── session-maintenance-service.ts
├── utils/                          # 工具类
│   ├── index.ts
│   └── performance-monitor.ts
├── types/                          # 类型定义
│   ├── index.ts
│   └── types.ts
└── index-new.ts                    # 新的主导出文件
```

## 🏗️ 架构设计

### 核心原则
- **单一职责原则**: 每个服务只负责一个特定领域
- **依赖注入**: 服务间通过构造函数注入依赖
- **高内聚低耦合**: 相关功能聚集，服务间松耦合
- **可测试性**: 每个服务可独立测试

### 服务职责

#### 🔧 **Core Layer**
- **ConversationManager**: 主协调器，编排各服务

#### 📊 **Services Layer**
- **SessionLifecycleService**: 会话CRUD、创建、存储、基本生命周期
- **MessageProcessingService**: 消息处理、AI交互、历史管理
- **SessionMaintenanceService**: 清理、过期、恢复、验证

#### 🛠️ **Utils Layer**
- **PerformanceMonitor**: 性能监控和指标收集

#### 📝 **Types Layer**
- **Type Definitions**: 所有接口和类型定义

## 📈 重构成果

### 改进前
- 单一文件: 1235行
- 31个方法混合职责
- 难以测试和维护

### 改进后
- **4个专门服务** + 1个协调器
- **每个服务**: 200-350行
- **职责明确**: 易测试、易维护
- **模块化**: 可独立开发部署

## 🚀 使用方式

### 基本导入
```typescript
// 导入主要组件
import { ConversationManager } from '@/lib/conversation';

// 导入特定服务
import { SessionLifecycleService } from '@/lib/conversation/services/lifecycle';
import { MessageProcessingService } from '@/lib/conversation/services/messaging';
```

### 向后兼容
```typescript
// 旧的导入方式仍然可用
import { LegacyConversationManager } from '@/lib/conversation/core';
```

## 🔧 扩展指南

### 添加新服务
1. 在对应的服务目录创建新文件
2. 实现服务接口
3. 在服务的index.ts中导出
4. 在主index.ts中更新导出

### 添加新工具
1. 在utils目录创建工具类
2. 在utils/index.ts中导出
3. 在主index.ts中更新导出