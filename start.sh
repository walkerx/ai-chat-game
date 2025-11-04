#!/bin/bash

# AI文字游戏引擎 - 快速启动脚本

echo "=================================="
echo "AI文字游戏引擎 - 快速启动"
echo "=================================="
echo ""

# 检查Node.js版本
if ! command -v node &> /dev/null; then
    echo "❌ 未检测到Node.js，请先安装Node.js 18+"
    echo "下载地址: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node --version | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js版本过低 ($NODE_VERSION)，需要18+"
    exit 1
fi

echo "✓ Node.js版本: $(node --version)"

# 检查npm
if ! command -v npm &> /dev/null; then
    echo "❌ 未检测到npm"
    exit 1
fi

echo "✓ npm版本: $(npm --version)"
echo ""

# 检查.env.local
if [ ! -f ".env.local" ]; then
    echo "⚠️  未检测到.env.local文件"
    echo "正在从.env.example复制..."
    cp .env.example .env.local
    echo ""
    echo "⚠️  请编辑.env.local文件，填入你的API密钥:"
    echo "   - OPENAI_API_KEY"
    echo "   - ANTHROPIC_API_KEY (可选)"
    echo ""
    echo "获取API密钥:"
    echo "   OpenAI: https://platform.openai.com/api-keys"
    echo "   Anthropic: https://console.anthropic.com/"
    echo ""
    read -p "配置完成后按Enter继续..."
fi

# 检查依赖
if [ ! -d "node_modules" ]; then
    echo "📦 正在安装依赖..."
    npm install
    if [ $? -ne 0 ]; then
        echo "❌ 依赖安装失败"
        exit 1
    fi
    echo "✓ 依赖安装完成"
    echo ""
fi

# 类型检查
echo "🔍 运行类型检查..."
npm run typecheck
if [ $? -ne 0 ]; then
    echo "⚠️  类型检查发现问题，但继续启动..."
fi
echo ""

# 启动开发服务器
echo "🚀 启动开发服务器..."
echo ""
echo "访问地址: http://localhost:3000"
echo ""
echo "按 Ctrl+C 停止服务器"
echo ""

npm run dev
