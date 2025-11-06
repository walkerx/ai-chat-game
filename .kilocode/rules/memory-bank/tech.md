# 技术栈和开发环境

## 核心技术栈

### 前端技术

#### Next.js 14
- **版本**: 14.1.0
- **特性**: App Router, Server Components, Turbopack
- **选择原因**: 
  - 全栈React框架
  - 优秀的开发体验
  - 内置优化和SEO
  - 服务端渲染支持

#### React 18
- **版本**: ^18.2.0
- **特性**: Concurrent Features, Automatic Batching
- **使用模式**: 函数组件 + Hooks

#### TypeScript
- **版本**: ^5.3.3
- **配置**: 严格模式
- **特性**:
  - 类型安全
  - 编译时错误检测
  - 优秀的IDE支持
  - 代码自文档化

#### Tailwind CSS
- **版本**: ^3.4.1
- **配置**: [`tailwind.config.ts`](tailwind.config.ts)
- **特性**:
  - 实用优先的CSS框架
  - 响应式设计
  - 深色模式支持
  - 自定义主题

### 后端技术

#### Next.js API Routes
- **模式**: App Router
- **特性**:
  - 服务端函数
  - 中间件支持
  - 自动类型安全
  - 边缘运行时支持

#### Node.js
- **版本**: 18+
- **运行时**: V8引擎
- **特性**: ES2022支持, 性能优化

### 数据验证

#### Zod
- **版本**: ^3.22.4
- **用途**: 运行时类型验证
- **特性**:
  - TypeScript优先
  - 类型推断
  - 错误处理
  - Schema组合

### AI集成

#### OpenAI SDK
- **版本**: ^4.26.0
- **功能**: GPT-4, GPT-3.5集成
- **特性**: 流式响应, 函数调用

#### Anthropic SDK
- **版本**: ^0.20.0
- **功能**: Claude 3集成
- **特性**: 流式响应, 长上下文

### 模板引擎

#### Nunjucks
- **版本**: ^3.2.4
- **类型**: @types/nunjucks ^3.2.6
- **特性**:
  - 强大的模板语言
  - 继承和包含
  - 自定义过滤器
  - 异步渲染

### 日志系统

#### Pino
- **版本**: ^10.1.0
- **特性**:
  - 高性能日志
  - 结构化输出
  - 多级别日志
  - 可配置输出

### UI组件

#### Lucide React
- **版本**: ^0.314.0
- **功能**: 图标库
- **特性**:
  - 现代设计
  - Tree-shaking支持
  - 多种风格
  - TypeScript支持

## 开发环境配置

### 包管理
- **工具**: npm
- **配置文件**: [`package.json`](package.json)
- **脚本**:
  ```json
  {
    "dev": "next dev",
    "build": "next build", 
    "start": "next start",
    "lint": "next lint",
    "typecheck": "tsc --noEmit"
  }
  ```

### 代码质量

#### ESLint
- **配置**: [`.eslintrc.json`](.eslintrc.json)
- **规则**: Next.js推荐配置
- **特性**:
  - 代码规范检查
  - 自动修复
  - IDE集成

#### TypeScript配置
- **配置文件**: [`tsconfig.json`](tsconfig.json)
- **编译选项**:
  - 严格模式
  - 目标ES2020
  - 模块解析
  - 路径映射

### 样式处理

#### PostCSS
- **版本**: ^8.4.33
- **配置**: [`postcss.config.js`](postcss.config.js)
- **插件**: Autoprefixer

#### Autoprefixer
- **版本**: ^10.4.17
- **功能**: CSS自动前缀
- **浏览器支持**: 现代浏览器

## 项目依赖详解

### 生产依赖

```json
{
  "@anthropic-ai/sdk": "^0.20.0",    // Anthropic AI集成
  "@types/nunjucks": "^3.2.6",     // Nunjucks类型定义
  "lucide-react": "^0.314.0",      // 图标库
  "next": "14.1.0",                // React框架
  "nunjucks": "^3.2.4",            // 模板引擎
  "openai": "^4.26.0",              // OpenAI集成
  "pino": "^10.1.0",               // 日志系统
  "react": "^18.2.0",              // UI库
  "react-dom": "^18.2.0",           // DOM渲染
  "zod": "^3.22.4"                 // 数据验证
}
```

### 开发依赖

```json
{
  "@types/node": "^20.11.0",        // Node.js类型
  "@types/react": "^18.2.48",       // React类型
  "@types/react-dom": "^18.2.18",   // React DOM类型
  "autoprefixer": "^10.4.17",       // CSS前缀
  "eslint": "^8.56.0",             // 代码检查
  "eslint-config-next": "14.1.0",    // Next.js ESLint配置
  "postcss": "^8.4.33",            // CSS处理
  "prisma": "^5.8.1",              // 数据库ORM (计划)
  "tailwindcss": "^3.4.1",          // CSS框架
  "typescript": "^5.3.3"            // TypeScript编译器
}
```

