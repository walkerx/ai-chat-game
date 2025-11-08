# AI驱动文字游戏引擎

一个基于AI技术的文字游戏引擎，通过提示词模板系统实现多种游戏类型的智能生成。

## 项目特性

- ✨ **AI驱动**: 使用GPT-4和Claude等先进AI模型
- 🎮 **多游戏类型**: 支持奇幻冒险、推理解谜、生存恐怖等类型
- 📝 **模板系统**: 通过提示词模板快速创建新游戏
- 💬 **智能对话**: AI作为游戏主持人提供沉浸式体验
- 🤖 **CCV3角色聊天**: 与基于Character Card V3格式的AI角色进行自然对话
- 📚 **动态知识库**: 角色根据对话内容智能引用相关知识条目
- 💾 **会话持久化**: 聊天历史自动保存，支持断点续聊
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

## CCV3角色聊天功能

### 功能介绍

CCV3角色聊天是基于Character Card V3格式的AI角色对话系统，让您能够与拥有独特个性、背景故事和知识库的AI角色进行自然对话。

### 快速开始

#### 1. 访问角色页面

打开浏览器访问 [http://localhost:3000/characters](http://localhost:3000/characters)

#### 2. 开始新对话

1. 浏览可用角色列表
2. 点击任意角色的"开始聊天"按钮
3. 角色会自动发送欢迎消息
4. 输入您的消息开始对话

#### 3. 继续已有对话

在角色页面找到"继续聊天"部分，点击任意活跃会话继续之前的对话。

### 核心特性

#### 🎭 角色扮演
- 每个角色都有独特的个性、背景和对话风格
- 基于CCV3格式的标准化角色卡片
- 多种开场白选项，每次对话都有新鲜感

#### 📚 动态知识库（Lorebook）
- 角色根据对话内容自动引用相关知识
- 最多同时激活3个最相关的知识条目
- 支持常显条目（constant）和条件条目
- 智能关键词匹配算法

**示例lorebook条目：**
```json
{
  "keys": ["dragon", "dragons"],
  "content": "龙是古老的智慧爬行动物，拥有强大的魔法能力...",
  "enabled": true,
  "constant": true
}
```

当您提到"龙"时，角色会自然地在回答中引用这段知识。

#### 💾 会话持久化
- 聊天历史自动保存
- 支持30天内的断点续聊
- 多个独立对话互不干扰
- 会话到期自动清理

### API使用示例

#### 列出可用角色

```typescript
const response = await fetch('/api/ccv3/characters');
const data = await response.json();
```

#### 创建聊天会话

```typescript
const response = await fetch('/api/ccv3/create-session', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    characterId: 'character-id',
    playerName: '玩家名称',
    userId: '用户ID' // 可选
  })
});

const session = await response.json();
console.log(`会话ID: ${session.id}`);
```

#### 发送消息

```typescript
const response = await fetch('/api/ccv3/send-message', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId: 'session-id',
    message: '你好，告诉我关于这个世界的故事'
  })
});

const result = await response.json();
console.log(`角色回答: ${result.response.message.content}`);
```

#### 获取会话详情

```typescript
const response = await fetch('/api/ccv3/session/session-id');
const session = await response.json();

console.log(`角色: ${session.character.name}`);
console.log(`消息数: ${session.metadata.totalMessages}`);
console.log(`知识库引用次数: ${session.metadata.lorebookInjectionCount}`);
```

### 创建自定义角色

#### 1. 创建角色卡片文件

在 `cards/` 目录下创建 `.json` 文件：

```json
{
  "spec": "chara_card_v3",
  "spec_version": "3.0",
  "data": {
    "name": "角色名称",
    "description": "角色描述",
    "tags": ["标签1", "标签2"],
    "system_prompt": "你是...",
    "personality": "个性特征...",
    "scenario": "场景设定...",
    "first_mes": "开场白"
  }
}
```

#### 2. 添加Lorebook（可选）

```json
{
  "spec": "chara_card_v3",
  "data": {
    "name": "智慧法师",
    "character_book": {
      "name": "魔法知识",
      "entries": [
        {
          "keys": ["魔法", "咒语"],
          "content": "魔法是连接宇宙的能量...",
          "enabled": true,
          "constant": true
        }
      ]
    }
  }
}
```

#### 3. 访问新角色

重启开发服务器，新角色将自动出现在角色列表中。

### 高级用法

#### 多用户会话管理

```typescript
// 为每个用户创建独立会话
const session1 = await createSession({ userId: 'user-1' });
const session2 = await createSession({ userId: 'user-2' });

// 列出特定用户的所有会话
const response = await fetch('/api/ccv3/sessions?userId=user-1');
```

#### 会话元数据

```typescript
const session = await getSession(sessionId);
console.log({
  totalMessages: session.metadata.totalMessages,
  tokenUsage: session.metadata.tokenUsage,
  lorebookInjections: session.metadata.lorebookInjectionCount,
  lastActiveAt: session.metadata.lastActiveAt
});
```

### 完整示例角色

项目中提供了一个完整的示例角色：`cards/example-character.json`

该角色包含：
- 完整的背景故事和个性设定
- 8个lorebook条目，涵盖不同主题
- 多种开场白选项
- 详细的注释和使用说明

### 故障排除

#### 角色无响应
- 检查会话状态：`/api/ccv3/session/{id}`
- 确保会话状态为 `active`
- 检查API密钥配置

#### Lorebook未激活
- 确认角色卡片包含 `character_book` 字段
- 验证条目设置 `"enabled": true`
- 尝试在消息中使用条目关键词
- 检查条目大小（建议100-500 tokens）

#### 会话已过期
- 会话默认30天过期
- 创建新会话继续对话
- 定期检查活跃会话列表

### 完整文档

更详细的文档请参考：[CCV3角色聊天完整指南](/docs/ccv3-chat.md)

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
