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
      rateLimit: config.rateLimit || 1200,
      options: {
        defaultType: 'spot' // 默认现货交易
      }
    });
    
    this.name = 'binance';
    this.connected = false;
    this.lastHeartbeat = Date.now();
  }

  async connect() {
    try {
      await this.exchange.loadMarkets();
      
      // 测试连接
      await this.exchange.fetchBalance();
      
      this.connected = true;
      this.lastHeartbeat = Date.now();
      logger.info('Binance connected successfully');
      
      // 启动心跳检测
      this.startHeartbeat();
    } catch (error) {
      logger.error('Binance connection failed:', error);
      throw error;
    }
  }

  startHeartbeat() {
    setInterval(async () => {
      try {
        await this.exchange.fetchTime();
        this.lastHeartbeat = Date.now();
      } catch (error) {
        logger.error('Binance heartbeat failed:', error);
        this.connected = false;
      }
    }, 30000); // 每30秒心跳一次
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

  async getKlines(symbol, timeframe = '1m', limit = 100) {
    try {
      const ohlcv = await this.exchange.fetchOHLCV(symbol, timeframe, undefined, limit);
      return ohlcv.map(candle => ({
        timestamp: candle[0],
        open: Big(candle[1]).toFixed(),
        high: Big(candle[2]).toFixed(),
        low: Big(candle[3]).toFixed(),
        close: Big(candle[4]).toFixed(),
        volume: Big(candle[5]).toFixed()
      }));
    } catch (error) {
      logger.error(`Failed to fetch Binance klines for ${symbol}:`, error);
      throw error;
    }
  }

  async createOrder(symbol, type, side, amount, price = null, params = {}) {
    try {
      const order = await this.exchange.createOrder(symbol, type, side, amount, price, params);
      logger.info(`Binance order created: ${order.id} | ${side} ${amount} ${symbol} @ ${price || 'market'}`);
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

  async getOrder(orderId, symbol) {
    try {
      const order = await this.exchange.fetchOrder(orderId, symbol);
      return this.formatOrder(order);
    } catch (error) {
      logger.error(`Failed to fetch Binance order ${orderId}:`, error);
      throw error;
    }
  }

  async getOpenOrders(symbol = null) {
    try {
      const orders = await this.exchange.fetchOpenOrders(symbol);
      return orders.map(order => this.formatOrder(order));
    } catch (error) {
      logger.error('Failed to fetch Binance open orders:', error);
      throw error;
    }
  }

  formatBalance(balance) {
    const formatted = {};
    for (const [currency, data] of Object.entries(balance.total)) {
      if (data && data > 0) {
        formatted[currency] = {
          free: Big(balance.free[currency] || 0).toFixed(),
          used: Big(balance.used[currency] || 0).toFixed(),
          total: Big(data).toFixed()
        };
      }
    }
    return formatted;
  }

  formatOrderBook(orderbook) {
    return {
      symbol: orderbook.symbol,
      bids: orderbook.bids.slice(0, 20).map(([price, amount]) => ({
        price: Big(price).toFixed(),
        amount: Big(amount).toFixed(),
        total: Big(price).times(amount).toFixed()
      })),
      asks: orderbook.asks.slice(0, 20).map(([price, amount]) => ({
        price: Big(price).toFixed(),
        amount: Big(amount).toFixed(),
        total: Big(price).times(amount).toFixed()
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
      quoteVolume: Big(ticker.quoteVolume || 0).toFixed(),
      change: ticker.change || 0,
      percentage: ticker.percentage || 0,
      high: Big(ticker.high || 0).toFixed(),
      low: Big(ticker.low || 0).toFixed(),
      timestamp: ticker.timestamp
    };
  }

  formatOrder(order) {
    return {
      id: order.id,
      clientOrderId: order.clientOrderId,
      symbol: order.symbol,
      type: order.type,
      side: order.side,
      amount: Big(order.amount).toFixed(),
      price: order.price ? Big(order.price).toFixed() : null,
      filled: Big(order.filled || 0).toFixed(),
      remaining: Big(order.remaining || 0).toFixed(),
      cost: Big(order.cost || 0).toFixed(),
      fee: order.fee ? {
        currency: order.fee.currency,
        cost: Big(order.fee.cost || 0).toFixed()
      } : null,
      status: order.status,
      timestamp: order.timestamp,
      lastTradeTimestamp: order.lastTradeTimestamp
    };
  }

  // 获取交易手续费
  async getTradingFees(symbol = null) {
    try {
      const fees = await this.exchange.fetchTradingFees();
      return fees;
    } catch (error) {
      logger.error('Failed to fetch Binance trading fees:', error);
      return null;
    }
  }

  // 获取最小交易量限制
  getMinOrderSize(symbol) {
    const market = this.exchange.markets[symbol];
    if (!market) return null;
    
    return {
      amount: market.limits.amount.min,
      cost: market.limits.cost.min,
      price: market.limits.price.min
    };
  }

  disconnect() {
    this.connected = false;
    logger.info('Binance disconnected');
  }
}

module.exports = BinanceAdapter;
