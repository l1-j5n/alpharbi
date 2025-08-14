// backend/src/api/routes/index.js
const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');

// 导入控制器
const authController = require('../controllers/auth');
const strategyController = require('../controllers/strategy');
const marketController = require('../controllers/market');
const tradingController = require('../controllers/trading');
const accountController = require('../controllers/account');
const backtestController = require('../controllers/backtest');

// 认证路由
router.post('/auth/register', authController.register);
router.post('/auth/login', authController.login);
router.post('/auth/refresh', authController.refreshToken);
router.post('/auth/logout', authMiddleware, authController.logout);

// 策略管理路由
router.get('/strategies', authMiddleware, strategyController.getAll);
router.get('/strategies/:id', authMiddleware, strategyController.getById);
router.post('/strategies', authMiddleware, strategyController.create);
router.put('/strategies/:id', authMiddleware, strategyController.update);
router.delete('/strategies/:id', authMiddleware, strategyController.delete);
router.post('/strategies/:id/start', authMiddleware, strategyController.start);
router.post('/strategies/:id/stop', authMiddleware, strategyController.stop);
router.get('/strategies/:id/performance', authMiddleware, strategyController.getPerformance);
router.get('/strategies/:id/trades', authMiddleware, strategyController.getTrades);

// 市场数据路由
router.get('/market/prices', marketController.getPrices);
router.get('/market/orderbook/:exchange/:symbol', marketController.getOrderBook);
router.get('/market/ticker/:exchange/:symbol', marketController.getTicker);
router.get('/market/klines/:exchange/:symbol', marketController.getKlines);
router.get('/market/opportunities', authMiddleware, marketController.getOpportunities);
router.get('/market/spread-analysis', authMiddleware, marketController.getSpreadAnalysis);

// 交易执行路由
router.post('/trading/execute', authMiddleware, tradingController.executeTrade);
router.post('/trading/cancel/:orderId', authMiddleware, tradingController.cancelOrder);
router.get('/trading/orders', authMiddleware, tradingController.getOrders);
router.get('/trading/orders/:orderId', authMiddleware, tradingController.getOrderStatus);
router.get('/trading/history', authMiddleware, tradingController.getTradeHistory);

// 账户管理路由
router.get('/account/balances', authMiddleware, accountController.getBalances);
router.get('/account/balances/:exchange', authMiddleware, accountController.getExchangeBalance);
router.get('/account/margin', authMiddleware, accountController.getMarginInfo);
router.get('/account/positions', authMiddleware, accountController.getPositions);
router.get('/account/pnl', authMiddleware, accountController.getPnL);
router.post('/account/api-keys', authMiddleware, accountController.updateApiKeys);

// 回测路由
router.post('/backtest/run', authMiddleware, backtestController.runBacktest);
router.get('/backtest/results/:id', authMiddleware, backtestController.getResults);
router.get('/backtest/history', authMiddleware, backtestController.getHistory);

// 风险管理路由
router.get('/risk/alerts', authMiddleware, require('../controllers/risk').getAlerts);
router.get('/risk/metrics', authMiddleware, require('../controllers/risk').getMetrics);
router.post('/risk/settings', authMiddleware, require('../controllers/risk').updateSettings);

module.exports = router;