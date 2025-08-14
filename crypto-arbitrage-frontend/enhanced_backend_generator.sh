#!/bin/bash

# ========================================
# 专业加密货币套利系统 - 后端生成器 v3.0
# ========================================

set -e

PROJECT_NAME="crypto-arbitrage-backend"
VERSION="3.0.0"

echo "🚀 正在创建专业加密货币套利系统后端..."
echo "📦 项目名称: $PROJECT_NAME"
echo "🏷️  版本: $VERSION"
echo ""

# 创建项目目录
create_project_structure() {
    echo "📁 创建项目结构..."
    
    mkdir -p $PROJECT_NAME
    cd $PROJECT_NAME
    
    # 创建详细目录结构
    mkdir -p src/{config,database,exchanges,strategies,websocket,api,utils,types}
    mkdir -p src/strategies/{cross-exchange,triangular,futures-hedge,gap-arbitrage}
    mkdir -p src/exchanges/{binance,huobi,mexc}
    mkdir -p src/api/{routes,middleware,controllers}
    mkdir -p tests/{unit,integration}
    mkdir -p logs monitoring scripts
    
    echo "✅ 项目结构创建完成"
}

# 创建增强的package.json
create_enhanced_package_json() {
    echo "📦 创建 package.json..."
    
    cat > package.json << 'EOF'
{
  "name": "crypto-arbitrage-backend",
  "version": "3.0.0",
  "description": "Professional Cryptocurrency Arbitrage System Backend",
  "main": "src/server.js",
  "scripts": {
    "start": "node src/server.js",
    "dev": "nodemon src/server.js",
    "test": "jest",
    "test:watch": "jest --watch",
    "lint": "eslint src/**/*.js",
    "strategy:test": "node scripts/test-strategy.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "ws": "^8.14.2",
    "cors": "^2.8.5",
    "helmet": "^7.1.0",
    "ccxt": "^4.1.52",
    "big.js": "^6.2.1",
    "lodash": "^4.17.21",
    "moment": "^2.29.4",
    "winston": "^3.11.0",
    "node-cron": "^3.0.3",
    "ioredis": "^5.3.2",
    "mysql2": "^3.6.5",
    "joi": "^17.11.0",
    "uuid": "^9.0.1",
    "dotenv": "^16.3.1"
  },
  "devDependencies": {
    "nodemon": "^3.0.2",
    "jest": "^29.7.0",
    "eslint": "^8.55.0"
  }
}
EOF
    
    echo "✅ package.json 创建完成"
}

