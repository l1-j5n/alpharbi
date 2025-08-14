const ExchangeManager = require('../src/exchanges/manager');
const { logger } = require('../src/utils/logger');

async function scanMarket() {
  logger.info('Starting market scan...');
  
  try {
    const exchangeManager = new ExchangeManager();
    await exchangeManager.initialize();
    
    const symbols = ['BTC/USDT', 'ETH/USDT', 'BNB/USDT'];
    
    for (const symbol of symbols) {
      logger.info(`\n=== ${symbol} ===`);
      
      const exchanges = exchangeManager.getConnectedExchanges();
      const prices = [];
      
      for (const exchange of exchanges) {
        try {
          const ticker = await exchange.getTicker(symbol);
          prices.push({
            exchange: exchange.name,
            bid: parseFloat(ticker.bid),
            ask: parseFloat(ticker.ask),
            last: parseFloat(ticker.last)
          });
          
          logger.info(`${exchange.name}: Bid=${ticker.bid}, Ask=${ticker.ask}, Last=${ticker.last}`);
        } catch (error) {
          logger.error(`Failed to get ${symbol} price from ${exchange.name}:`, error.message);
        }
      }
      
      // 计算价差
      if (prices.length >= 2) {
        const maxBid = Math.max(...prices.map(p => p.bid));
        const minAsk = Math.min(...prices.map(p => p.ask));
        const spread = maxBid - minAsk;
        const spreadPercent = (spread / minAsk) * 100;
        
        logger.info(`Max Bid: ${maxBid}, Min Ask: ${minAsk}`);
        logger.info(`Spread: $${spread.toFixed(2)} (${spreadPercent.toFixed(2)}%)`);
        
        if (spreadPercent > 0.5) {
          logger.info(`🚨 ARBITRAGE OPPORTUNITY DETECTED! ${spreadPercent.toFixed(2)}% spread`);
        }
      }
    }
    
    await exchangeManager.shutdown();
    logger.info('Market scan completed successfully!');
    
  } catch (error) {
    logger.error('Market scan failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  scanMarket().catch(console.error);
}
