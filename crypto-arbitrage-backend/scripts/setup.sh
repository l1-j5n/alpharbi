#!/bin/bash

set -e

echo "🚀 设置加密货币套利系统..."

# 检查 Node.js 版本
NODE_VERSION=$(node -v | cut -d'v' -f2)
REQUIRED_VERSION="18.0.0"

if [ "$(printf '%s\n' "$REQUIRED_VERSION" "$NODE_VERSION" | sort -V | head -n1)" != "$REQUIRED_VERSION" ]; then
    echo "❌ 需要 Node.js >= 18.0.0，当前版本: $NODE_VERSION"
    exit 1
fi

# 安装依赖
echo "📦 安装依赖..."
npm install

# 创建必要目录
echo "📁 创建目录..."
mkdir -p logs
mkdir -p database/backup

# 设置权限
chmod +x scripts/*.sh

echo "✅ 设置完成！"
echo ""
echo "🎯 下一步："
echo "1. 编辑 .env 文件配置 API 密钥"
echo "2. 运行 'npm run dev' 启动开发服务器"
echo "3. 访问 http://localhost:3000"
