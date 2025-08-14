# 🚀 专业加密货币套利系统 - 后端 v3.0

高性能的加密货币多策略套利交易系统后端，支持跨交易所套利、三角套利、期货对冲套利和跳空对冲套利策略。

## ✨ 核心特性

### 📈 多种套利策略
- **跨交易所套利** - 自动发现不同交易所间的价格差异
- **三角套利** - 在单一交易所内利用三种货币的汇率差异
- **期货对冲套利** - 利用现货与期货价格基差获利
- **跳空对冲套利** - 捕捉突发价格跳空后的回归机会

### 🔄 实时市场监控
- 毫秒级价格数据更新
- 智能套利机会识别
- 多交易所连接管理
- WebSocket实时数据推送

### 🛡️ 全面风险管理
- 动态保证金计算
- 多层止损机制
- 头寸规模控制
- 实时风险监控

### 🏗️ 企业级架构
- 模块化设计
- 高可用性
- 水平扩展支持
- 完整日志系统

## 🚀 快速开始

### 环境要求
- Node.js 18+
- Redis 6.0+
- MySQL 8.0+ (可选)

### 安装部署

```bash
# 1. 安装依赖
npm install

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env 文件，配置交易所API密钥

# 3. 启动开发服务器
npm run dev

# 4. 生产环境启动
npm start
```

### 基础配置

编辑 `.env` 文件：

```env
# 交易所API配置
BINANCE_API_KEY=your_api_key
BINANCE_API_SECRET=your_api_secret
BINANCE_TESTNET=true

HUOBI_API_KEY=your_api_key
HUOBI_API_SECRET=your_api_secret
HUOBI_TESTNET=true

MEXC_API_KEY=your_api_key
MEXC_API_SECRET=your_api_secret
MEXC_TESTNET=true
```

## 📊 API接口

### 系统状态
```
GET /health              - 健康检查
GET /api/system/info     - 系统信息
```

### 市场数据
```
GET /api/market/prices                    - 最新价格
GET /api/market/opportunities             - 套利机会
GET /api/market/orderbook/:exchange/:symbol - 订单簿
```

### 策略管理
```
GET /api/strategies                    - 策略状态
POST /api/strategies/:name/start       - 启动策略
POST /api/strategies/:name/stop        - 停止策略
GET /api/strategies/performance        - 策略性能
```

### 交易所管理
```
GET /api/exchanges                     - 交易所状态
GET /api/exchanges/:name/balance       - 账户余额
```

## 🔌 WebSocket连接

```javascript
const ws = new WebSocket('ws://localhost:3000/ws');

// 订阅市场数据
ws.send(JSON.stringify({
  type: 'subscribe',
  channel: 'market_data'
}));

// 消息格式
{
  type: 'market_update',
  data: {
    timestamp: 1640995200000,
    prices: {
      'BTC/USDT': {
        'binance': { bid: 47000, ask: 47001, last: 47000.5 },
        'huobi': { bid: 46995, ask: 47005, last: 47000 }
      }
    }
  }
}
```

## 🎯 策略配置

### 跨交易所套利

```javascript
crossExchange: {
  enabled: true,
  scanInterval: 1000,    // 扫描间隔(ms)
  minSpread: 0.5,        // 最小价差(%)
  maxSpread: 10,         // 最大价差(%)
  maxOrderSize: 1000,    // 最大订单金额($)
  marginRatio: 50,       // 保证金使用比例(%)
  slippage: 0.1          // 滑点容忍度(%)
}
```

### 三角套利

```javascript
triangular: {
  enabled: true,
  scanInterval: 2000,    // 扫描间隔(ms)
  minProfit: 0.2,        // 最小利润率(%)
  maxOrderSize: 1000,    // 最大订单金额($)
  marginRatio: 30        // 保证金使用比例(%)
}
```

### 期货对冲套利

```javascript
futuresHedge: {
  enabled: true,
  scanInterval: 5000,    // 扫描间隔(ms)
  minBasis: 0.3,         // 最小基差(%)
  maxBasis: 5,           // 最大基差(%)
  leverage: 3,           // 杠杆倍数
  hedgeRatio: 0.8        // 对冲比例
}
```

### 跳空对冲套利

```javascript
gapArbitrage: {
  enabled: true,
  scanInterval: 500,     // 扫描间隔(ms)
  gapThreshold: 2,       // 跳空阈值(%)
  timeWindow: 30,        // 时间窗口(秒)
  maxHoldTime: 300,      // 最大持仓时间(分钟)
  stopLoss: 1,           // 止损比例(%)
  takeProfit: 0.8        // 止盈比例(%)
}
```

## 🧪 测试和验证

```bash
# 运行策略测试
npm run strategy:test

# 市场扫描测试
npm run market:scan

# 单元测试
npm test

# 代码检查
npm run lint
```

## 📈 性能监控

系统提供完整的性能监控：

```bash
# 实时日志
tail -f logs/app-$(date +%Y-%m-%d).log

# 交易日志
tail -f logs/trades-$(date +%Y-%m-%d).log

# 策略日志
tail -f logs/strategy-$(date +%Y-%m-%d).log
```

## 🔒 安全注意事项

1. **API密钥安全**
   - 使用测试网进行开发
   - 限制API权限范围
   - 定期轮换密钥

2. **风险控制**
   - 设置合理的资金限额
   - 启用多层止损保护
   - 监控保证金使用率

3. **网络安全**
   - 使用HTTPS/WSS连接
   - 配置防火墙规则
   - 启用访问日志

## 📝 开发指南

### 添加新交易所

1. 创建适配器文件 `src/exchanges/new-exchange/adapter.js`
2. 实现标准接口方法
3. 在管理器中注册交易所
4. 添加配置选项

### 开发新策略

1. 创建策略目录 `src/strategies/new-strategy/`
2. 实现策略类
3. 注册到策略管理器
4. 添加配置参数

## 🤝 贡献指南

欢迎提交Issue和Pull Request！

1. Fork 项目
2. 创建功能分支
3. 提交更改
4. 发起Pull Request

## ⚠️ 免责声明

本系统仅供教育和研究目的。加密货币交易涉及重大财务风险，请：

- 充分了解相关风险
- 仅使用可承受损失的资金
- 遵守当地法律法规
- 在生产环境使用前进行充分测试

## 📄 许可证

MIT License

---

**版本**: 3.0.0  
**更新时间**: 2024-12-19  
**技术支持**: 请通过Issue反馈问题
