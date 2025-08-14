const Big = require('big.js');
const { logger, strategyLogger, tradeLogger } = require('../../utils/logger');

class TriangularArbitrage {
  constructor(config, exchangeManager) {
    this.config = config;
    this.exchangeManager = exchangeManager;
    this.running = false;
    this.lastActivity = null;
    this.tradesCount = 0;
    this.totalProfit = 0;
    this.scanInterval = null;
    
    // 构建三角路径
    this.paths = this.buildTriangularPaths();
  }

  buildTriangularPaths() {
    // 构建常见的三角套利路径
    return [
      {
        name: 'BTC-ETH-USDT',
        symbols: ['BTC/USDT', 'ETH/BTC', 'ETH/USDT'],
        path: [
          { symbol: 'BTC/USDT', side: 'buy' },    // USDT -> BTC
          { symbol: 'ETH/BTC', side: 'buy' },     // BTC -> ETH
          { symbol: 'ETH/USDT', side: 'sell' }    // ETH -> USDT
        ]
      },
      {
        name: 'BTC-BNB-USDT',
        symbols: ['BTC/USDT', 'BNB/BTC', 'BNB/USDT'],
        path: [
          { symbol: 'BTC/USDT', side: 'buy' },    // USDT -> BTC
          { symbol: 'BNB/BTC', side: 'buy' },     // BTC -> BNB
          { symbol: 'BNB/USDT', side: 'sell' }    // BNB -> USDT
        ]
      },
      {
        name: 'ETH-BNB-USDT',
        symbols: ['ETH/USDT', 'BNB/ETH', 'BNB/USDT'],
        path: [
          { symbol: 'ETH/USDT', side: 'buy' },    // USDT -> ETH
          { symbol: 'BNB/ETH', side: 'buy' },     // ETH -> BNB
          { symbol: 'BNB/USDT', side: 'sell' }    // BNB -> USDT
        ]
      }
    ];
  }

  async start() {
    if (this.running) return;
    
    strategyLogger.info('Starting triangular arbitrage strategy');
    this.running = true;
    this.lastActivity = Date.now();
    
    this.startScanning();
  }

