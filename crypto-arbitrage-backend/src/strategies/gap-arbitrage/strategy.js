const Big = require('big.js');
const { logger, strategyLogger, tradeLogger } = require('../../utils/logger');

class GapArbitrage {
  constructor(config, exchangeManager) {
    this.config = config;
    this.exchangeManager = exchangeManager;
    this.running = false;
    this.lastActivity = null;
    this.tradesCount = 0;
    this.totalProfit = 0;
    this.scanInterval = null;
    this.priceHistory = new Map();
    this.positions = new Map();
  }

  async start() {
    if (this.running) return;
    
    strategyLogger.info('Starting gap arbitrage strategy');
    this.running = true;
    this.lastActivity = Date.now();
    
    this.startGapMonitoring();
  }

  async stop() {
    if (!this.running) return;
    
    strategyLogger.info('Stopping gap arbitrage strategy');
    this.running = false;
    
    if (this.scanInterval) {
      clearInterval(this.scanInterval);
      this.scanInterval = null;
    }
  }

  startGapMonitoring() {
    this.scanInterval = setInterval(async () => {
      if (!this.running) return;
      
      try {
        await this.scanGapOpportunities();
        await this.managePositions();
        this.lastActivity = Date.now();
      } catch (error) {
        logger.error('Error in gap arbitrage monitoring:', error);
      }
    }, this.config.scanInterval || 500);
  }

  async scanGapOpportunities() {
    const symbols = ['BTC/USDT', 'ETH/USDT', 'BNB/USDT'];
    
    for (const symbol of symbols) {
      await this.detectPriceGap(symbol);
    }
  }

  async detectPriceGap(symbol) {
    const connectedExchanges = this.exchangeManager.getConnectedExchanges();
    if (connectedExchanges.length < 2) return;
    
    const currentPrices = [];
    
    // 获取当前价格
    for (const exchange of connectedExchanges) {
      const ticker = this.exchangeManager.getTicker(exchange.name, symbol);
      if (ticker) {
        currentPrices.push({
          exchange: exchange.name,
          price: parseFloat(ticker.last),
          timestamp: ticker.timestamp
        });
      }
    }
    
    if (currentPrices.length < 2) return;
    
    // 更新价格历史
    this.updatePriceHistory(symbol, currentPrices);
    
    // 检测跳空
    const gap = this.detectPriceJump(symbol, currentPrices);
    if (gap) {
      const opportunity = {
        type: 'gap_arbitrage',
        symbol: symbol,
        gapExchange: gap.exchange,
        gapType: gap.type, // 'up' or 'down'
        beforePrice: gap.beforePrice,
        afterPrice: gap.afterPrice,
        gapPercent: gap.gapPercent,
        referencePrice: gap.referencePrice,
        estimatedProfit: this.calculateGapProfit(gap),
        confidence: this.calculateGapConfidence(gap)
      };
      
      this.recordOpportunity(opportunity);
      
      if (this.shouldExecuteGap(opportunity)) {
        await this.executeGapArbitrage(opportunity);
      }
    }
  }

  updatePriceHistory(symbol, currentPrices) {
    if (!this.priceHistory.has(symbol)) {
      this.priceHistory.set(symbol, {});
    }
    
    const history = this.priceHistory.get(symbol);
    const now = Date.now();
    
    for (const priceData of currentPrices) {
      if (!history[priceData.exchange]) {
        history[priceData.exchange] = [];
      }
      
      const exchangeHistory = history[priceData.exchange];
      exchangeHistory.push({
        price: priceData.price,
        timestamp: now
      });
      
      // 保持最近30秒的数据
      const cutoff = now - this.config.timeWindow * 1000;
      history[priceData.exchange] = exchangeHistory.filter(p => p.timestamp > cutoff);
    }
  }

