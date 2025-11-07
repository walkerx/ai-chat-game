# AI驱动文字游戏引擎

一个基于AI技术的文字游戏引擎，通过提示词模板系统实现多种游戏类型的智能生成。

## 项目特性

- ✨ **AI驱动**: 使用GPT-4和Claude等先进AI模型
- 🎮 **多游戏类型**: 支持奇幻冒险、推理解谜、生存恐怖等类型
- 📝 **模板系统**: 通过提示词模板快速创建新游戏
- 💬 **智能对话**: AI作为游戏主持人提供沉浸式体验
- 📱 **响应式设计**: 完美适配桌面和移动设备
- 🎨 **现代UI**: 基于Next.js和Tailwind CSS的现代化界面

## 技术栈

### 前端
- Next.js 14 (App Router)
- React 18
- TypeScript
- Tailwind CSS
- Lucide Icons

### 后端
- Next.js API Routes
- tRPC (类型安全API)
- Zod (数据验证)

### AI集成
- OpenAI GPT-4
- Anthropic Claude
- 多厂商AI适配器

### 数据层
- PostgreSQL (计划)
- Redis (缓存，计划)
- Supabase (BaaS，计划)

## 快速开始

### 1. 安装依赖

```bash
npm install
# 或
yarn install
```

### 2. 配置环境变量

创建 `.env.local` 文件：

```bash
# AI API Keys
OPENAI_API_KEY=your_openai_api_key_here
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# 数据库 (可选，MVP阶段使用内存存储)
DATABASE_URL=postgresql://postgres:password@localhost:5432/ai_chat_game

# Supabase (可选)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. 运行开发服务器

```bash
npm run dev
# 或
yarn dev
```

在浏览器中打开 [http://localhost:3000](http://localhost:3000)

## 项目结构

```
ai-chat-game/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/               # API路由
│   │   │   ├── game/          # 游戏相关API
│   │   │   └── templates/     # 模板相关API
│   │   ├── game/              # 游戏页面
│   │   ├── page.tsx           # 首页
│   │   └── layout.tsx         # 根布局
│   ├── components/            # React组件
│   │   └── GameChat.tsx       # 游戏聊天界面
│   ├── lib/                   # 核心库
│   │   ├── ai-providers/      # AI提供商
│   │   ├── templates/         # 游戏模板
│   │   ├── game-engine.ts     # 游戏引擎
│   │   ├── template-engine.ts # 模板引擎
│   │   ├── game-state-manager.ts # 状态管理
│   │   └── types.ts           # 类型定义
│   └── styles/                # 样式文件
│       └── globals.css
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── README.md
```

## 核心架构

### 1. 游戏引擎 (GameEngine)

负责管理游戏循环、状态转换和AI交互。

```typescript
const gameEngine = new GameEngine();

// 创建新游戏
const session = await gameEngine.createSession(
  template,
  playerName,
  userId
);

// 处理玩家输入
const response = await gameEngine.processTurn(sessionId, playerInput);
```

### 2. 提示词模板系统

分层模板架构：
- **基础规则层**: 所有游戏共享的通用机制
- **游戏类型层**: 特定类型的规则和机制
- **世界设定层**: 具体的世界观和背景
- **实例配置层**: 单次游戏的配置

### 3. AI集成层

多厂商AI适配器：

```typescript
import { AIProviderFactory } from './ai-providers/factory';

const provider = AIProviderFactory.create('openai');
const response = await provider.chat({
  messages: [
    { role: 'system', content: '...' },
    { role: 'user', content: '...' }
  ],
  model: 'deepseek-v3-1-250821',
  temperature: 0.8
});
```

## 游戏模板

### 内置模板

1. **奇幻冒险** (Fantasy Adventure)
   - 剑与魔法的奇幻世界
   - 属性系统、物品收集
   - 史诗般的冒险体验

2. **推理解谜** (Mystery Detective)
   - 侦探调查破案
   - 线索收集、证据分析
   - 严密的逻辑推理

3. **生存恐怖** (Survival Horror)
   - 恐怖环境生存
   - 理智值系统
   - 紧张刺激的氛围

### 创建自定义模板

```typescript
import { PromptTemplate } from './types';

