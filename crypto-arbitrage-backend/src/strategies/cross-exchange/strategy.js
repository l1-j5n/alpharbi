const Big = require('big.js');
const { logger, strategyLogger, tradeLogger } = require('../../utils/logger');

class CrossExchangeArbitrage {
  constructor(config, exchangeManager) {
    this.config = config;
    this.exchangeManager = exchangeManager;
    this.running = false;
    this.lastActivity = null;
    this.tradesCount = 0;
    this.totalProfit = 0;
    this.scanInterval = null;
  }

  async start() {
    if (this.running) return;
    
    strategyLogger.info('Starting cross-exchange arbitrage strategy');
    this.running = true;
    this.lastActivity = Date.now();
    
    // 启动价格监控
    this.startPriceMonitoring();
  }

  async stop() {
    if (!this.running) return;
    
    strategyLogger.info('Stopping cross-exchange arbitrage strategy');
    this.running = false;
    
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }
  }

  startPriceMonitoring() {
    this.scanInterval = setInterval(async () => {
      if (!this.running) return;
      
      try {
        await this.scanOpportunities();
        this.lastActivity = Date.now();
      } catch (error) {
        logger.error('Error in cross-exchange price monitoring:', error);
      }
    }, this.config.scanInterval || 1000);
  }

  async scanOpportunities() {
    const symbols = ['BTC/USDT', 'ETH/USDT', 'BNB/USDT'];
    
    for (const symbol of symbols) {
      await this.scanSymbolOpportunities(symbol);
    }
  }

  async scanSymbolOpportunities(symbol) {
    const connectedExchanges = this.exchangeManager.getConnectedExchanges();
    if (connectedExchanges.length < 2) return;
    
    // 获取所有交易所的价格
    const prices = [];
    
    for (const exchange of connectedExchanges) {
      try {
        const ticker = this.exchangeManager.getTicker(exchange.name, symbol);
        if (ticker) {
          prices.push({
            exchange: exchange.name,
            symbol: symbol,
            bid: Big(ticker.bid),
            ask: Big(ticker.ask),
            timestamp: ticker.timestamp
          });
        }
      } catch (error) {
        logger.error(`Failed to get ticker from ${exchange.name}:`, error);
      }
    }

    if (prices.length < 2) return;

    // 寻找套利机会
    await this.findArbitrageOpportunities(prices);
  }

  async findArbitrageOpportunities(prices) {
    for (let i = 0; i < prices.length; i++) {
      for (let j = i + 1; j < prices.length; j++) {
        // 检查两个方向的套利机会
        await this.checkArbitrageOpportunity(prices[i], prices[j]);
        await this.checkArbitrageOpportunity(prices[j], prices[i]);
      }
    }
  }

  async checkArbitrageOpportunity(buyExchange, sellExchange) {
    // 确保价格数据有效
    if (!buyExchange.ask || !sellExchange.bid) return;
    
    // 计算价差
    const buyPrice = buyExchange.ask;
    const sellPrice = sellExchange.bid;
    
    if (sellPrice.lte(buyPrice)) return; // 没有套利机会
    
    const spread = sellPrice.minus(buyPrice);
    const spreadPercent = spread.div(buyPrice).times(100);
    
    // 检查是否满足最小价差要求
    if (spreadPercent.lt(this.config.minSpread)) return;
    
    // 检查是否超过最大价差（可能是异常数据）
    if (spreadPercent.gt(this.config.maxSpread)) return;
    
    // 估算利润
    const orderSize = Big(this.config.maxOrderSize);
    const buyAmount = orderSize.div(buyPrice);
    const sellValue = buyAmount.times(sellPrice);
    const grossProfit = sellValue.minus(orderSize);
    
    // 扣除手续费（假设0.1%）
    const feeRate = Big(0.002); // 0.2% 总手续费
    const fees = orderSize.plus(sellValue).times(feeRate);
    const netProfit = grossProfit.minus(fees);
    
    // 计算ROI
    const roi = netProfit.div(orderSize).times(100);
    
    const opportunity = {
      type: 'cross_exchange',
      symbol: buyExchange.symbol,
      buyExchange: buyExchange.exchange,
      sellExchange: sellExchange.exchange,
      buyPrice: buyPrice.toFixed(),
      sellPrice: sellPrice.toFixed(),
      spread: spread.toFixed(),
      spreadPercent: spreadPercent.toFixed(2),
      orderSize: orderSize.toFixed(),
      estimatedProfit: netProfit.toFixed(),
      roi: roi.toFixed(2),
      confidence: this.calculateConfidence(spreadPercent, buyExchange, sellExchange)
    };
    
    // 记录套利机会
    this.recordOpportunity(opportunity);
    
    // 如果满足执行条件，执行套利
    if (this.shouldExecuteArbitrage(opportunity)) {
      await this.executeArbitrage(opportunity);
    }
  }

  calculateConfidence(spreadPercent, buyExchange, sellExchange) {
    let confidence = 50; // 基础置信度
    
    // 价差越大，置信度相对较低（可能是数据异常）
    if (spreadPercent.gt(5)) confidence -= 20;
    else if (spreadPercent.gt(2)) confidence -= 10;
    else if (spreadPercent.gt(1)) confidence += 10;
    else confidence += 20;
    
    // 时间戳差异影响置信度
    const timeDiff = Math.abs(buyExchange.timestamp - sellExchange.timestamp);
    if (timeDiff > 5000) confidence -= 15; // 5秒以上差异
    else if (timeDiff > 2000) confidence -= 10; // 2秒以上差异
    
    return Math.max(0, Math.min(100, confidence));
  }

  shouldExecuteArbitrage(opportunity) {
    // 基本条件检查
    if (parseFloat(opportunity.confidence) < 70) return false;
    if (parseFloat(opportunity.spreadPercent) < this.config.minSpread) return false;
    if (parseFloat(opportunity.estimatedProfit) < 10) return false; // 最少$10利润
    
    return true;
  }

  async executeArbitrage(opportunity) {
    strategyLogger.info(`Executing cross-exchange arbitrage: ${opportunity.spreadPercent}% spread`);
    strategyLogger.info(`Buy: ${opportunity.buyExchange} @ ${opportunity.buyPrice}`);
    strategyLogger.info(`Sell: ${opportunity.sellExchange} @ ${opportunity.sellPrice}`);
    
    try {
      const buyExchange = this.exchangeManager.getExchange(opportunity.buyExchange);
      const sellExchange = this.exchangeManager.getExchange(opportunity.sellExchange);
      
      if (!buyExchange || !sellExchange) {
        throw new Error('Exchange not available');
      }
      
      // 计算订单大小
      const orderSize = Big(opportunity.orderSize);
      const buyAmount = orderSize.div(opportunity.buyPrice);
      
      // 同时下单（这里简化处理，实际应该考虑更复杂的风险管理）
      const [buyOrder, sellOrder] = await Promise.all([
        buyExchange.createOrder(
          opportunity.symbol, 'market', 'buy', buyAmount.toFixed()
        ),
        sellExchange.createOrder(
          opportunity.symbol, 'market', 'sell', buyAmount.toFixed()
        )
      ]);
      
      // 记录交易
      const trade = {
        type: 'cross_exchange_arbitrage',
        symbol: opportunity.symbol,
        buyExchange: opportunity.buyExchange,
        sellExchange: opportunity.sellExchange,
        buyOrder,
        sellOrder,
        expectedProfit: opportunity.estimatedProfit,
        spreadPercent: opportunity.spreadPercent,
        timestamp: Date.now()
      };
      
      this.recordTrade(trade);
      this.tradesCount++;
      this.totalProfit += parseFloat(opportunity.estimatedProfit);
      
      strategyLogger.info(`Cross-exchange arbitrage executed successfully`);
      tradeLogger.info('Trade executed:', trade);
      
    } catch (error) {
      logger.error('Failed to execute cross-exchange arbitrage:', error);
      strategyLogger.error('Arbitrage execution failed:', error);
    }
  }

  recordOpportunity(opportunity) {
    // 通过策略管理器记录机会
    if (this.exchangeManager.strategyManager) {
      this.exchangeManager.strategyManager.addOpportunity(opportunity);
    }
  }

  recordTrade(trade) {
    tradeLogger.info('Cross-exchange arbitrage trade:', trade);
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

module.exports = CrossExchangeArbitrage;