## 环境配置

### 必需环境变量

```bash
# AI API密钥
OPENAI_API_KEY=your_openai_api_key_here
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# 可选配置
OPENAI_BASE_URL=custom_openai_endpoint  # 自定义OpenAI端点
```

### 配置文件

#### `.env.example`
- **用途**: 环境变量模板
- **位置**: 项目根目录
- **内容**: 所有必需的配置项

#### `.gitignore`
- **用途**: Git忽略规则
- **关键条目**:
  - `.env.local`
  - `node_modules`
  - `.next`
  - 构建输出

## 开发工具链

### 代码编辑器配置

#### VS Code推荐扩展
- TypeScript Importer
- ES7+ React/Redux/React-Native snippets
- Prettier - Code formatter
- Tailwind CSS IntelliSense
- ESLint

#### 调试配置
- **浏览器**: Chrome DevTools
- **Node.js**: VS Code调试器
- **React**: React Developer Tools

### 版本控制

#### Git配置
- **分支策略**: Git Flow
- **提交规范**: Conventional Commits
- **钩子**: Husky (计划)

#### CI/CD
- **平台**: Vercel/Netlify
- **触发**: Push到主分支
- **环境**: 自动部署

## 性能优化配置

### Next.js优化

#### 编译优化
- **Turbopack**: 开发模式加速
- **SWC minification**: 生产构建
- **自动代码分割**: 路由级别
- **图片优化**: next/image组件

#### 缓存策略
- **静态资源**: 长期缓存
- **API响应**: 短期缓存
- **构建产物**: 增量构建

### React优化

#### 渲染优化
- **React.memo**: 组件记忆化
- **useMemo**: 计算结果缓存
- **useCallback**: 函数引用稳定
- **代码分割**: 动态导入

#### 状态管理
- **本地状态**: React Hooks
- **服务端状态**: API调用
- **全局状态**: Context API (有限使用)

## 测试配置

### 当前状态
- **单元测试**: 未实现
- **集成测试**: 未实现
- **E2E测试**: 未实现

### 计划实现

#### 测试框架
- **Jest**: 单元测试
- **React Testing Library**: 组件测试
- **Playwright**: E2E测试
- **MSW**: API模拟

#### 测试策略
- **覆盖率目标**: >80%
- **CI集成**: 自动运行
- **测试驱动**: 新功能开发

## 部署配置

### 开发环境
- **命令**: `npm run dev`
- **端口**: 3000
- **热重载**: 自动
- **错误报告**: 控制台

### 生产环境

#### 构建流程
```bash
npm run build    # 构建优化版本
npm run start    # 启动生产服务器
```

#### 部署平台
- **Vercel**: 推荐平台
- **Netlify**: 备选方案
- **自托管**: Docker支持

#### 环境变量
- **生产**: `.env.production`
- **预览**: `.env.preview`
- **开发**: `.env.local`

## 监控和调试

### 日志配置

#### Pino配置
- **级别**: info, warn, error
- **格式**: JSON (生产), 彩色 (开发)
- **输出**: 文件 + 控制台
- **轮转**: 按大小和时间

#### 错误追踪
- **客户端**: 错误边界
- **服务端**: try-catch包装
- **报告**: 结构化日志

### 性能监控

#### 关键指标
- **API响应时间**: <5秒
- **首屏加载**: <3秒
- **交互响应**: <100ms
- **内存使用**: <512MB

#### 监控工具
- **内置**: Next.js Analytics
- **外部**: Vercel Analytics
- **自定义**: 性能指标收集

## 安全配置

### 依赖安全
- **审计**: `npm audit`
- **更新**: 定期安全补丁
- **扫描**: Snyk (计划)

### 运行时安全
- **CORS**: 配置允许的源
- **CSP**: 内容安全策略
- **Rate Limiting**: API限流
- **输入验证**: Zod Schema

### 数据保护
- **环境变量**: 敏感信息保护
- **HTTPS**: 强制SSL/TLS
- **Headers**: 安全头设置
- **日志脱敏**: 避免敏感信息泄露

## 未来技术规划

### 短期计划 (3个月)
- **数据库**: PostgreSQL + Prisma
- **缓存**: Redis集成
- **认证**: NextAuth.js
- **测试**: Jest + RTL

### 中期计划 (6个月)
- **监控**: Sentry集成
- **分析**: 自定义指标
- **CI/CD**: GitHub Actions
- **容器化**: Docker支持

### 长期计划 (1年)
- **微服务**: 服务拆分
- **GraphQL**: API层优化
- **CDN**: 全球内容分发
- **边缘计算**: Cloudflare Workers