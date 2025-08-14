// Jest 测试设置文件
const path = require('path');

// 设置测试环境变量
process.env.NODE_ENV = 'test';
process.env.PORT = '3001';

// 全局测试配置
jest.setTimeout(30000);

// 测试清理
afterAll(async () => {
  // 清理测试数据
});
