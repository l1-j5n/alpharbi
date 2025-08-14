const ccxt = require('ccxt');
const { logger } = require('../../utils/logger');
const config = require('../../config');
const BinanceAdapter = require('../binance/adapter');
const HuobiAdapter = require('../huobi/adapter');
const MexcAdapter = require('../mexc/adapter');

class ExchangeManager {
  constructor() {
    this.exchanges = new Map();
    this.marketData = new Map();
    this.orderBooks = new Map();
    this.tickers = new Map();
    this.connected = false;
  }

  async initialize() {
    logger.info('Initializing exchange manager...');
    
    try {
      // 初始化所有配置的交易所
      await this.initializeBinance();
      await this.initializeHuobi();
      await this.initializeMexc();
      
      // 启动市场数据更新
      this.startMarketDataUpdates();
      
      this.connected = true;
      logger.info('Exchange manager initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize exchange manager:', error);
      throw error;
    }
  }

  async initializeBinance() {
    if (!config.exchanges.binance.apiKey) {
      logger.warn('Binance API key not configured, skipping...');
      return;
    }

    try {
      const adapter = new BinanceAdapter(config.exchanges.binance);
      await adapter.connect();
      this.exchanges.set('binance', adapter);
      logger.info('Binance exchange initialized');
    } catch (error) {
      logger.error('Failed to initialize Binance:', error);
    }
  }

  async initializeHuobi() {
    if (!config.exchanges.huobi.apiKey) {
      logger.warn('Huobi API key not configured, skipping...');
      return;
    }

    try {
      const adapter = new HuobiAdapter(config.exchanges.huobi);
      await adapter.connect();
      this.exchanges.set('huobi', adapter);
      logger.info('Huobi exchange initialized');
    } catch (error) {
      logger.error('Failed to initialize Huobi:', error);
    }
  }

  async initializeMexc() {
    if (!config.exchanges.mexc.apiKey) {
      logger.warn('MEXC API key not configured, skipping...');
      return;
    }

    try {
      const adapter = new MexcAdapter(config.exchanges.mexc);
      await adapter.connect();
      this.exchanges.set('mexc', adapter);
      logger.info('MEXC exchange initialized');
    } catch (error) {
      logger.error('Failed to initialize MEXC:', error);
    }
  }

  startMarketDataUpdates() {
    // 更新ticker数据
    setInterval(async () => {
      await this.updateTickers();
    }, 1000);

    // 更新orderbook数据
    setInterval(async () => {
      await this.updateOrderBooks();
    }, 2000);

    logger.info('Market data updates started');
  }

  async updateTickers() {
    const symbols = ['BTC/USDT', 'ETH/USDT', 'BNB/USDT'];
    
    for (const [exchangeName, exchange] of this.exchanges) {
      if (!exchange.connected) continue;
      
      try {
        for (const symbol of symbols) {
          const ticker = await exchange.getTicker(symbol);
          const key = `${exchangeName}:${symbol}`;
          this.tickers.set(key, ticker);
        }
      } catch (error) {
        logger.error(`Failed to update tickers for ${exchangeName}:`, error);
      }
    }
  }

  async updateOrderBooks() {
    const symbols = ['BTC/USDT', 'ETH/USDT'];
    
    for (const [exchangeName, exchange] of this.exchanges) {
      if (!exchange.connected) continue;
      
      try {
        for (const symbol of symbols) {
          const orderbook = await exchange.getOrderBook(symbol, 50);
          const key = `${exchangeName}:${symbol}`;
          this.orderBooks.set(key, orderbook);
        }
      } catch (error) {
        logger.error(`Failed to update orderbooks for ${exchangeName}:`, error);
      }
    }
  }

  getExchange(name) {
    return this.exchanges.get(name);
  }

  getAllExchanges() {
    return Array.from(this.exchanges.values());
  }

  getConnectedExchanges() {
    return Array.from(this.exchanges.values()).filter(ex => ex.connected);
  }

  getTicker(exchange, symbol) {
    const key = `${exchange}:${symbol}`;
    return this.tickers.get(key);
  }

  getOrderBook(exchange, symbol) {
    const key = `${exchange}:${symbol}`;
    return this.orderBooks.get(key);
  }

  getAllTickers() {
    const result = {};
    for (const [key, ticker] of this.tickers) {
      result[key] = ticker;
    }
    return result;
  }

  getLatestPrices() {
    const prices = {};
    
    for (const [key, ticker] of this.tickers) {
      const [exchange, symbol] = key.split(':');
      if (!prices[symbol]) prices[symbol] = {};
      prices[symbol][exchange] = {
        bid: parseFloat(ticker.bid),
        ask: parseFloat(ticker.ask),
        last: parseFloat(ticker.last),
        timestamp: ticker.timestamp
      };
    }
    
    return prices;
  }

  getStatus() {
    const status = {};
    
    for (const [name, exchange] of this.exchanges) {
      status[name] = {
        connected: exchange.connected,
        name: exchange.name
      };
    }
    
    return status;
  }

  async shutdown() {
    logger.info('Shutting down exchange manager...');
    
    for (const [name, exchange] of this.exchanges) {
      try {
        if (exchange.disconnect) {
          await exchange.disconnect();
        }
        logger.info(`${name} exchange disconnected`);
      } catch (error) {
        logger.error(`Error disconnecting ${name}:`, error);
      }
    }
    
    this.exchanges.clear();
    this.connected = false;
    logger.info('Exchange manager shutdown complete');
  }
}

module.exports = ExchangeManager;