# 创建交易所适配器
create_exchange_adapters() {
    echo "💱 创建交易所适配器..."
    
    # 币安适配器
    cat > src/exchanges/binance/adapter.js << 'EOF'
const ccxt = require('ccxt');
const Big = require('big.js');
const { logger } = require('../../utils/logger');

class BinanceAdapter {
  constructor(config) {
    this.exchange = new ccxt.binance({
      apiKey: config.apiKey,
      secret: config.secret,
      sandbox: config.testnet || false,
      enableRateLimit: true,
      rateLimit: 100
    });
    
    this.name = 'binance';
    this.connected = false;
  }

  async connect() {
    try {
      await this.exchange.loadMarkets();
      this.connected = true;
      logger.info('Binance connected successfully');
    } catch (error) {
      logger.error('Binance connection failed:', error);
      throw error;
    }
  }

  async getBalance() {
    try {
      const balance = await this.exchange.fetchBalance();
      return this.formatBalance(balance);
    } catch (error) {
      logger.error('Failed to fetch Binance balance:', error);
      throw error;
    }
  }

  async getOrderBook(symbol, limit = 100) {
    try {
      const orderbook = await this.exchange.fetchOrderBook(symbol, limit);
      return this.formatOrderBook(orderbook);
    } catch (error) {
      logger.error(`Failed to fetch Binance orderbook for ${symbol}:`, error);
      throw error;
    }
  }

  async getTicker(symbol) {
    try {
      const ticker = await this.exchange.fetchTicker(symbol);
      return this.formatTicker(ticker);
    } catch (error) {
      logger.error(`Failed to fetch Binance ticker for ${symbol}:`, error);
      throw error;
    }
  }

  async createOrder(symbol, type, side, amount, price = null, params = {}) {
    try {
      const order = await this.exchange.createOrder(symbol, type, side, amount, price, params);
      logger.info(`Binance order created: ${order.id}`);
      return this.formatOrder(order);
    } catch (error) {
      logger.error('Failed to create Binance order:', error);
      throw error;
    }
  }

  async cancelOrder(orderId, symbol) {
    try {
      const result = await this.exchange.cancelOrder(orderId, symbol);
      logger.info(`Binance order cancelled: ${orderId}`);
      return result;
    } catch (error) {
      logger.error(`Failed to cancel Binance order ${orderId}:`, error);
      throw error;
    }
  }

  formatBalance(balance) {
    const formatted = {};
    for (const [currency, data] of Object.entries(balance.total)) {
      if (data && data > 0) {
        formatted[currency] = {
          free: balance.free[currency] || 0,
          used: balance.used[currency] || 0,
          total: data
        };
      }
    }
    return formatted;
  }

  formatOrderBook(orderbook) {
    return {
      symbol: orderbook.symbol,
      bids: orderbook.bids.map(([price, amount]) => ({
        price: Big(price).toFixed(),
        amount: Big(amount).toFixed()
      })),
      asks: orderbook.asks.map(([price, amount]) => ({
        price: Big(price).toFixed(),
        amount: Big(amount).toFixed()
      })),
      timestamp: orderbook.timestamp
    };
  }

  formatTicker(ticker) {
    return {
      symbol: ticker.symbol,
      bid: Big(ticker.bid || 0).toFixed(),
      ask: Big(ticker.ask || 0).toFixed(),
      last: Big(ticker.last || 0).toFixed(),
      volume: Big(ticker.baseVolume || 0).toFixed(),
      change: ticker.change || 0,
      percentage: ticker.percentage || 0,
      timestamp: ticker.timestamp
    };
  }

  formatOrder(order) {
    return {
      id: order.id,
      symbol: order.symbol,
      type: order.type,
      side: order.side,
      amount: Big(order.amount).toFixed(),
      price: order.price ? Big(order.price).toFixed() : null,
      filled: Big(order.filled || 0).toFixed(),
      remaining: Big(order.remaining || 0).toFixed(),
      status: order.status,
      timestamp: order.timestamp
    };
  }
}

module.exports = BinanceAdapter;
EOF

    # 火币适配器
    cat > src/exchanges/huobi/adapter.js << 'EOF'
const ccxt = require('ccxt');
const Big = require('big.js');
const { logger } = require('../../utils/logger');

class HuobiAdapter {
  constructor(config) {
    this.exchange = new ccxt.huobi({
      apiKey: config.apiKey,
      secret: config.secret,
      sandbox: config.testnet || false,
      enableRateLimit: true,
      rateLimit: 200
    });
    
    this.name = 'huobi';
    this.connected = false;
  }

  async connect() {
    try {
      await this.exchange.loadMarkets();
      this.connected = true;
      logger.info('Huobi connected successfully');
    } catch (error) {
      logger.error('Huobi connection failed:', error);
      throw error;
    }
  }

  // 实现与Binance相同的接口
  async getBalance() {
    try {
      const balance = await this.exchange.fetchBalance();
      return this.formatBalance(balance);
    } catch (error) {
      logger.error('Failed to fetch Huobi balance:', error);
      throw error;
    }
  }

  async getOrderBook(symbol, limit = 100) {
    try {
      const orderbook = await this.exchange.fetchOrderBook(symbol, limit);
      return this.formatOrderBook(orderbook);
    } catch (error) {
      logger.error(`Failed to fetch Huobi orderbook for ${symbol}:`, error);
      throw error;
    }
  }

  async getTicker(symbol) {
    try {
      const ticker = await this.exchange.fetchTicker(symbol);
      return this.formatTicker(ticker);
    } catch (error) {
      logger.error(`Failed to fetch Huobi ticker for ${symbol}:`, error);
      throw error;
    }
  }

  async createOrder(symbol, type, side, amount, price = null, params = {}) {
    try {
      const order = await this.exchange.createOrder(symbol, type, side, amount, price, params);
      logger.info(`Huobi order created: ${order.id}`);
      return this.formatOrder(order);
    } catch (error) {
      logger.error('Failed to create Huobi order:', error);
      throw error;
    }
  }

  async cancelOrder(orderId, symbol) {
    try {
      const result = await this.exchange.cancelOrder(orderId, symbol);
      logger.info(`Huobi order cancelled: ${orderId}`);
      return result;
    } catch (error) {
      logger.error(`Failed to cancel Huobi order ${orderId}:`, error);
      throw error;
    }
  }

  formatBalance(balance) {
    const formatted = {};
    for (const [currency, data] of Object.entries(balance.total)) {
      if (data && data > 0) {
        formatted[currency] = {
          free: balance.free[currency] || 0,
          used: balance.used[currency] || 0,
          total: data
        };
      }
    }
    return formatted;
  }

  formatOrderBook(orderbook) {
    return {
      symbol: orderbook.symbol,
      bids: orderbook.bids.map(([price, amount]) => ({
        price: Big(price).toFixed(),
        amount: Big(amount).toFixed()
      })),
      asks: orderbook.asks.map(([price, amount]) => ({
        price: Big(price).toFixed(),
        amount: Big(amount).toFixed()
      })),
      timestamp: orderbook.timestamp
    };
  }

  formatTicker(ticker) {
    return {
      symbol: ticker.symbol,
      bid: Big(ticker.bid || 0).toFixed(),
      ask: Big(ticker.ask || 0).toFixed(),
      last: Big(ticker.last || 0).toFixed(),
      volume: Big(ticker.baseVolume || 0).toFixed(),
      change: ticker.change || 0,
      percentage: ticker.percentage || 0,
      timestamp: ticker.timestamp
    };
  }

  formatOrder(order) {
    return {
      id: order.id,
      symbol: order.symbol,
      type: order.type,
      side: order.side,
      amount: Big(order.amount).toFixed(),
      price: order.price ? Big(order.price).toFixed() : null,
      filled: Big(order.filled || 0).toFixed(),
      remaining: Big(order.remaining || 0).toFixed(),
      status: order.status,
      timestamp: order.timestamp
    };
  }
}

module.exports = HuobiAdapter;
EOF

    echo "✅ 交易所适配器创建完成"
}