const myTemplate: PromptTemplate = {
  id: 'my-custom-game',
  version: '1.0.0',
  layers: {
    base: { /* 基础规则 */ },
    genre: { /* 游戏类型 */ },
    world: { /* 世界设定 */ },
    instance: { /* 实例配置 */ }
  },
  responseSchema: z.object({ /* 响应格式 */ }),
  aiParameters: { /* AI参数 */ }
};
```

## API 文档

### 创建游戏会话

```bash
POST /api/game/create-session
Content-Type: application/json

{
  "templateId": "fantasy-adventure",
  "playerName": "我的角色"
}

# 返回
{
  "id": "session_xxx",
  "status": "active",
  "state": { /* 游戏状态 */ },
  "history": [ /* 游戏历史 */ ]
}
```

### 处理游戏回合

```bash
POST /api/game/process-turn
Content-Type: application/json

{
  "sessionId": "session_xxx",
  "input": "玩家输入的行动"
}

# 返回
{
  "description": "场景描述",
  "choices": [ /* 可选择行动 */ ],
  "scene": "场景名称",
  "status": "active|completed|failed"
}
```

## 开发计划

### MVP (当前)
- [x] 基础游戏引擎
- [x] 提示词模板系统
- [x] AI集成 (OpenAI/Claude)
- [x] 基础UI界面
- [x] 3个内置模板
- [x] 游戏会话管理

### 下一版本 (v1.1)
- [ ] 用户认证系统
- [ ] 数据库持久化
- [ ] 存档/读档功能
- [ ] 更多游戏模板
- [ ] 模板自定义界面
- [ ] 移动端优化

### 未来版本 (v2.0)
- [ ] 多人游戏支持
- [ ] 实时协作
- [ ] 社区模板市场
- [ ] AI图像生成集成
- [ ] 语音交互
- [ ] 高级编辑器工具

## 贡献指南

欢迎提交Issue和Pull Request！

### 开发规范
项目采用宪法驱动的开发模式，所有开发必须遵守《AI Chat Game Engine Constitution》(`.specify/memory/constitution.md`)中定义的五大核心原则：

1. **模板优先架构** - 所有游戏逻辑必须使用4层模板系统（基础/类型/世界/实例）
2. **类型安全AI集成** - 所有AI交互必须使用TypeScript严格模式，AI响应必须使用Zod验证
3. **模块化单一职责** - 每个模块必须有明确职责，通过公共接口交互
4. **边界验证** - 所有外部输入、AI响应、API调用必须经过Zod验证
5. **简洁与迭代** - 从最简单的解决方案开始，避免过早复杂化

**技术要求**:
- TypeScript严格模式，noImplicitAny启用
- 遵循ESLint和Prettier配置
- 所有公共API必须有TypeScript类型定义
- 使用conventional commits规范提交信息
- 所有AI响应必须验证Zod模式
- 错误处理使用结构化错误对象

**开发工作流**:
1. 从main分支创建feature分支
2. 编写用户故事和验收标准
3. 实现核心功能
4. 添加验证和错误处理
5. 运行ESLint和TypeScript检查
6. 更新文档
7. 创建Pull Request

### 代码提交

```bash
git checkout -b feature/my-feature
git commit -m "feat: 添加新功能"
git push origin feature/my-feature
```

## 许可证

MIT License

## 联系方式

- 项目主页: [GitHub仓库链接]
- 问题反馈: [GitHub Issues]
- 讨论区: [GitHub Discussions]

## 致谢

感谢以下开源项目：
- Next.js
- OpenAI
- Anthropic
- Tailwind CSS
- Lucide
