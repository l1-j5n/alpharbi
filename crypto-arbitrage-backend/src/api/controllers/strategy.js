// backend/src/api/controllers/strategy.js
const db = require('../../database');
const { logger } = require('../../utils/logger');

class StrategyController {
  async getAll(req, res) {
    try {
      const userId = req.user.id;
      const strategies = await db.query(
        'SELECT * FROM strategies WHERE user_id = ? ORDER BY created_at DESC',
        [userId]
      );
      
      // 获取每个策略的性能数据
      for (const strategy of strategies) {
        const performance = await this.getStrategyPerformance(strategy.id);
        strategy.performance = performance;
      }
      
      res.json({
        success: true,
        data: strategies
      });
    } catch (error) {
      logger.error('Error fetching strategies:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch strategies'
      });
    }
  }

  async getById(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      
      const [strategy] = await db.query(
        'SELECT * FROM strategies WHERE id = ? AND user_id = ?',
        [id, userId]
      );
      
      if (!strategy) {
        return res.status(404).json({
          success: false,
          error: 'Strategy not found'
        });
      }
      
      // 解析JSON配置
      strategy.config = JSON.parse(strategy.config || '{}');
      strategy.risk_params = JSON.parse(strategy.risk_params || '{}');
      
      // 获取性能数据
      strategy.performance = await this.getStrategyPerformance(id);
      
      // 获取最近的交易记录
      strategy.recentTrades = await db.query(
        'SELECT * FROM trades WHERE strategy_id = ? ORDER BY executed_at DESC LIMIT 10',
        [id]
      );
      
      res.json({
        success: true,
        data: strategy
      });
    } catch (error) {
      logger.error('Error fetching strategy:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch strategy'
      });
    }
  }

  async create(req, res) {
    try {
      const userId = req.user.id;
      const { name, type, config, risk_params } = req.body;
      
      // 验证策略配置
      const validationResult = this.validateStrategyConfig(type, config);
      if (!validationResult.valid) {
        return res.status(400).json({
          success: false,
          error: validationResult.error
        });
      }
      
      const result = await db.query(
        `INSERT INTO strategies (user_id, name, type, config, risk_params, status) 
         VALUES (?, ?, ?, ?, ?, 'draft')`,
        [userId, name, type, JSON.stringify(config), JSON.stringify(risk_params)]
      );
      
      // 缓存策略配置
      await db.cacheSet(
        `strategy:${result.insertId}`,
        { id: result.insertId, name, type, config, risk_params },
        3600
      );
      
      res.json({
        success: true,
        data: {
          id: result.insertId,
          name,
          type,
          config,
          risk_params,
          status: 'draft'
        }
      });
    } catch (error) {
      logger.error('Error creating strategy:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create strategy'
      });
    }
  }

  async update(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { name, config, risk_params } = req.body;
      
      // 检查策略是否存在
      const [strategy] = await db.query(
        'SELECT * FROM strategies WHERE id = ? AND user_id = ?',
        [id, userId]
      );
      
      if (!strategy) {
        return res.status(404).json({
          success: false,
          error: 'Strategy not found'
        });
      }
      
      // 如果策略正在运行，不允许修改
      if (strategy.status === 'running') {
        return res.status(400).json({
          success: false,
          error: 'Cannot modify running strategy'
        });
      }
      
      // 验证新配置
      const validationResult = this.validateStrategyConfig(strategy.type, config);
      if (!validationResult.valid) {
        return res.status(400).json({
          success: false,
          error: validationResult.error
        });
      }
      
      await db.query(
        `UPDATE strategies 
         SET name = ?, config = ?, risk_params = ?, updated_at = NOW() 
         WHERE id = ?`,
        [name, JSON.stringify(config), JSON.stringify(risk_params), id]
      );
      
      // 更新缓存
      await db.cacheDelete(`strategy:${id}`);
      
      res.json({
        success: true,
        message: 'Strategy updated successfully'
      });
    } catch (error) {
      logger.error('Error updating strategy:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update strategy'
      });
    }
  }

  async delete(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      
      // 检查策略是否存在
      const [strategy] = await db.query(
        'SELECT * FROM strategies WHERE id = ? AND user_id = ?',
        [id, userId]
      );
      
      if (!strategy) {
        return res.status(404).json({
          success: false,
          error: 'Strategy not found'
        });
      }
      
      // 如果策略正在运行，先停止
      if (strategy.status === 'running') {
        await this.stopStrategy(id);
      }
      
      // 删除策略（级联删除相关记录）
      await db.query('DELETE FROM strategies WHERE id = ?', [id]);
      
      // 清除缓存
      await db.cacheDelete(`strategy:${id}`);
      
      res.json({
        success: true,
        message: 'Strategy deleted successfully'
      });
    } catch (error) {
      logger.error('Error deleting strategy:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete strategy'
      });
    }
  }

  async start(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      
      const [strategy] = await db.query(
        'SELECT * FROM strategies WHERE id = ? AND user_id = ?',
        [id, userId]
      );
      
      if (!strategy) {
        return res.status(404).json({
          success: false,
          error: 'Strategy not found'
        });
      }
      
      if (strategy.status === 'running') {
        return res.status(400).json({
          success: false,
          error: 'Strategy is already running'
        });
      }
      
      // 更新状态为运行中
      await db.query(
        'UPDATE strategies SET status = "running", updated_at = NOW() WHERE id = ?',
        [id]
      );
      
      // 发布策略启动事件
      await db.publish('strategy:start', {
        strategyId: id,
        type: strategy.type,
        config: JSON.parse(strategy.config),
        risk_params: JSON.parse(strategy.risk_params)
      });
      
      res.json({
        success: true,
        message: 'Strategy started successfully'
      });
    } catch (error) {
      logger.error('Error starting strategy:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to start strategy'
      });
    }
  }

  async stop(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      
      const [strategy] = await db.query(
        'SELECT * FROM strategies WHERE id = ? AND user_id = ?',
        [id, userId]
      );
      
      if (!strategy) {
        return res.status(404).json({
          success: false,
          error: 'Strategy not found'
        });
      }
      
      if (strategy.status !== 'running') {
        return res.status(400).json({
          success: false,
          error: 'Strategy is not running'
        });
      }
      
      await this.stopStrategy(id);
      
      res.json({
        success: true,
        message: 'Strategy stopped successfully'
      });
    } catch (error) {
      logger.error('Error stopping strategy:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to stop strategy'
      });
    }
  }

  async stopStrategy(strategyId) {
    // 更新状态为停止
    await db.query(
      'UPDATE strategies SET status = "stopped", updated_at = NOW() WHERE id = ?',
      [strategyId]
    );
    
    // 发布策略停止事件
    await db.publish('strategy:stop', { strategyId });
    
    // 清除相关缓存
    await db.cacheDelete(`strategy:${strategyId}`);
    await db.cacheDelete(`strategy:running:${strategyId}`);
  }

  async getPerformance(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      
      // 验证策略所有权
      const [strategy] = await db.query(
        'SELECT id FROM strategies WHERE id = ? AND user_id = ?',
        [id, userId]
      );
      
      if (!strategy) {
        return res.status(404).json({
          success: false,
          error: 'Strategy not found'
        });
      }
      
      const performance = await this.getStrategyPerformance(id);
      
      res.json({
        success: true,
        data: performance
      });
    } catch (error) {
      logger.error('Error fetching strategy performance:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch performance data'
      });
    }
  }

  async getStrategyPerformance(strategyId) {
    // 获取最新的性能统计
    const [stats] = await db.query(
      `SELECT * FROM strategy_performance 
       WHERE strategy_id = ? 
       ORDER BY period_end DESC 
       LIMIT 1`,
      [strategyId]
    );
    
    if (!stats) {
      // 计算实时性能
      const trades = await db.query(
        'SELECT * FROM trades WHERE strategy_id = ? ORDER BY executed_at DESC',
        [strategyId]
      );
      
      return this.calculatePerformance(trades);
    }
    
    return stats;
  }

  calculatePerformance(trades) {
    if (!trades || trades.length === 0) {
      return {
        totalTrades: 0,
        winTrades: 0,
        lossTrades: 0,
        winRate: 0,
        totalProfit: 0,
        totalLoss: 0,
        netProfit: 0,
        profitFactor: 0,
        maxDrawdown: 0,
        sharpeRatio: 0
      };
    }
    
    let totalProfit = 0;
    let totalLoss = 0;
    let winTrades = 0;
    let lossTrades = 0;
    let maxDrawdown = 0;
    let peak = 0;
    let currentValue = 0;
    
    trades.forEach(trade => {
      const pnl = parseFloat(trade.profit_loss || 0);
      currentValue += pnl;
      
      if (pnl > 0) {
        totalProfit += pnl;
        winTrades++;
      } else if (pnl < 0) {
        totalLoss += Math.abs(pnl);
        lossTrades++;
      }
      
      // 计算最大回撤
      if (currentValue > peak) {
        peak = currentValue;
      }
      const drawdown = (peak - currentValue) / peak * 100;
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
      }
    });
    
    const totalTrades = trades.length;
    const winRate = totalTrades > 0 ? (winTrades / totalTrades) * 100 : 0;
    const profitFactor = totalLoss > 0 ? totalProfit / totalLoss : totalProfit;
    const netProfit = totalProfit - totalLoss;
    
    // 简化的夏普比率计算
    const returns = trades.map(t => parseFloat(t.profit_loss || 0));
    const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
    const stdDev = Math.sqrt(
      returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length
    );
    const sharpeRatio = stdDev > 0 ? (avgReturn / stdDev) * Math.sqrt(252) : 0;
    
    return {
      totalTrades,
      winTrades,
      lossTrades,
      winRate: parseFloat(winRate.toFixed(2)),
      totalProfit: parseFloat(totalProfit.toFixed(2)),
      totalLoss: parseFloat(totalLoss.toFixed(2)),
      netProfit: parseFloat(netProfit.toFixed(2)),
      profitFactor: parseFloat(profitFactor.toFixed(2)),
      maxDrawdown: parseFloat(maxDrawdown.toFixed(2)),
      sharpeRatio: parseFloat(sharpeRatio.toFixed(2))
    };
  }

  async getTrades(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const { limit = 50, offset = 0 } = req.query;
      
      // 验证策略所有权
      const [strategy] = await db.query(
        'SELECT id FROM strategies WHERE id = ? AND user_id = ?',
        [id, userId]
      );
      
      if (!strategy) {
        return res.status(404).json({
          success: false,
          error: 'Strategy not found'
        });
      }
      
      const trades = await db.query(
        `SELECT * FROM trades 
         WHERE strategy_id = ? 
         ORDER BY executed_at DESC 
         LIMIT ? OFFSET ?`,
        [id, parseInt(limit), parseInt(offset)]
      );
      
      const [{ total }] = await db.query(
        'SELECT COUNT(*) as total FROM trades WHERE strategy_id = ?',
        [id]
      );
      
      res.json({
        success: true,
        data: {
          trades,
          total,
          limit: parseInt(limit),
          offset: parseInt(offset)
        }
      });
    } catch (error) {
      logger.error('Error fetching trades:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch trades'
      });
    }
  }

  validateStrategyConfig(type, config) {
    // 验证策略配置的完整性和有效性
    const requiredFields = {
      cross_exchange: ['exchanges', 'symbol', 'minSpread', 'maxOrderSize'],
      triangular: ['exchange', 'baseAsset', 'quoteAsset', 'intermediateAsset', 'minProfit'],
      futures_hedge: ['spotExchange', 'futuresExchange', 'symbol', 'minBasis', 'leverage'],
      gap_arbitrage: ['exchanges', 'symbol', 'gapThreshold', 'timeWindow', 'stopLoss']
    };
    
    const required = requiredFields[type];
    if (!required) {
      return { valid: false, error: 'Invalid strategy type' };
    }
    
    for (const field of required) {
      if (!config[field]) {
        return { valid: false, error: `Missing required field: ${field}` };
      }
    }
    
    // 验证数值范围
    if (config.minSpread && (config.minSpread < 0 || config.minSpread > 100)) {
      return { valid: false, error: 'Invalid minSpread value' };
    }
    
    if (config.maxOrderSize && config.maxOrderSize <= 0) {
      return { valid: false, error: 'Invalid maxOrderSize value' };
    }
    
    if (config.leverage && (config.leverage < 1 || config.leverage > 125)) {
      return { valid: false, error: 'Invalid leverage value' };
    }
    
    return { valid: true };
  }
}

module.exports = new StrategyController();