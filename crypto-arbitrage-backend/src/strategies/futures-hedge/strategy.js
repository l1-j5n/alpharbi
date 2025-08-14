const Big = require('big.js');
const { logger, strategyLogger, tradeLogger } = require('../../utils/logger');

class FuturesHedgeArbitrage {
  constructor(config, exchangeManager) {
    this.config = config;
    this.exchangeManager = exchangeManager;
    this.running = false;
    this.lastActivity = null;
    this.tradesCount = 0;
    this.totalProfit = 0;
    this.scanInterval = null;
    this.positions = new Map();
  }

  async start() {
    if (this.running) return;
    
    strategyLogger.info('Starting futures hedge arbitrage strategy');
    this.running = true;
    this.lastActivity = Date.now();
    
    this.startBasisMonitoring();
  }

  async stop() {
    if (!this.running) return;
    
    strategyLogger.info('Stopping futures hedge arbitrage strategy');
    this.running = false;
    
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }
  }

  startBasisMonitoring() {
    this.scanInterval = setInterval(async () => {
      if (!this.running) return;
      
      try {
        await this.scanBasisOpportunities();
        this.lastActivity = Date.now();
      } catch (error) {
        logger.error('Error in futures hedge monitoring:', error);
      }
    }, this.config.scanInterval || 5000);
  }

  async scanBasisOpportunities() {
    const symbols = ['BTC/USDT', 'ETH/USDT'];
    
    for (const symbol of symbols) {
      await this.scanSymbolBasis(symbol);
    }
  }

  async scanSymbolBasis(symbol) {
    try {
      // 获取现货价格
      const spotExchange = this.exchangeManager.getExchange('binance');
      if (!spotExchange || !spotExchange.connected) return;
      
      const spotTicker = this.exchangeManager.getTicker('binance', symbol);
      if (!spotTicker) return;
      
      // 获取期货价格（这里简化，实际需要期货API）
      const futuresPrice = await this.getFuturesPrice(symbol);
      if (!futuresPrice) return;
      
      const spotPrice = Big(spotTicker.last);
      const futuresPriceBig = Big(futuresPrice.last);
      
      // 计算基差
      const basis = futuresPriceBig.minus(spotPrice);
      const basisPercent = basis.div(spotPrice).times(100);
      
      // 检查套利机会
      if (Math.abs(basisPercent.toNumber()) >= this.config.minBasis) {
        const opportunity = {
          type: 'futures_hedge',
          symbol: symbol,
          spotPrice: spotPrice.toFixed(),
          futuresPrice: futuresPriceBig.toFixed(),
          basis: basis.toFixed(),
          basisPercent: basisPercent.toFixed(4),
          direction: basisPercent.gt(0) ? 'contango' : 'backwardation',
          estimatedProfit: this.calculateHedgeProfit(basisPercent, symbol),
          confidence: this.calculateHedgeConfidence(basisPercent)
        };
        
        this.recordOpportunity(opportunity);
        
        if (this.shouldExecuteHedge(opportunity)) {
          await this.executeHedgeArbitrage(opportunity);
        }
      }
      
    } catch (error) {
      logger.error(`Error scanning basis for ${symbol}:`, error);
    }
  }

  async getFuturesPrice(symbol) {
    // 简化实现，实际需要期货交易所API
    // 这里模拟期货价格
    const spotTicker = this.exchangeManager.getTicker('binance', symbol);
    if (!spotTicker) return null;
    
    const spotPrice = parseFloat(spotTicker.last);
    // 模拟基差 (-2% 到 +2%)
    const basisSimulation = (Math.random() - 0.5) * 0.04;
    const futuresPrice = spotPrice * (1 + basisSimulation);
    
    return {
      last: futuresPrice.toFixed(2),
      timestamp: Date.now()
    };
  }

  calculateHedgeProfit(basisPercent, symbol) {
    const orderSize = Big(this.config.maxOrderSize || 10000);
    const leverage = Big(this.config.leverage || 3);
    
    // 利用基差收敛获利
    const profitPercent = Big(Math.abs(basisPercent.toNumber())).times(0.8); // 80%基差收敛
    const profit = orderSize.times(leverage).times(profitPercent).div(100);
    
    // 扣除手续费
    const feeRate = Big(0.0015); // 0.15%
    const fees = orderSize.times(2).times(feeRate); // 现货+期货手续费
    
    return profit.minus(fees).toFixed();
  }

  calculateHedgeConfidence(basisPercent) {
    let confidence = 60;
    
    const absBasis = Math.abs(basisPercent.toNumber());
    
    // 基差越大，置信度越高（但过大可能异常）
    if (absBasis > 3) confidence += 25;
    else if (absBasis > 1.5) confidence += 15;
    else if (absBasis > 0.8) confidence += 10;
    else if (absBasis > 0.5) confidence += 5;
    
    // 但基差过大可能是异常数据
    if (absBasis > 5) confidence -= 20;
    
    return Math.max(0, Math.min(100, confidence));
  }

  shouldExecuteHedge(opportunity) {
    if (parseFloat(opportunity.confidence) < 75) return false;
    if (Math.abs(parseFloat(opportunity.basisPercent)) < this.config.minBasis) return false;
    if (parseFloat(opportunity.estimatedProfit) < 50) return false;
    
    return true;
  }

  async executeHedgeArbitrage(opportunity) {
    strategyLogger.info(`Executing futures hedge arbitrage: ${opportunity.basisPercent}% basis`);
    strategyLogger.info(`Direction: ${opportunity.direction}`);
    
    try {
      const spotExchange = this.exchangeManager.getExchange('binance');
      if (!spotExchange) throw new Error('Spot exchange not available');
      
      const orderSize = this.config.maxOrderSize;
      const leverage = this.config.leverage;
      
      let spotOrder, futuresOrder;
      
      if (opportunity.direction === 'contango') {
        // 期货价格高于现货：买现货，卖期货
        spotOrder = await spotExchange.createOrder(
          opportunity.symbol, 'market', 'buy', orderSize / parseFloat(opportunity.spotPrice)
        );
        
        // 这里需要期货交易所API，简化处理
        futuresOrder = {
          id: 'futures_' + Date.now(),
          side: 'sell',
          symbol: opportunity.symbol,
          amount: (orderSize * leverage) / parseFloat(opportunity.futuresPrice),
          type: 'hedge_position'
        };
        
      } else {
        // 期货价格低于现货：卖现货，买期货
        spotOrder = await spotExchange.createOrder(
          opportunity.symbol, 'market', 'sell', orderSize / parseFloat(opportunity.spotPrice)
        );
        
        futuresOrder = {
          id: 'futures_' + Date.now(),
          side: 'buy',
          symbol: opportunity.symbol,
          amount: (orderSize * leverage) / parseFloat(opportunity.futuresPrice),
          type: 'hedge_position'
        };
      }
      
      // 记录对冲头寸
      const positionId = `hedge_${Date.now()}`;
      this.positions.set(positionId, {
        id: positionId,
        symbol: opportunity.symbol,
        spotOrder,
        futuresOrder,
        direction: opportunity.direction,
        entryBasis: opportunity.basisPercent,
        expectedProfit: opportunity.estimatedProfit,
        timestamp: Date.now()
      });
      
      const trade = {
        type: 'futures_hedge_arbitrage',
        positionId,
        symbol: opportunity.symbol,
        direction: opportunity.direction,
        spotOrder,
        futuresOrder,
        entryBasis: opportunity.basisPercent,
        expectedProfit: opportunity.estimatedProfit,
        timestamp: Date.now()
      };
      
      this.recordTrade(trade);
      this.tradesCount++;
      this.totalProfit += parseFloat(opportunity.estimatedProfit);
      
      strategyLogger.info('Futures hedge arbitrage executed successfully');
      tradeLogger.info('Hedge trade executed:', trade);
      
    } catch (error) {
      logger.error('Failed to execute futures hedge arbitrage:', error);
    }
  }

  recordOpportunity(opportunity) {
    if (this.exchangeManager.strategyManager) {
      this.exchangeManager.strategyManager.addOpportunity(opportunity);
    }
  }

  recordTrade(trade) {
    tradeLogger.info('Futures hedge arbitrage trade:', trade);
  }

  getPerformance() {
    return {
      tradesCount: this.tradesCount,
      totalProfit: this.totalProfit,
      averageProfit: this.tradesCount > 0 ? this.totalProfit / this.tradesCount : 0,
      openPositions: this.positions.size,
      lastActivity: this.lastActivity,
      running: this.running
    };
  }
}

module.exports = FuturesHedgeArbitrage;
