const express = require('express');
const WebSocket = require('ws');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const { logger } = require('./utils/logger');
const config = require('./config');
const ExchangeManager = require('./exchanges/manager');
const StrategyManager = require('./strategies/manager');

class ArbitrageServer {
  constructor() {
    this.app = express();
    this.server = null;
    this.wss = null;
    this.exchangeManager = new ExchangeManager();
    this.strategyManager = new StrategyManager();
    this.clients = new Set();
  }

  async initialize() {
    logger.info('Initializing Crypto Arbitrage Server...');
    
    // 设置中间件
    this.setupMiddleware();
    
    // 设置路由
    this.setupRoutes();
    
    // 初始化交易所连接
    await this.exchangeManager.initialize();
    
    // 初始化策略管理器
    await this.strategyManager.initialize(this.exchangeManager);
    
    // 建立关联
    this.exchangeManager.strategyManager = this.strategyManager;
    
    logger.info('Server initialized successfully');
  }

  setupMiddleware() {
    // 安全中间件
    this.app.use(helmet());
    this.app.use(compression());
    this.app.use(cors({
      origin: process.env.CORS_ORIGIN || ['http://localhost:8080', 'http://localhost:3000'],
      credentials: true
    }));
    
    // 限流
    const limiter = rateLimit({
      windowMs: config.security.rateLimitWindow,
      max: config.security.rateLimitMax,
      message: { error: 'Too many requests, please try again later.' }
    });
    this.app.use('/api', limiter);
    
    // 解析中间件
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
    
    // 请求日志
    this.app.use((req, res, next) => {
      logger.info(`${req.method} ${req.path} - ${req.ip}`);
      next();
    });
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
        strategies: this.strategyManager.getStatus(),
        memory: process.memoryUsage(),
        cpu: process.cpuUsage()
      });
    });

    // 系统信息
    this.app.get('/api/system/info', (req, res) => {
      res.json({
        server: {
          name: 'Crypto Arbitrage System',
          version: require('../package.json').version,
          environment: config.server.env,
          startTime: new Date().toISOString()
        },
        exchanges: this.exchangeManager.getStatus(),
        strategies: this.strategyManager.getStatus()
      });
    });

    // 市场数据API
    this.app.get('/api/market/prices', (req, res) => {
      res.json(this.exchangeManager.getLatestPrices());
    });

    this.app.get('/api/market/opportunities', (req, res) => {
      res.json(this.strategyManager.getOpportunities());
    });

    this.app.get('/api/market/orderbook/:exchange/:symbol', (req, res) => {
      const { exchange, symbol } = req.params;
      const orderbook = this.exchangeManager.getOrderBook(exchange, symbol);
      
      if (!orderbook) {
        return res.status(404).json({ error: 'Orderbook not found' });
      }
      
      res.json(orderbook);
    });

    // 策略管理API
    this.app.get('/api/strategies', (req, res) => {
      res.json(this.strategyManager.getStatus());
    });

    this.app.post('/api/strategies/:name/start', async (req, res) => {
      try {
        await this.strategyManager.startStrategy(req.params.name);
        res.json({ success: true, message: `Strategy ${req.params.name} started` });
      } catch (error) {
        res.status(400).json({ error: error.message });
      }
    });

    this.app.post('/api/strategies/:name/stop', async (req, res) => {
      try {
        await this.strategyManager.stopStrategy(req.params.name);
        res.json({ success: true, message: `Strategy ${req.params.name} stopped` });
      } catch (error) {
        res.status(400).json({ error: error.message });
      }
    });

    this.app.get('/api/strategies/performance', (req, res) => {
      res.json(this.strategyManager.getPerformanceStats());
    });

    // 交易所API
    this.app.get('/api/exchanges', (req, res) => {
      res.json(this.exchangeManager.getStatus());
    });

    this.app.get('/api/exchanges/:name/balance', async (req, res) => {
      try {
        const exchange = this.exchangeManager.getExchange(req.params.name);
        if (!exchange) {
          return res.status(404).json({ error: 'Exchange not found' });
        }
        
        const balance = await exchange.getBalance();
        res.json(balance);
      } catch (error) {
        res.status(500).json({ error: error.message });
      }
    });

    // WebSocket信息
    this.app.get('/api/websocket/info', (req, res) => {
      res.json({
        url: `ws://${req.get('host')}/ws`,
        protocols: ['market-data', 'trading', 'alerts'],
        clients: this.clients.size
      });
    });

    // 错误处理
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.originalUrl} not found`
      });
    });

    this.app.use((err, req, res, next) => {
      logger.error('Server error:', err);
      res.status(500).json({
        error: 'Internal Server Error',
        message: config.server.env === 'development' ? err.message : 'Something went wrong'
      });
    });
  }

  async start() {
    const PORT = config.server.port;
    const HOST = config.server.host;
    
    // 创建HTTP服务器
    this.server = http.createServer(this.app);
    
    // 设置WebSocket服务器
    this.setupWebSocket();
    
    // 启动策略
    await this.strategyManager.startAll();
    
    this.server.listen(PORT, HOST, () => {
      logger.info(`🚀 Crypto Arbitrage Server started!`);
      logger.info(`📊 Dashboard: http://${HOST}:${PORT}`);
      logger.info(`💊 Health check: http://${HOST}:${PORT}/health`);
      logger.info(`🔗 API endpoint: http://${HOST}:${PORT}/api`);
      logger.info(`🔌 WebSocket: ws://${HOST}:${PORT}/ws`);
      logger.info(`📈 Exchanges: ${Object.keys(this.exchangeManager.getStatus()).join(', ')}`);
      logger.info(`🎯 Strategies: ${Object.keys(this.strategyManager.getStatus()).join(', ')}`);
    });
  }

  setupWebSocket() {
    this.wss = new WebSocket.Server({ 
      server: this.server,
      path: '/ws'
    });

    this.wss.on('connection', (ws, req) => {
      this.clients.add(ws);
      logger.info(`WebSocket client connected. Total clients: ${this.clients.size}`);
      
      // 发送欢迎消息
      ws.send(JSON.stringify({
        type: 'welcome',
        data: {
          message: 'Connected to Crypto Arbitrage System',
          timestamp: Date.now(),
          server: 'v' + require('../package.json').version
        }
      }));

      ws.on('message', (message) => {
        try {
          const data = JSON.parse(message);
          this.handleWebSocketMessage(ws, data);
        } catch (error) {
          logger.error('Invalid WebSocket message:', error);
          ws.send(JSON.stringify({
            type: 'error',
            data: { message: 'Invalid message format' }
          }));
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
        logger.info(`WebSocket client disconnected. Total clients: ${this.clients.size}`);
      });

      ws.on('error', (error) => {
        logger.error('WebSocket error:', error);
        this.clients.delete(ws);
      });
    });

    // 定期广播数据
    this.startDataBroadcast();

    logger.info('🔌 WebSocket server initialized');
  }

  handleWebSocketMessage(ws, data) {
    switch (data.type) {
      case 'subscribe':
        this.handleSubscription(ws, data.channel, data.params);
        break;
      case 'unsubscribe':
        this.handleUnsubscription(ws, data.channel);
        break;
      case 'ping':
        ws.send(JSON.stringify({ 
          type: 'pong', 
          timestamp: Date.now() 
        }));
        break;
      case 'get_status':
        ws.send(JSON.stringify({
          type: 'status',
          data: {
            exchanges: this.exchangeManager.getStatus(),
            strategies: this.strategyManager.getStatus(),
            opportunities: this.strategyManager.getOpportunities().slice(-10)
          }
        }));
        break;
      default:
        logger.warn('Unknown WebSocket message type:', data.type);
    }
  }

  handleSubscription(ws, channel, params) {
    ws.subscriptions = ws.subscriptions || new Set();
    ws.subscriptions.add(channel);
    
    logger.info(`Client subscribed to ${channel}`);
    
    ws.send(JSON.stringify({
      type: 'subscribed',
      data: { channel, params, timestamp: Date.now() }
    }));
  }

  handleUnsubscription(ws, channel) {
    if (ws.subscriptions) {
      ws.subscriptions.delete(channel);
      logger.info(`Client unsubscribed from ${channel}`);
    }
  }

  startDataBroadcast() {
    // 市场数据广播
    setInterval(() => {
      this.broadcast({
        type: 'market_update',
        data: {
          timestamp: Date.now(),
          prices: this.exchangeManager.getLatestPrices()
        }
      });
    }, 2000);

    // 套利机会广播
    setInterval(() => {
      const opportunities = this.strategyManager.getOpportunities().slice(-5);
      if (opportunities.length > 0) {
        this.broadcast({
          type: 'opportunities_update',
          data: {
            timestamp: Date.now(),
            opportunities
          }
        });
      }
    }, 5000);

    // 系统状态广播
    setInterval(() => {
      this.broadcast({
        type: 'system_update',
        data: {
          timestamp: Date.now(),
          exchanges: this.exchangeManager.getStatus(),
          strategies: this.strategyManager.getStatus(),
          performance: this.strategyManager.getPerformanceStats()
        }
      });
    }, 10000);
  }

  broadcast(data) {
    const message = JSON.stringify(data);
    
    this.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(message);
        } catch (error) {
          logger.error('Failed to send WebSocket message:', error);
          this.clients.delete(client);
        }
      }
    });
  }

  async shutdown() {
    logger.info('Shutting down Crypto Arbitrage Server...');
    
    try {
      // 停止策略
      if (this.strategyManager) {
        await this.strategyManager.shutdown();
      }
      
      // 关闭交易所连接
      if (this.exchangeManager) {
        await this.exchangeManager.shutdown();
      }
      
      // 关闭WebSocket服务器
      if (this.wss) {
        this.wss.close();
        this.clients.clear();
      }
      
      // 关闭HTTP服务器
      if (this.server) {
        this.server.close();
      }
      
      logger.info('Server shutdown complete');
    } catch (error) {
      logger.error('Error during shutdown:', error);
    }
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

  // 优雅关闭处理
  const gracefulShutdown = async (signal) => {
    logger.info(`Received ${signal}, initiating graceful shutdown...`);
    await server.shutdown();
    process.exit(0);
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  
  // 处理未捕获的异常
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught Exception:', error);
    gracefulShutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  });
}

if (require.main === module) {
  main().catch(console.error);
}

module.exports = ArbitrageServer;
