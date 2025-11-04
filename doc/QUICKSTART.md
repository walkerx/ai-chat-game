# 快速开始指南

## 🚀 5分钟快速启动

### 步骤1: 进入项目目录
```bash
cd ai-chat-game
```

### 步骤2: 配置API密钥
```bash
# 复制环境变量模板
cp .env.example .env.local

# 编辑.env.local，填入你的API密钥
# 至少需要: OPENAI_API_KEY
```

### 步骤3: 启动项目
```bash
# 方式1: 使用脚本 (推荐)
./start.sh

# 方式2: 手动启动
npm install
npm run dev
```

### 步骤4: 打开浏览器
访问: http://localhost:3000

### 步骤5: 开始游戏
1. 选择一个游戏模板
2. 输入角色名称
3. 开始游戏！

## ⚠️ 重要提示

- 首次使用需要配置 `OPENAI_API_KEY`
- 获取API密钥: https://platform.openai.com/api-keys
- 如需快速测试，可以不配置密钥查看界面

## 🔧 故障排除

### 启动失败
```bash
# 检查Node.js版本
node --version  # 需要 >= 18

# 重新安装依赖
rm -rf node_modules
npm install
```

### 404错误
已修复路由问题，现在应该能正常跳转。

### API错误
确认 `.env.local` 文件中配置了正确的API密钥。

## 📚 更多帮助

- [TESTING_GUIDE.md](./TESTING_GUIDE.md) - 详细测试指南
- [README.md](./README.md) - 完整项目文档
- [DEVELOPMENT.md](./DEVELOPMENT.md) - 开发指南

## 🎉 成功标志

看到以下内容说明启动成功：
- 首页显示"AI文字游戏引擎"
- 显示3个游戏模板
- 可以点击"开始游戏"进入游戏
- 无404错误