  async stop() {
    if (!this.running) return;
    
    strategyLogger.info('Stopping triangular arbitrage strategy');
    this.running = false;
    
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }
  }

  startScanning() {
    this.scanInterval = setInterval(async () => {
      if (!this.running) return;
      
      try {
        for (const path of this.paths) {
          await this.scanTriangularPath(path);
        }
        this.lastActivity = Date.now();
      } catch (error) {
        logger.error('Error in triangular arbitrage scanning:', error);
      }
    }, this.config.scanInterval || 2000);
  }

  async scanTriangularPath(triangularPath) {
    // 获取主要交易所（通常选择流动性最好的）
    const exchange = this.exchangeManager.getExchange('binance');
    if (!exchange || !exchange.connected) return;
    
    try {
      // 获取路径中所有交易对的价格
      const tickers = {};
      
      for (const symbol of triangularPath.symbols) {
        const ticker = this.exchangeManager.getTicker(exchange.name, symbol);
        if (!ticker) return; // 缺少价格数据
        tickers[symbol] = ticker;
      }
      
      // 计算三角套利收益
      const profit = this.calculateTriangularProfit(triangularPath, tickers);
      
      if (profit.profitPercent.gte(this.config.minProfit)) {
        const opportunity = {
          type: 'triangular',
          exchange: exchange.name,
          path: triangularPath.name,
          symbols: triangularPath.symbols,
          steps: triangularPath.path,
          startAmount: profit.startAmount,
          endAmount: profit.endAmount,
          profit: profit.profit.toFixed(),
          profitPercent: profit.profitPercent.toFixed(4),
          prices: profit.prices.map(p => p.toFixed()),
          confidence: this.calculateTriangularConfidence(profit)
        };
        
        this.recordOpportunity(opportunity);
        
        if (this.shouldExecuteTriangular(opportunity)) {
          await this.executeTriangularArbitrage(opportunity, tickers);
        }
      }
      
    } catch (error) {
      logger.error('Error scanning triangular path:', triangularPath.name, error);
    }
  }

  calculateTriangularProfit(triangularPath, tickers) {
    const startAmount = Big(this.config.maxOrderSize || 1000);
    let amount = startAmount;
    const prices = [];
    
    for (const step of triangularPath.path) {
      const ticker = tickers[step.symbol];
      const price = step.side === 'buy' ? Big(ticker.ask) : Big(ticker.bid);
      prices.push(price);
      
      if (step.side === 'buy') {
        // 买入：用当前资产购买新资产
        amount = amount.div(price);
      } else {
        // 卖出：卖出当前资产换取新资产
        amount = amount.times(price);
      }
    }
    
    const profit = amount.minus(startAmount);
    const profitPercent = profit.div(startAmount).times(100);
    
    return {
      startAmount,
      endAmount: amount,
      profit,
      profitPercent,
      prices
    };
  }

  calculateTriangularConfidence(profit) {
    let confidence = 60; // 基础置信度
    
    // 利润率影响置信度
    const profitPercent = profit.profitPercent;
    if (profitPercent.gt(1)) confidence += 20;
    else if (profitPercent.gt(0.5)) confidence += 10;
    else if (profitPercent.gt(0.2)) confidence += 5;
    
    // 利润绝对值影响置信度
    if (profit.profit.gt(100)) confidence += 10;
    else if (profit.profit.gt(50)) confidence += 5;
    
    return Math.max(0, Math.min(100, confidence));
  }

  shouldExecuteTriangular(opportunity) {
    if (parseFloat(opportunity.confidence) < 75) return false;
    if (parseFloat(opportunity.profitPercent) < this.config.minProfit) return false;
    if (parseFloat(opportunity.profit) < 20) return false; // 最少$20利润
    
    return true;
  }

  async executeTriangularArbitrage(opportunity, tickers) {
    strategyLogger.info(`Executing triangular arbitrage: ${opportunity.profitPercent}% profit on ${opportunity.path}`);
    
    try {
      const exchange = this.exchangeManager.getExchange(opportunity.exchange);
      if (!exchange) {
        throw new Error('Exchange not available');
      }
      
      const orders = [];
      let currentAmount = Big(opportunity.startAmount);
      
      // 依次执行三个步骤
      for (let i = 0; i < opportunity.steps.length; i++) {
        const step = opportunity.steps[i];
        const price = Big(opportunity.prices[i]);
        
        let orderAmount;
        if (step.side === 'buy') {
          // 买入：计算能买多少
          orderAmount = currentAmount.div(price);
          currentAmount = orderAmount;
        } else {
          // 卖出：卖出当前持有的数量
          orderAmount = currentAmount;
          currentAmount = orderAmount.times(price);
        }
        
        const order = await exchange.createOrder(
          step.symbol,
          'market',
          step.side,
          orderAmount.toFixed()
        );
        
        orders.push(order);
        
        // 等待订单完成（简化处理）
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
      
      // 记录交易
      const trade = {
        type: 'triangular_arbitrage',
        exchange: opportunity.exchange,
        path: opportunity.path,
        orders,
        expectedProfit: opportunity.profit,
        profitPercent: opportunity.profitPercent,
        timestamp: Date.now()
      };
      
      this.recordTrade(trade);
      this.tradesCount++;
      this.totalProfit += parseFloat(opportunity.profit);
      
      strategyLogger.info(`Triangular arbitrage executed successfully`);
      tradeLogger.info('Triangular trade executed:', trade);
      
    } catch (error) {
      logger.error('Failed to execute triangular arbitrage:', error);
      strategyLogger.error('Triangular arbitrage execution failed:', error);
    }
  }

  recordOpportunity(opportunity) {
    // 通过策略管理器记录机会
    if (this.exchangeManager.strategyManager) {
      this.exchangeManager.strategyManager.addOpportunity(opportunity);
    }
  }

  recordTrade(trade) {
    tradeLogger.info('Triangular arbitrage trade:', trade);
    // TODO: 保存到数据库
  }

  getPerformance() {
    return {
      tradesCount: this.tradesCount,
      totalProfit: this.totalProfit,
      averageProfit: this.tradesCount > 0 ? this.totalProfit / this.tradesCount : 0,
      lastActivity: this.lastActivity,
      running: this.running
    };
  }
}

module.exports = TriangularArbitrage;
