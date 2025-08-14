const ExchangeManager = require('../src/exchanges/manager');
const StrategyManager = require('../src/strategies/manager');
const { logger } = require('../src/utils/logger');

async function testStrategies() {
  logger.info('Starting strategy test...');
  
  try {
    // 初始化交易所管理器
    const exchangeManager = new ExchangeManager();
    await exchangeManager.initialize();
    
    // 初始化策略管理器
    const strategyManager = new StrategyManager();
    await strategyManager.initialize(exchangeManager);
    
    // 建立关联
    exchangeManager.strategyManager = strategyManager;
    
    logger.info('Exchanges status:', exchangeManager.getStatus());
    logger.info('Strategies status:', strategyManager.getStatus());
    
    // 启动策略
    await strategyManager.startAll();
    
    // 运行30秒
    logger.info('Running strategies for 30 seconds...');
    await new Promise(resolve => setTimeout(resolve, 30000));
    
    // 获取结果
    const opportunities = strategyManager.getOpportunities();
    const performance = strategyManager.getPerformanceStats();
    
    logger.info(`Found ${opportunities.length} arbitrage opportunities`);
    logger.info('Performance stats:', performance);
    
    if (opportunities.length > 0) {
      logger.info('Latest opportunities:');
      opportunities.slice(-5).forEach(opp => {
        logger.info(`  ${opp.type}: ${opp.symbol} - ${opp.spreadPercent || opp.profitPercent}% profit`);
      });
    }
    
    // 停止策略
    await strategyManager.stopAll();
    await exchangeManager.shutdown();
    
    logger.info('Strategy test completed successfully!');
    
  } catch (error) {
    logger.error('Strategy test failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  testStrategies().catch(console.error);
}