  detectPriceJump(symbol, currentPrices) {
    const history = this.priceHistory.get(symbol);
    if (!history) return null;
    
    for (const priceData of currentPrices) {
      const exchangeHistory = history[priceData.exchange];
      if (!exchangeHistory || exchangeHistory.length < 5) continue;
      
      // 获取最近的价格数据
      const recentPrices = exchangeHistory.slice(-5);
      const avgRecentPrice = recentPrices.reduce((sum, p) => sum + p.price, 0) / recentPrices.length;
      const currentPrice = priceData.price;
      
      // 计算价格跳跃
      const priceChange = (currentPrice - avgRecentPrice) / avgRecentPrice * 100;
      
      if (Math.abs(priceChange) >= this.config.gapThreshold) {
        // 获取其他交易所的参考价格
        const referencePrice = this.getReferencePrice(symbol, priceData.exchange, currentPrices);
        
        if (referencePrice) {
          return {
            exchange: priceData.exchange,
            type: priceChange > 0 ? 'up' : 'down',
            beforePrice: avgRecentPrice,
            afterPrice: currentPrice,
            gapPercent: Math.abs(priceChange),
            referencePrice: referencePrice,
            timestamp: Date.now()
          };
        }
      }
    }
    
    return null;
  }

  getReferencePrice(symbol, excludeExchange, currentPrices) {
    const otherPrices = currentPrices
      .filter(p => p.exchange !== excludeExchange)
      .map(p => p.price);
    
    if (otherPrices.length === 0) return null;
    
    // 返回其他交易所的平均价格
    return otherPrices.reduce((sum, price) => sum + price, 0) / otherPrices.length;
  }

  calculateGapProfit(gap) {
    const orderSize = this.config.maxOrderSize || 5000;
    const gapSize = Math.abs(gap.afterPrice - gap.referencePrice) / gap.referencePrice;
    
    // 假设能捕获50%的价格回归
    const expectedReturn = gapSize * 0.5;
    const grossProfit = orderSize * expectedReturn;
    
    // 扣除手续费
    const feeRate = 0.002; // 0.2%
    const fees = orderSize * feeRate * 2; // 开仓+平仓
    
    return Math.max(0, grossProfit - fees);
  }

  calculateGapConfidence(gap) {
    let confidence = 50;
    
    // 跳空幅度影响置信度
    if (gap.gapPercent > 5) confidence += 30;
    else if (gap.gapPercent > 3) confidence += 20;
    else if (gap.gapPercent > 2) confidence += 15;
    else if (gap.gapPercent > 1) confidence += 10;
    
    // 与参考价格的偏离程度
    const referenceDeviation = Math.abs(gap.afterPrice - gap.referencePrice) / gap.referencePrice * 100;
    if (referenceDeviation > 2) confidence += 15;
    else if (referenceDeviation > 1) confidence += 10;
    
    return Math.max(0, Math.min(100, confidence));
  }

  shouldExecuteGap(opportunity) {
    if (parseFloat(opportunity.confidence) < 70) return false;
    if (parseFloat(opportunity.gapPercent) < this.config.gapThreshold) return false;
    if (parseFloat(opportunity.estimatedProfit) < 20) return false;
    
    return true;
  }

  async executeGapArbitrage(opportunity) {
    strategyLogger.info(`Executing gap arbitrage: ${opportunity.gapPercent}% gap on ${opportunity.gapExchange}`);
    
    try {
      const exchange = this.exchangeManager.getExchange(opportunity.gapExchange);
      if (!exchange) throw new Error('Gap exchange not available');
      
      const orderSize = this.config.maxOrderSize;
      const quantity = orderSize / opportunity.afterPrice;
      
      // 判断交易方向：如果价格跳高，卖出等待回落；如果跳低，买入等待回升
      const side = opportunity.gapType === 'up' ? 'sell' : 'buy';
      
      const order = await exchange.createOrder(
        opportunity.symbol,
        'market',
        side,
        quantity
      );
      
      // 创建对冲头寸
      const positionId = `gap_${Date.now()}`;
      const position = {
        id: positionId,
        symbol: opportunity.symbol,
        exchange: opportunity.gapExchange,
        side: side,
        entryPrice: opportunity.afterPrice,
        quantity: quantity,
        targetPrice: opportunity.referencePrice,
        stopLoss: this.calculateStopLoss(opportunity),
        takeProfit: this.calculateTakeProfit(opportunity),
        order: order,
        openTime: Date.now(),
        maxHoldTime: this.config.maxHoldTime * 60 * 1000 // 转换为毫秒
      };
      
      this.positions.set(positionId, position);
      
      const trade = {
        type: 'gap_arbitrage',
        positionId,
        symbol: opportunity.symbol,
        exchange: opportunity.gapExchange,
        gapType: opportunity.gapType,
        order,
        gapPercent: opportunity.gapPercent,
        expectedProfit: opportunity.estimatedProfit,
        timestamp: Date.now()
      };
      
      this.recordTrade(trade);
      this.tradesCount++;
      
      strategyLogger.info('Gap arbitrage position opened successfully');
      tradeLogger.info('Gap trade opened:', trade);
      
    } catch (error) {
      logger.error('Failed to execute gap arbitrage:', error);
    }
  }

