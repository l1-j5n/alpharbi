const { logger, strategyLogger } = require('../utils/logger');
const CrossExchangeArbitrage = require('./cross-exchange/strategy');
const TriangularArbitrage = require('./triangular/strategy');
const FuturesHedgeArbitrage = require('./futures-hedge/strategy');
const GapArbitrage = require('./gap-arbitrage/strategy');
const config = require('../config');

class StrategyManager {
  constructor() {
    this.strategies = new Map();
    this.opportunities = [];
    this.running = false;
    this.performanceStats = new Map();
  }

  async initialize(exchangeManager) {
    logger.info('Initializing strategy manager...');
    this.exchangeManager = exchangeManager;
    
    try {
      // 初始化所有启用的策略
      await this.initializeStrategies();
      
      this.running = true;
      logger.info('Strategy manager initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize strategy manager:', error);
      throw error;
    }
  }

  async initializeStrategies() {
    const strategyConfigs = config.strategies;
    
    // 跨交易所套利
    if (strategyConfigs.crossExchange.enabled) {
      const strategy = new CrossExchangeArbitrage(
        strategyConfigs.crossExchange,
        this.exchangeManager
      );
      this.strategies.set('crossExchange', strategy);
      strategyLogger.info('Cross-exchange arbitrage strategy initialized');
    }
    
    // 三角套利
    if (strategyConfigs.triangular.enabled) {
      const strategy = new TriangularArbitrage(
        strategyConfigs.triangular,
        this.exchangeManager
      );
      this.strategies.set('triangular', strategy);
      strategyLogger.info('Triangular arbitrage strategy initialized');
    }
    
    // 期货对冲套利
    if (strategyConfigs.futuresHedge.enabled) {
      const strategy = new FuturesHedgeArbitrage(
        strategyConfigs.futuresHedge,
        this.exchangeManager
      );
      this.strategies.set('futuresHedge', strategy);
      strategyLogger.info('Futures hedge arbitrage strategy initialized');
    }
    
    // 跳空对冲套利
    if (strategyConfigs.gapArbitrage.enabled) {
      const strategy = new GapArbitrage(
        strategyConfigs.gapArbitrage,
        this.exchangeManager
      );
      this.strategies.set('gapArbitrage', strategy);
      strategyLogger.info('Gap arbitrage strategy initialized');
    }
  }

  async startAll() {
    logger.info('Starting all strategies...');
    
    for (const [name, strategy] of this.strategies) {
      try {
        await strategy.start();
        strategyLogger.info(`Strategy ${name} started`);
      } catch (error) {
        logger.error(`Failed to start strategy ${name}:`, error);
      }
    }
  }

  async stopAll() {
    logger.info('Stopping all strategies...');
    
    for (const [name, strategy] of this.strategies) {
      try {
        await strategy.stop();
        strategyLogger.info(`Strategy ${name} stopped`);
      } catch (error) {
        logger.error(`Failed to stop strategy ${name}:`, error);
      }
    }
  }

  async startStrategy(name) {
    const strategy = this.strategies.get(name);
    if (!strategy) {
      throw new Error(`Strategy ${name} not found`);
    }
    
    await strategy.start();
    strategyLogger.info(`Strategy ${name} started`);
  }

  async stopStrategy(name) {
    const strategy = this.strategies.get(name);
    if (!strategy) {
      throw new Error(`Strategy ${name} not found`);
    }
    
    await strategy.stop();
    strategyLogger.info(`Strategy ${name} stopped`);
  }

  getStrategy(name) {
    return this.strategies.get(name);
  }

  getAllStrategies() {
    return Array.from(this.strategies.values());
  }

  getOpportunities() {
    return this.opportunities;
  }

  addOpportunity(opportunity) {
    // 添加时间戳
    opportunity.timestamp = Date.now();
    opportunity.id = `${opportunity.type}_${opportunity.symbol}_${Date.now()}`;
    
    this.opportunities.push(opportunity);
    
    // 保持最新的100个机会
    if (this.opportunities.length > 100) {
      this.opportunities = this.opportunities.slice(-100);
    }
    
    strategyLogger.info('New arbitrage opportunity:', opportunity);
  }

  getPerformanceStats() {
    const stats = {};
    
    for (const [name, strategy] of this.strategies) {
      if (strategy.getPerformance) {
        stats[name] = strategy.getPerformance();
      }
    }
    
    return stats;
  }

  getStatus() {
    const status = {};
    
    for (const [name, strategy] of this.strategies) {
      status[name] = {
        running: strategy.running || false,
        lastActivity: strategy.lastActivity || null,
        tradesCount: strategy.tradesCount || 0,
        totalProfit: strategy.totalProfit || 0
      };
    }
    
    return status;
  }

  async shutdown() {
    logger.info('Shutting down strategy manager...');
    
    this.running = false;
    await this.stopAll();
    
    this.strategies.clear();
    this.opportunities = [];
    
    logger.info('Strategy manager shutdown complete');
  }
}

module.exports = StrategyManager;
