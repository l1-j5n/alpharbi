require('dotenv').config();

const config = {
  // 服务器配置
  server: {
    port: process.env.PORT || 3000,
    host: process.env.HOST || '0.0.0.0',
    env: process.env.NODE_ENV || 'development'
  },

  // 数据库配置
  database: {
    mysql: {
      host: process.env.MYSQL_HOST || 'localhost',
      port: process.env.MYSQL_PORT || 3306,
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'crypto_arbitrage'
    },
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: process.env.REDIS_PORT || 6379,
      password: process.env.REDIS_PASSWORD || '',
      db: process.env.REDIS_DB || 0
    }
  },

  // 交易所配置
  exchanges: {
    binance: {
      apiKey: process.env.BINANCE_API_KEY,
      secret: process.env.BINANCE_API_SECRET,
      testnet: process.env.BINANCE_TESTNET === 'true',
      rateLimit: 1200
    },
    huobi: {
      apiKey: process.env.HUOBI_API_KEY,
      secret: process.env.HUOBI_API_SECRET,
      testnet: process.env.HUOBI_TESTNET === 'true',
      rateLimit: 100
    },
    mexc: {
      apiKey: process.env.MEXC_API_KEY,
      secret: process.env.MEXC_API_SECRET,
      testnet: process.env.MEXC_TESTNET === 'true',
      rateLimit: 20
    }
  },

  // 策略配置
  strategies: {
    // 跨交易所套利
    crossExchange: {
      enabled: true,
      scanInterval: 1000,    // 1秒
      minSpread: 0.5,        // 0.5%
      maxSpread: 10,         // 10%
      maxOrderSize: 1000,    // $1000
      marginRatio: 50,       // 50%
      slippage: 0.1          // 0.1%
    },
    
    // 三角套利
    triangular: {
      enabled: true,
      scanInterval: 2000,    // 2秒
      minProfit: 0.2,        // 0.2%
      maxOrderSize: 1000,
      marginRatio: 30
    },
    
    // 期货对冲套利
    futuresHedge: {
      enabled: true,
      scanInterval: 5000,    // 5秒
      minBasis: 0.3,         // 0.3%
      maxBasis: 5,           // 5%
      leverage: 3,
      hedgeRatio: 0.8        // 80%
    },
    
    // 跳空对冲套利
    gapArbitrage: {
      enabled: true,
      scanInterval: 500,     // 0.5秒
      gapThreshold: 2,       // 2%
      timeWindow: 30,        // 30秒
      maxHoldTime: 300,      // 5分钟
      stopLoss: 1,           // 1%
      takeProfit: 0.8        // 0.8%
    }
  },

  // 风险管理
  risk: {
    maxDailyLoss: 5000,      // $5000
    maxDrawdown: 10,         // 10%
    maxPositionSize: 50000,  // $50000
    marginCallLevel: 80,     // 80%
    liquidationLevel: 90,    // 90%
    maxOpenOrders: 20,
    portfolioRiskLimit: 15   // 15%
  },

  // 日志配置
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    file: process.env.LOG_FILE_ENABLED === 'true',
    console: process.env.LOG_CONSOLE_ENABLED !== 'false',
    maxFiles: 30,
    maxSize: '20m'
  },

  // WebSocket配置
  websocket: {
    pingInterval: 30000,     // 30秒
    pongTimeout: 5000,       // 5秒
    maxConnections: 100
  },

  // 安全配置
  security: {
    jwtSecret: process.env.JWT_SECRET,
    jwtExpiry: '24h',
    bcryptRounds: 12,
    rateLimitWindow: 15 * 60 * 1000,  // 15分钟
    rateLimitMax: 100
  }
};

module.exports = config;