  calculateStopLoss(opportunity) {
    const stopLossPercent = this.config.stopLoss / 100;
    if (opportunity.gapType === 'up') {
      // 卖出头寸，止损价格应该更高
      return opportunity.afterPrice * (1 + stopLossPercent);
    } else {
      // 买入头寸，止损价格应该更低
      return opportunity.afterPrice * (1 - stopLossPercent);
    }
  }

  calculateTakeProfit(opportunity) {
    const takeProfitPercent = this.config.takeProfit / 100;
    if (opportunity.gapType === 'up') {
      // 卖出头寸，止盈价格应该更低
      return opportunity.afterPrice * (1 - takeProfitPercent);
    } else {
      // 买入头寸，止盈价格应该更高
      return opportunity.afterPrice * (1 + takeProfitPercent);
    }
  }

  async managePositions() {
    for (const [positionId, position] of this.positions) {
      try {
        await this.checkPositionExit(position);
      } catch (error) {
        logger.error(`Error managing position ${positionId}:`, error);
      }
    }
  }

  async checkPositionExit(position) {
    const currentTicker = this.exchangeManager.getTicker(position.exchange, position.symbol);
    if (!currentTicker) return;
    
    const currentPrice = parseFloat(currentTicker.last);
    const now = Date.now();
    
    let shouldClose = false;
    let reason = '';
    
    // 检查止损
    if ((position.side === 'buy' && currentPrice <= position.stopLoss) ||
        (position.side === 'sell' && currentPrice >= position.stopLoss)) {
      shouldClose = true;
      reason = 'stop_loss';
    }
    
    // 检查止盈
    if ((position.side === 'buy' && currentPrice >= position.takeProfit) ||
        (position.side === 'sell' && currentPrice <= position.takeProfit)) {
      shouldClose = true;
      reason = 'take_profit';
    }
    
    // 检查超时
    if (now - position.openTime > position.maxHoldTime) {
      shouldClose = true;
      reason = 'timeout';
    }
    
    if (shouldClose) {
      await this.closePosition(position, reason, currentPrice);
    }
  }

  async closePosition(position, reason, exitPrice) {
    try {
      const exchange = this.exchangeManager.getExchange(position.exchange);
      if (!exchange) throw new Error('Exchange not available');
      
      const exitSide = position.side === 'buy' ? 'sell' : 'buy';
      
      const closeOrder = await exchange.createOrder(
        position.symbol,
        'market',
        exitSide,
        position.quantity
      );
      
      // 计算实际盈亏
      let pnl;
      if (position.side === 'buy') {
        pnl = (exitPrice - position.entryPrice) * position.quantity;
      } else {
        pnl = (position.entryPrice - exitPrice) * position.quantity;
      }
      
      this.totalProfit += pnl;
      
      strategyLogger.info(`Gap position closed: ${reason} | PnL: ${pnl.toFixed(2)}`);
      
      const closeTrade = {
        type: 'gap_arbitrage_close',
        positionId: position.id,
        reason,
        closeOrder,
        entryPrice: position.entryPrice,
        exitPrice,
        pnl: pnl.toFixed(2),
        holdTime: Date.now() - position.openTime,
        timestamp: Date.now()
      };
      
      this.recordTrade(closeTrade);
      this.positions.delete(position.id);
      
    } catch (error) {
      logger.error('Failed to close gap position:', error);
    }
  }

  recordOpportunity(opportunity) {
    if (this.exchangeManager.strategyManager) {
      this.exchangeManager.strategyManager.addOpportunity(opportunity);
    }
  }

  recordTrade(trade) {
    tradeLogger.info('Gap arbitrage trade:', trade);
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

module.exports = GapArbitrage;
