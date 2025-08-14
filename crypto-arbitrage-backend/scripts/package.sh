#!/bin/bash

set -e

PROJECT_NAME="crypto-arbitrage-system"
VERSION=$(node -p "require('./package.json').version")
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
PACKAGE_NAME="${PROJECT_NAME}-v${VERSION}-${TIMESTAMP}"

echo "📦 正在打包项目..."
echo "📋 项目: $PROJECT_NAME"
echo "🏷️  版本: $VERSION"
echo "📅 时间: $TIMESTAMP"

# 运行测试
echo "🧪 运行测试..."
npm test

# 清理临时文件
echo "🧹 清理临时文件..."
rm -rf node_modules/.cache
rm -rf logs/*
rm -rf coverage/

# 创建打包目录
mkdir -p dist

# 创建 tar.gz 包
echo "📦 创建 tar.gz 包..."
tar -czf "dist/${PACKAGE_NAME}.tar.gz" \
  --exclude=node_modules \
  --exclude=dist \
  --exclude=.git \
  --exclude=coverage \
  --exclude=logs \
  --exclude=.env \
  .

# 创建 zip 包
echo "📦 创建 zip 包..."
zip -r "dist/${PACKAGE_NAME}.zip" . \
  -x "node_modules/*" "dist/*" ".git/*" "coverage/*" "logs/*" ".env"

echo "✅ 打包完成！"
echo "📁 输出目录: dist/"
echo "📦 tar.gz: dist/${PACKAGE_NAME}.tar.gz"
echo "📦 zip: dist/${PACKAGE_NAME}.zip"

# 显示包大小
ls -lh dist/