# 创建套利策略引擎
create_strategy_engines() {
    echo "🎯 创建套利策略引擎..."
    
    # 跨交易所套利策略
    cat > src/strategies/cross-exchange/strategy.js << 'EOF'
const Big = require('big.js');
const { logger } = require('../../utils/logger');

class CrossExchangeArbitrage {
  constructor(config, exchanges) {
    this.config = config;
    this.exchanges = exchanges;
    this.running = false;
    this.positions = new Map();
  }

  async start() {
    logger.info('Starting cross-exchange arbitrage strategy');
    this.running = true;
    
    // 启动价格监控
    this.startPriceMonitoring();
  }

  async stop() {
    logger.info('Stopping cross-exchange arbitrage strategy');
    this.running = false;
  }

  async startPriceMonitoring() {
    while (this.running) {
      try {
        await this.scanOpportunities();
        await new Promise(resolve => setTimeout(resolve, this.config.scanInterval || 1000));
      } catch (error) {
        logger.error('Error in price monitoring:', error);
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
  }

  async scanOpportunities() {
    const symbol = this.config.symbol;
    const exchanges = this.config.exchanges;
    
    // 获取所有交易所的价格
    const prices = await Promise.all(
      exchanges.map(async (exchangeName) => {
        const exchange = this.exchanges.get(exchangeName);
        if (!exchange || !exchange.connected) return null;
        
        try {
          const ticker = await exchange.getTicker(symbol);
          return {
            exchange: exchangeName,
            bid: Big(ticker.bid),
            ask: Big(ticker.ask),
            timestamp: ticker.timestamp
          };
        } catch (error) {
          logger.error(`Failed to get ticker from ${exchangeName}:`, error);
          return null;
        }
      })
    );

    const validPrices = prices.filter(p => p !== null);
    if (validPrices.length < 2) return;

    // 寻找套利机会
    await this.findArbitrageOpportunities(validPrices);
  }

  async findArbitrageOpportunities(prices) {
    for (let i = 0; i < prices.length; i++) {
      for (let j = i + 1; j < prices.length; j++) {
        const buyExchange = prices[i];
        const sellExchange = prices[j];
        
        // 计算价差 (买低卖高)
        if (buyExchange.ask.lt(sellExchange.bid)) {
          const spread = sellExchange.bid.minus(buyExchange.ask);
          const spreadPercent = spread.div(buyExchange.ask).times(100);
          
          if (spreadPercent.gte(this.config.minSpread)) {
            await this.executeArbitrage(buyExchange, sellExchange, spread, spreadPercent);
          }
        }
        
        // 反向检查
        if (sellExchange.ask.lt(buyExchange.bid)) {
          const spread = buyExchange.bid.minus(sellExchange.ask);
          const spreadPercent = spread.div(sellExchange.ask).times(100);
          
          if (spreadPercent.gte(this.config.minSpread)) {
            await this.executeArbitrage(sellExchange, buyExchange, spread, spreadPercent);
          }
        }
      }
    }
  }

  async executeArbitrage(buyExchange, sellExchange, spread, spreadPercent) {
    const symbol = this.config.symbol;
    const maxOrderSize = this.config.maxOrderSize;
    
    logger.info(`Arbitrage opportunity found: ${spreadPercent.toFixed(2)}% spread`);
    logger.info(`Buy: ${buyExchange.exchange} @ ${buyExchange.ask}`);
    logger.info(`Sell: ${sellExchange.exchange} @ ${sellExchange.bid}`);
    
    try {
      // 计算订单大小
      const orderSize = Big(maxOrderSize);
      
      // 同时下单
      const [buyOrder, sellOrder] = await Promise.all([
        this.exchanges.get(buyExchange.exchange).createOrder(
          symbol, 'market', 'buy', orderSize.toFixed()
        ),
        this.exchanges.get(sellExchange.exchange).createOrder(
          symbol, 'market', 'sell', orderSize.toFixed()
        )
      ]);
      
      logger.info(`Arbitrage executed successfully`);
      logger.info(`Buy order: ${buyOrder.id} on ${buyExchange.exchange}`);
      logger.info(`Sell order: ${sellOrder.id} on ${sellExchange.exchange}`);
      
      // 记录交易
      this.recordTrade({
        buyExchange: buyExchange.exchange,
        sellExchange: sellExchange.exchange,
        buyOrder,
        sellOrder,
        spread: spread.toFixed(),
        spreadPercent: spreadPercent.toFixed()
      });
      
    } catch (error) {
      logger.error('Failed to execute arbitrage:', error);
    }
  }

  recordTrade(trade) {
    // TODO: 保存交易记录到数据库
    logger.info('Trade recorded:', trade);
  }
}

module.exports = CrossExchangeArbitrage;
EOF

    # 三角套利策略
    cat > src/strategies/triangular/strategy.js << 'EOF'
const Big = require('big.js');
const { logger } = require('../../utils/logger');

class TriangularArbitrage {
  constructor(config, exchange) {
    this.config = config;
    this.exchange = exchange;
    this.running = false;
    
    // 构建三角路径
    this.paths = this.buildTriangularPaths();
  }

  buildTriangularPaths() {
    const { baseAsset, quoteAsset, intermediateAsset } = this.config;
    
    return [
      {
        // 路径1: USDT -> BTC -> ETH -> USDT
        step1: { symbol: `${baseAsset}/${quoteAsset}`, side: 'buy' },    // 买BTC
        step2: { symbol: `${intermediateAsset}/${baseAsset}`, side: 'buy' }, // 买ETH
        step3: { symbol: `${intermediateAsset}/${quoteAsset}`, side: 'sell' }  // 卖ETH
      },
      {
        // 路径2: USDT -> ETH -> BTC -> USDT
        step1: { symbol: `${intermediateAsset}/${quoteAsset}`, side: 'buy' },  // 买ETH
        step2: { symbol: `${intermediateAsset}/${baseAsset}`, side: 'sell' },  // 卖ETH买BTC
        step3: { symbol: `${baseAsset}/${quoteAsset}`, side: 'sell' }     // 卖BTC
      }
    ];
  }

  async start() {
    logger.info('Starting triangular arbitrage strategy');
    this.running = true;
    this.startScanning();
  }

  async stop() {
    logger.info('Stopping triangular arbitrage strategy');
    this.running = false;
  }

  async startScanning() {
    while (this.running) {
      try {
        for (const path of this.paths) {
          await this.scanPath(path);
        }
        await new Promise(resolve => setTimeout(resolve, this.config.scanInterval || 2000));
      } catch (error) {
        logger.error('Error in triangular arbitrage scanning:', error);
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
  }

  async scanPath(path) {
    try {
      // 获取三个步骤的价格
      const [ticker1, ticker2, ticker3] = await Promise.all([
        this.exchange.getTicker(path.step1.symbol),
        this.exchange.getTicker(path.step2.symbol),
        this.exchange.getTicker(path.step3.symbol)
      ]);
      
      // 计算三角套利收益
      const profit = this.calculateTriangularProfit(path, ticker1, ticker2, ticker3);
      
      if (profit.profitPercent.gte(this.config.minProfit)) {
        await this.executeTriangularArbitrage(path, ticker1, ticker2, ticker3, profit);
      }
      
    } catch (error) {
      logger.error('Error scanning triangular path:', error);
    }
  }

  calculateTriangularProfit(path, ticker1, ticker2, ticker3) {
    const startAmount = Big(this.config.maxOrderSize);
    let amount = startAmount;
    
    // 步骤1
    const price1 = path.step1.side === 'buy' ? Big(ticker1.ask) : Big(ticker1.bid);
    amount = path.step1.side === 'buy' ? amount.div(price1) : amount.times(price1);
    
    // 步骤2
    const price2 = path.step2.side === 'buy' ? Big(ticker2.ask) : Big(ticker2.bid);
    amount = path.step2.side === 'buy' ? amount.div(price2) : amount.times(price2);
    
    // 步骤3
    const price3 = path.step3.side === 'buy' ? Big(ticker3.ask) : Big(ticker3.bid);
    amount = path.step3.side === 'buy' ? amount.div(price3) : amount.times(price3);
    
    const profit = amount.minus(startAmount);
    const profitPercent = profit.div(startAmount).times(100);
    
    return {
      startAmount,
      endAmount: amount,
      profit,
      profitPercent,
      prices: [price1, price2, price3]
    };
  }

  async executeTriangularArbitrage(path, ticker1, ticker2, ticker3, profit) {
    logger.info(`Triangular arbitrage opportunity: ${profit.profitPercent.toFixed(4)}% profit`);
    
    try {
      const orderSize = Big(this.config.maxOrderSize);
      
      // 依次执行三个步骤
      const order1 = await this.exchange.createOrder(
        path.step1.symbol, 'market', path.step1.side, 
        path.step1.side === 'buy' ? orderSize.div(profit.prices[0]).toFixed() : orderSize.toFixed()
      );
      
      // 等待第一个订单完成
      await this.waitForOrderFill(order1.id, path.step1.symbol);
      
      const order2 = await this.exchange.createOrder(
        path.step2.symbol, 'market', path.step2.side,
        // 根据第一个订单的实际成交量计算
        this.calculateStep2Amount(order1).toFixed()
      );
      
      await this.waitForOrderFill(order2.id, path.step2.symbol);
      
      const order3 = await this.exchange.createOrder(
        path.step3.symbol, 'market', path.step3.side,
        this.calculateStep3Amount(order2).toFixed()
      );
      
      logger.info('Triangular arbitrage executed successfully');
      
      // 记录交易
      this.recordTriangularTrade({
        path,
        orders: [order1, order2, order3],
        profit: profit.profit.toFixed(),
        profitPercent: profit.profitPercent.toFixed()
      });
      
    } catch (error) {
      logger.error('Failed to execute triangular arbitrage:', error);
    }
  }

  async waitForOrderFill(orderId, symbol) {
    // 简化版本，实际应该检查订单状态
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  calculateStep2Amount(order1) {
    // 根据第一个订单的实际成交计算第二步数量
    return Big(order1.filled || order1.amount);
  }

  calculateStep3Amount(order2) {
    // 根据第二个订单的实际成交计算第三步数量
    return Big(order2.filled || order2.amount);
  }

  recordTriangularTrade(trade) {
    logger.info('Triangular trade recorded:', trade);
  }
}

module.exports = TriangularArbitrage;
EOF

    echo "✅ 套利策略引擎创建完成"
}

# 创建主服务器文件
create_main_server() {
    echo "🖥️  创建主服务器文件..."
    
    cat > src/server.js << 'EOF'
const express = require('express');
const WebSocket = require('ws');
const cors = require('cors');
const helmet = require('helmet');
const { logger } = require('./utils/logger');
const ExchangeManager = require('./exchanges/manager');
const StrategyManager = require('./strategies/manager');
const config = require('./config');

class ArbitrageServer {
  constructor() {
    this.app = express();
    this.server = null;
    this.wss = null;
    this.exchangeManager = new ExchangeManager();
    this.strategyManager = new StrategyManager();
  }

  async initialize() {
    // 设置中间件
    this.app.use(helmet());
    this.app.use(cors());
    this.app.use(express.json());
    
    // 设置路由
    this.setupRoutes();
    
    // 初始化交易所连接
    await this.exchangeManager.initialize();
    
    // 初始化策略管理器
    await this.strategyManager.initialize(this.exchangeManager);
    
    logger.info('Server initialized successfully');
  }

  setupRoutes() {
    // 健康检查
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        version: require('../package.json').version,
        exchanges: this.exchangeManager.getStatus(),
        strategies: this.strategyManager.getStatus()
      });
    });

    // API路由
    this.app.use('/api', require('./api/routes'));

    // WebSocket路由信息
    this.app.get('/ws-info', (req, res) => {
      res.json({
        websocket: 'ws://localhost:3000/ws',
        protocols: ['market-data', 'trading', 'alerts']
      });
    });
  }

  async start() {
    const PORT = process.env.PORT || 3000;
    
    this.server = this.app.listen(PORT, () => {
      logger.info(`🚀 Server started on port ${PORT}`);
      logger.info(`📊 Health check: http://localhost:${PORT}/health`);
      logger.info(`🔗 API endpoint: http://localhost:${PORT}/api`);
    });

    // 设置WebSocket服务器
    this.setupWebSocket();
  }

  setupWebSocket() {
    this.wss = new WebSocket.Server({ 
      server: this.server,
      path: '/ws'
    });

    this.wss.on('connection', (ws) => {
      logger.info('WebSocket client connected');
      
      ws.on('message', (message) => {
        try {
          const data = JSON.parse(message);
          this.handleWebSocketMessage(ws, data);
        } catch (error) {
          logger.error('Invalid WebSocket message:', error);
        }
      });

      ws.on('close', () => {
        logger.info('WebSocket client disconnected');
      });

      // 发送欢迎消息
      ws.send(JSON.stringify({
        type: 'welcome',
        data: {
          message: 'Connected to Crypto Arbitrage System',
          timestamp: Date.now()
        }
      }));
    });

    // 定期广播市场数据
    setInterval(() => {
      this.broadcastMarketData();
    }, 1000);

    logger.info('🔌 WebSocket server started on /ws');
  }

  handleWebSocketMessage(ws, data) {
    switch (data.type) {
      case 'subscribe':
        // 处理订阅请求
        this.handleSubscription(ws, data.channel, data.params);
        break;
      case 'unsubscribe':
        // 处理取消订阅
        this.handleUnsubscription(ws, data.channel);
        break;
      case 'ping':
        // 心跳响应
        ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
        break;
      default:
        logger.warn('Unknown WebSocket message type:', data.type);
    }
  }

  handleSubscription(ws, channel, params) {
    // 简化的订阅处理
    ws.subscriptions = ws.subscriptions || new Set();
    ws.subscriptions.add(channel);
    
    logger.info(`Client subscribed to ${channel}`);
    
    ws.send(JSON.stringify({
      type: 'subscribed',
      data: { channel, params }
    }));
  }

  handleUnsubscription(ws, channel) {
    if (ws.subscriptions) {
      ws.subscriptions.delete(channel);
      logger.info(`Client unsubscribed from ${channel}`);
    }
  }

  broadcastMarketData() {
    const marketData = {
      type: 'market_update',
      data: {
        timestamp: Date.now(),
        prices: this.exchangeManager.getLatestPrices(),
        opportunities: this.strategyManager.getOpportunities()
      }
    };

    this.broadcast(marketData);
  }

  broadcast(data) {
    const message = JSON.stringify(data);
    
    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  async shutdown() {
    logger.info('Shutting down server...');
    
    if (this.strategyManager) {
      await this.strategyManager.shutdown();
    }
    
    if (this.exchangeManager) {
      await this.exchangeManager.shutdown();
    }
    
    if (this.wss) {
      this.wss.close();
    }
    
    if (this.server) {
      this.server.close();
    }
    
    logger.info('Server shutdown complete');
  }
}

// 启动服务器
async function main() {
  const server = new ArbitrageServer();
  
  try {
    await server.initialize();
    await server.start();
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }

  // 优雅关闭
  process.on('SIGTERM', async () => {
    await server.shutdown();
    process.exit(0);
  });

  process.on('SIGINT', async () => {
    await server.shutdown();
    process.exit(0);
  });
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = ArbitrageServer;
EOF
    
    echo "✅ 主服务器文件创建完成"
}

# 主函数
main() {
    create_project_structure
    create_enhanced_package_json
    create_exchange_adapters
    create_strategy_engines
    create_main_server
    
    echo ""
    echo "🎉 增强后端生成完成！"
    echo ""
    echo "🎯 下一步："
    echo "1. cd $PROJECT_NAME"
    echo "2. npm install"
    echo "3. 配置 .env 文件"
    echo "4. npm run dev"
}

main "$@"
