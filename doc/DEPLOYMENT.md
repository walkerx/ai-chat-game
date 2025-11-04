# 部署指南

## 本地开发部署

### 1. 环境准备
确保已安装 Node.js 18+ 和 npm

```bash
node --version  # 应该 >= 18
npm --version
```

### 2. 安装依赖
```bash
npm install
```

### 3. 配置环境变量
复制 `.env.example` 到 `.env.local`：

```bash
cp .env.example .env.local
```

编辑 `.env.local`，填入你的API密钥：

```env
# 必需：OpenAI API密钥
OPENAI_API_KEY=sk-...

# 推荐：Anthropic API密钥
ANTHROPIC_API_KEY=sk-ant-...
```

获取API密钥：
- [OpenAI API Keys](https://platform.openai.com/api-keys)
- [Anthropic Console](https://console.anthropic.com/)

### 4. 验证配置
运行类型检查：
```bash
npm run typecheck
```

### 5. 启动开发服务器
```bash
npm run dev
```

访问 http://localhost:3000

### 6. 测试游戏
1. 打开浏览器访问首页
2. 选择一个游戏模板（如"奇幻冒险"）
3. 输入角色名称
4. 开始游戏体验

## Vercel部署（推荐）

Vercel是Next.js的最佳部署平台，支持一键部署。

### 步骤1: 推送代码到GitHub
```bash
git init
git add .
git commit -m "feat: initial commit"
git remote add origin <your-github-repo>
git push -u origin main
```

### 步骤2: 连接Vercel
1. 访问 [vercel.com](https://vercel.com)
2. 使用GitHub账号登录
3. 点击"New Project"
4. 导入你的GitHub仓库
5. Vercel会自动检测Next.js配置

### 步骤3: 配置环境变量
在Vercel项目设置中添加环境变量：

```
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1  # 可选：使用自定义baseURL
ANTHROPIC_API_KEY=sk-ant-...
```

### 步骤4: 部署
点击"Deploy"，等待部署完成（约2-3分钟）

### 步骤5: 测试
访问提供的URL，测试游戏功能

## Docker部署

### Dockerfile
```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

### 构建和运行
```bash
# 构建镜像
docker build -t ai-chat-game .

# 运行容器
docker run -p 3000:3000 --env-file .env.local ai-chat-game
```

## AWS部署

### 使用AWS Amplify
1. 安装AWS CLI和Amplify CLI
```bash
npm install -g @aws-amplify/cli
amplify configure
```

2. 初始化项目
```bash
amplify init
```

3. 添加托管
```bash
amplify add hosting
amplify publish
```

### 使用AWS EC2
1. 启动EC2实例（Ubuntu 20.04+）
2. 安装Node.js和npm
```bash
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

3. 克隆代码并部署
```bash
git clone <your-repo>
cd ai-chat-game
npm install
npm run build
npm start
```

4. 使用PM2管理进程
```bash
npm install -g pm2
pm2 start npm --name "ai-chat-game" -- start
pm2 startup
pm2 save
```

## 自定义域名配置

### Vercel自定义域名
1. 在Vercel项目设置中点击"Domains"
2. 添加你的域名（如：ai-chat-game.com）
3. 按照提示配置DNS记录

DNS配置示例：
```
类型: CNAME
名称: www
值: cname.vercel-dns.com

类型: A
名称: @
值: 76.76.19.61
```

### SSL证书
Vercel自动提供SSL证书，无需额外配置。

## 生产环境优化

### 1. 启用Next.js优化
```javascript
// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  compress: true,
  output: 'standalone', // 启用独立模式
  experimental: {
    optimizeCss: true,
  },
}

module.exports = nextConfig
```

### 2. 缓存策略
- 启用Redis缓存AI响应
- 使用CDN加速静态资源
- 配置浏览器缓存

### 3. 监控和日志
集成监控工具：
- **Vercel Analytics**: 性能监控
- **Sentry**: 错误追踪
- **LogRocket**: 用户会话回放

## 数据库配置（生产环境）

### Supabase (推荐)
1. 创建Supabase项目
2. 获取URL和API密钥
3. 在`.env.local`中配置：

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### PlanetScale (MySQL)
1. 创建PlanetScale数据库
2. 获取连接字符串
3. 配置`.env.local`：

```env
DATABASE_URL=mysql://username:password@aws.connect.psdb.cloud/ai_chat_game
```

## CI/CD配置

### GitHub Actions
创建 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to Vercel

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Install Vercel CLI
        run: npm install --global vercel@latest

      - name: Pull Vercel Environment Information
        run: vercel pull --yes --environment=production --token=${{ secrets.VERCEL_TOKEN }}

      - name: Build Project Artifacts
        run: vercel build --prod --token=${{ secrets.VERCEL_TOKEN }}

      - name: Deploy Project Artifacts to Vercel
        run: vercel deploy --prebuilt --prod --token=${{ secrets.VERCEL_TOKEN }}
```

## 性能监控

### Web Vitals
```bash
npm install @vercel/analytics
```

在 `layout.tsx` 中添加：
```typescript
import { Analytics } from '@vercel/analytics/react'

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
```

### 错误追踪 (Sentry)
```bash
npm install @sentry/nextjs
npx @sentry/wizard -i nextjs
```

## 常见部署问题

### Q: 构建失败
**A**: 检查TypeScript错误，运行 `npm run typecheck`

### Q: API密钥无效
**A**: 确保在部署平台配置了正确的环境变量

### Q: 页面空白
**A**: 检查控制台错误，确保API可以访问

### Q: AI调用失败
**A**: 验证网络连接和API密钥权限

### Q: 构建时间过长
**A**: 使用Vercel缓存，优化依赖

## 成本估算

### Vercel (推荐)
- **Hobby Plan**: 免费（适合个人项目）
- **Pro Plan**: $20/月（100GB带宽，团队使用）

### 服务器成本
- **AWS EC2 t3.medium**: ~$30/月
- **DigitalOcean Droplet**: ~$12/月

### AI成本
- **OpenAI GPT-4**: ~$0.03/1K tokens
- **Anthropic Claude**: ~$0.015/1K tokens
- **平均每局游戏**: $0.01-0.05

### 数据库
- **Supabase Free**: 免费（500MB存储）
- **Supabase Pro**: $25/月（8GB存储）

## 下一步

部署成功后，可以：
1. 配置自定义域名
2. 集成Google Analytics
3. 添加用户反馈系统
4. 实施数据库持久化
5. 添加用户认证系统

## 支持

遇到部署问题？
- 检查 [Vercel文档](https://vercel.com/docs)
- 查看 [Next.js部署指南](https://nextjs.org/docs/deployment)
- 参考项目 [README.md](./README.md)
