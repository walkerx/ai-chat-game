# OpenAI BaseURL 配置指南

## 🔧 支持自定义OpenAI BaseURL

现在可以配置自定义的OpenAI API base URL，支持：
- 官方OpenAI API
- 自托管的OpenAI兼容服务
- API代理服务

## 📝 配置方法

### 1. 环境变量配置
在 `.env.local` 文件中配置：

```env
# 使用官方API (默认)
OPENAI_BASE_URL=https://api.openai.com/v1

# 使用代理或自托管
OPENAI_BASE_URL=https://your-proxy.com/v1
OPENAI_BASE_URL=https://your-openai-compatible-instance.com
```

### 2. 示例配置

#### 官方OpenAI API
```env
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1
```

#### 本地代理 (如Ollama)
```env
OPENAI_API_KEY=sk-ollama-local
OPENAI_BASE_URL=http://localhost:11434/v1
```

#### 云端代理
```env
OPENAI_API_KEY=your-proxy-key
OPENAI_BASE_URL=https://api.your-proxy.com/v1
```

#### 第三方兼容服务
```env
OPENAI_API_KEY=your-service-key
OPENAI_BASE_URL=https://api.第三服务商.com/v1
```

## 🚀 使用场景

### 1. 自托管服务
如果部署了自托管的OpenAI兼容服务：
- **Ollama**: `http://localhost:11434/v1`
- **LocalAI**: `http://your-server:8080/v1`
- **FastChat**: `http://your-server:21001/v1`

### 2. API代理服务
使用代理服务绕过地域限制：
- 配置代理URL
- 使用代理提供的API密钥
- 享受加速和稳定性提升

### 3. 开发测试
本地开发时使用mock服务：
- Mock服务地址
- 模拟AI响应
- 降低开发成本

## ⚙️ 技术实现

### OpenAIProvider支持
```typescript
constructor(apiKey?: string, baseURL?: string) {
  const customBaseURL = baseURL || process.env.OPENAI_BASE_URL;

  this.client = new OpenAI({
    apiKey: apiKey || process.env.OPENAI_API_KEY,
    ...(customBaseURL && { baseURL: customBaseURL }),
  });
}
```

### 工厂模式支持
```typescript
AIProviderFactory.create('openai', {
  apiKey: 'your-key',
  baseURL: 'your-base-url',
});
```

## 📋 配置检查清单

配置完成后请检查：

- [ ] `.env.local` 文件存在
- [ ] `OPENAI_API_KEY` 已配置
- [ ] `OPENAI_BASE_URL` 已配置（可选）
- [ ] BaseURL格式正确（以 `/v1` 结尾）
- [ ] 网络连接正常
- [ ] API密钥有效

## 🔍 测试BaseURL配置

### 方法1: 启动项目测试
```bash
npm run dev
```

访问首页，尝试启动游戏，观察是否能正常调用AI。

### 方法2: API测试
使用curl测试连接：
```bash
curl -H "Authorization: Bearer $OPENAI_API_KEY" \
     $OPENAI_BASE_URL/models
```

如果返回模型列表，说明配置成功。

## ⚠️ 注意事项

1. **BaseURL格式**
   - 必须以 `/v1` 结尾
   - 例如: `https://api.openai.com/v1` ✓
   - 例如: `https://api.openai.com` ✗

2. **API密钥兼容性**
   - 不同的BaseURL可能需要不同的API密钥
   - 使用代理服务时，使用代理提供的密钥
   - 自托管服务可能需要本地密钥

3. **模型名称**
   - 不同服务支持的模型可能不同
   - 检查服务文档确认可用模型
   - 常见模型: `gpt-3.5-turbo`, `gpt-4`, `gpt-4-turbo`

4. **网络访问**
   - 确保服务器可以访问配置的BaseURL
   - 防火墙规则可能需要调整
   - 代理服务可能需要特殊认证

## 🛠️ 常见问题

### Q: 提示"Invalid API key"
**A**:
- 检查API密钥是否正确
- 确认BaseURL对应的服务类型
- 验证密钥权限

### Q: 提示"Model not found"
**A**:
- 检查该服务是否支持该模型
- 尝试使用其他模型名称
- 查看服务文档确认可用模型

### Q: 连接超时
**A**:
- 检查网络连接
- 确认BaseURL格式正确
- 尝试使用curl测试连接

### Q: 401 Unauthorized
**A**:
- API密钥无效
- 密钥权限不足
- BaseURL与服务不匹配

## 📚 相关文档

- [OpenAI API文档](https://platform.openai.com/docs)
- [Ollama部署指南](https://ollama.ai)
- [LocalAI文档](https://localai.io)
- [Next.js环境变量](https://nextjs.org/docs/basic-features/environment-variables)

## 🎯 最佳实践

1. **开发环境**
   - 使用本地或mock服务
   - 降低AI调用成本
   - 快速迭代测试

2. **生产环境**
   - 使用官方或稳定代理
   - 配置备用方案
   - 监控API使用量

3. **安全考虑**
   - 不要在前端暴露API密钥
   - 使用环境变量存储
   - 定期轮换密钥

---

**BaseURL配置支持已完全集成到项目中！**

如有问题，请参考 [DEVELOPMENT.md](./DEVELOPMENT.md) 或 [README.md](./README.md)
