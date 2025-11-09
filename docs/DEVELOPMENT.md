# 开发指南

## 环境准备

### 1. 克隆项目
```bash
git clone <your-repo>
cd ai-chat-game
```

### 2. 安装依赖
```bash
npm install
```

### 3. 配置环境变量
复制 `.env.example` 到 `.env.local` 并填入必要的API密钥：

```bash
cp .env.example .env.local
```

**必须配置：**
- `OPENAI_API_KEY`: OpenAI API密钥
- `ANTHROPIC_API_KEY`: Anthropic API密钥（可选，但推荐）

### 4. 启动开发服务器
```bash
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)

## 开发工作流

### 代码结构

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API路由
│   │   ├── game/          # 游戏相关API
│   │   │   ├── create-session/
│   │   │   ├── process-turn/
│   │   │   └── session/[id]/
│   │   └── templates/     # 模板相关API
│   ├── game/              # 游戏页面
│   ├── page.tsx           # 首页
│   ├── layout.tsx         # 根布局
│   └── globals.css        # 全局样式
├── components/            # React组件
│   └── GameChat.tsx       # 游戏聊天界面
├── lib/                   # 核心库
│   ├── ai-providers/      # AI提供商抽象层
│   │   ├── base.ts        # 基础接口
│   │   ├── openai.ts      # OpenAI实现
│   │   ├── anthropic.ts   # Anthropic实现
│   │   └── factory.ts     # 提供商工厂
│   ├── templates/         # 游戏模板
│   │   ├── fantasy-adventure.ts
│   │   ├── mystery-detective.ts
│   │   ├── survival-horror.ts
│   │   └── index.ts       # 模板仓库
│   ├── game-engine.ts     # 游戏引擎核心
│   ├── template-engine.ts # 提示词模板引擎
│   ├── game-state-manager.ts # 状态管理
│   └── types.ts           # TypeScript类型定义
```

### 添加新的AI提供商

1. 在 `src/lib/ai-providers/` 下创建新的提供商实现

```typescript
// src/lib/ai-providers/my-provider.ts
import { BaseAIProvider, ChatRequest, ChatResponse } from './base';

export class MyProvider extends BaseAIProvider {
  id = 'my-provider';
  name = 'My AI Provider';

  constructor(apiKey?: string, baseURL?: string) {
    super();
    // 初始化逻辑，支持baseURL
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    // 实现聊天逻辑
  }

  async *stream(request: ChatRequest): AsyncIterable<StreamChunk> {
    // 实现流式响应
  }

  estimateCost(promptTokens: number, completionTokens: number): number {
    // 计算成本
  }
}
```

2. 在 `factory.ts` 中注册

```typescript
AIProviderFactory.register('my-provider', () => new MyProvider());
```

### 添加新游戏模板

1. 在 `src/lib/templates/` 下创建模板文件

```typescript
// src/lib/templates/my-template.ts
import { z } from 'zod';
import { PromptTemplate } from '../types';

const MyTemplateResponse = z.object({
  description: z.string(),
  choices: z.array(z.object({
    text: z.string(),
    consequence: z.string(),
  })),
  scene: z.string(),
  status: z.enum(['active', 'completed', 'failed']),
});

export const myTemplate: PromptTemplate = {
  id: 'my-template',
  version: '1.0.0',
  layers: {
    base: { /* ... */ },
    genre: { /* ... */ },
    world: { /* ... */ },
    instance: { /* ... */ },
  },
  responseSchema: MyTemplateResponse,
  aiParameters: {
    model: 'deepseek-v3-1-250821',
    temperature: 0.7,
    maxTokens: 800,
  },
};
```

2. 在 `index.ts` 中注册

```typescript
import { myTemplate } from './my-template';

// 在 TemplateRepository 构造函数中
this.registerTemplate(myTemplate);
```

### 添加新的API端点

在 `src/app/api/` 下创建路由：

```typescript
// src/app/api/my-endpoint/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    // 处理逻辑
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: '错误信息' },
      { status: 500 }
    );
  }
}
```

## 测试

### 运行类型检查
```bash
npm run typecheck
```

### 代码检查
```bash
npm run lint
```

### 构建测试
```bash
npm run build
```

## 调试技巧

### 1. 查看AI响应
在 `src/lib/game-engine.ts` 中添加日志：

```typescript
console.log('AI Response:', aiResponse);
```

### 2. 调试模板渲染
在 `src/lib/template-engine.ts` 中打印提示词：

```typescript
console.log('Composed Prompt:', prompt);
```

### 3. 验证游戏状态
在 `src/components/GameChat.tsx` 中查看会话状态：

```typescript
console.log('Session:', session);
```

## 性能优化

### 1. 避免AI调用过多
- 使用缓存存储常用响应
- 实现节流机制限制API调用
- 压缩历史对话减少token使用

### 2. 优化前端渲染
- 使用 React.memo 缓存组件
- 实现虚拟滚动处理大量消息
- 使用 useMemo 和 useCallback 缓存计算

### 3. 数据库优化
- 使用索引加速查询
- 实现连接池复用数据库连接
- 使用Redis缓存频繁访问的数据

## 常见问题

### Q: AI返回格式错误
A: 检查模板的Zod Schema，确保AI正确理解了响应格式要求

### Q: 会话丢失
A: MVP使用内存存储，服务器重启会丢失会话。需要实现持久化存储

### Q: API调用失败
A: 检查API密钥是否正确配置，确认网络连接正常

### Q: 提示词过长
A: 实现历史压缩机制，保留关键信息丢弃次要内容

## 贡献指南

1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/amazing-feature`)
3. 提交更改 (`git commit -m 'feat: 添加新特性'`)
4. 推送到分支 (`git push origin feature/amazing-feature`)
5. 创建 Pull Request

### 代码规范
- 使用 TypeScript 严格模式
- 遵循 ESLint 规则
- 添加适当的 JSDoc 注释
- 保持函数和变量的命名清晰
- 为复杂逻辑添加注释

### 提交信息规范
- `feat`: 新功能
- `fix`: 错误修复
- `docs`: 文档更改
- `style`: 代码格式调整
- `refactor`: 重构
- `test`: 测试相关
- `chore`: 构建或辅助工具的变动

示例：`feat: 添加推理解谜游戏模板`
