# CCV3 LLM 集成指南

## 问题解决总结

### ✅ **已修复**

**1. Mock 响应问题**
- **原因**: `template-engine.ts` 中使用硬编码的 mock 响应
- **位置**: `src/lib/ccv3/template-engine.ts:84-90`
- **修复**: 替换为真正的 OpenAI/Anthropic LLM 调用

**2. TypeScript 语法错误**
- 修复了所有类型不匹配问题
- 解决了模块间类型冲突
- 应用了必要的类型断言

### 🔧 **LLM 集成修改**

**1. 导入 AI 提供商**
```typescript
// src/lib/ccv3/template-engine.ts
import { AIProvider } from '../ai-providers/base';
import { AIProviderFactory } from '../ai-providers/factory';
```

**2. 初始化 AI 提供商**
```typescript
// 构造函数中
const providerId = (process.env.AI_PROVIDER || 'openai') as 'openai' | 'anthropic';
const apiKey = process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY;
this.aiProvider = AIProviderFactory.create(providerId, { apiKey });
```

**3. 生成响应时调用 LLM**
```typescript
// generateResponse 方法中
const response = await this.aiProvider.chat({
  messages: [{ role: 'system', content: prompt }],
  model: config.model || 'gpt-4',
  temperature: config.temperature || 0.8,
  maxTokens: config.maxTokens || 1000,
});
```

## 🚀 **如何测试 LLM 是否工作**

### 1. 配置 API 密钥

在 `.env.local` 文件中添加：
```bash
# OpenAI (推荐)
OPENAI_API_KEY=sk-...

# 或 Anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

### 2. 启动应用
```bash
npm run dev
```

### 3. 验证 LLM 调用

**方式一: 浏览器开发者工具**
1. 打开 http://localhost:3000/ccv3-chat
2. 打开浏览器开发者工具 → Network 标签
3. 发送消息，观察 API 调用
4. 查看 `/api/ccv3/send-message` 的响应时间
   - Mock 响应: < 100ms
   - LLM 响应: 1-5 秒（取决于模型）

**方式二: 服务器日志**
1. 启动时应该看到:
   ```
   CCV3 Template Engine initialized with AI provider {"provider":"openai"}
   ```
2. 发送消息时应该看到:
   ```
   AI response generated {"model":"gpt-4","tokens":123}
   ```

**方式三: 响应质量**
- Mock 响应: 简短、固定的几句话
- LLM 响应: 长篇、上下文相关的角色扮演内容

## 🔍 **故障排除**

### 问题 1: 仍然是秒回且内容短
**检查**:
- 是否看到 `AI response generated` 日志
- API 密钥是否正确配置
- 网络连接是否正常

**解决方案**:
```bash
# 检查环境变量
echo $OPENAI_API_KEY
echo $ANTHROPIC_API_KEY
```

### 问题 2: API 调用失败
**常见错误**:
- `OpenAI API key not provided` → 配置 API 密钥
- `401 Unauthorized` → API 密钥无效
- `429 Too Many Requests` → 达到 API 限制

### 问题 3: TypeScript 错误
如果出现类型错误，运行:
```bash
npx tsc --noEmit
```

## 📝 **代码变更列表**

1. **session-manager.ts**
   - 添加 globalThis 单例模式
   - 修复类型错误
   - 解决重复方法问题

2. **template-engine.ts** ⭐
   - 导入 AI 提供商
   - 初始化 AI 提供商实例
   - 替换 mock 响应为真实 LLM 调用

3. **types.ts**
   - 添加缺失的错误码

4. **sessions/route.ts**
   - 修复类型断言

5. **lorebook-engine.ts**
   - 解决类型冲突
   - 修复属性访问问题

6. **page.tsx**
   - 修复 API 响应结构访问

## 🎯 **预期结果**

现在发送消息时应该看到:
1. **响应时间**: 1-5 秒（取决于模型和网络）
2. **响应质量**: 详细的角色扮演回复
3. **日志输出**: 包含 token 使用统计
4. **无错误**: 完整的对话流程

## 📚 **支持的模型**

**OpenAI**:
- gpt-4
- gpt-4-turbo
- gpt-3.5-turbo

**Anthropic**:
- claude-3-5-sonnet-20241022
- claude-3-5-haiku-20241022

通过 `AI_PROVIDER` 环境变量切换。
