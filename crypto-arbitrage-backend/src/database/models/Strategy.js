// src/database/models/Strategy.js
const { logger } = require('../../utils/logger');

class StrategyModel {
  constructor(db) {
    this.db = db;
  }

  async create(strategyData) {
    const sql = `
      INSERT INTO strategies (
        user_id, name, type, status, config, 
        risk_params, open_conditions, close_conditions
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const params = [
      strategyData.userId,
      strategyData.name,
      strategyData.type,
      strategyData.status || 'draft',
      JSON.stringify(strategyData.config),
      JSON.stringify(strategyData.riskParams),
      JSON.stringify(strategyData.openConditions),
      JSON.stringify(strategyData.closeConditions)
    ];
    
    const result = await this.db.query(sql, params);
    return result.insertId;
  }

  async findById(id) {
    const sql = 'SELECT * FROM strategies WHERE id = ?';
    const rows = await this.db.query(sql, [id]);
    
    if (rows.length === 0) return null;
    
    return this.formatStrategy(rows[0]);
  }

  async findByUserId(userId, status = null) {
    let sql = 'SELECT * FROM strategies WHERE user_id = ?';
    const params = [userId];
    
    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    
    sql += ' ORDER BY updated_at DESC';
    
    const rows = await this.db.query(sql, params);
    return rows.map(row => this.formatStrategy(row));
  }

  async update(id, updates) {
    const fields = [];
    const params = [];
    
    Object.keys(updates).forEach(key => {
      if (key !== 'id') {
        fields.push(`${key} = ?`);
        const value = typeof updates[key] === 'object' 
          ? JSON.stringify(updates[key]) 
          : updates[key];
        params.push(value);
      }
    });
    
    params.push(id);
    
    const sql = `UPDATE strategies SET ${fields.join(', ')} WHERE id = ?`;
    await this.db.query(sql, params);
    
    return this.findById(id);
  }

  async updateStatus(id, status) {
    const sql = 'UPDATE strategies SET status = ? WHERE id = ?';
    await this.db.query(sql, [status, id]);
  }

  async delete(id) {
    const sql = 'DELETE FROM strategies WHERE id = ?';
    await this.db.query(sql, [id]);
  }

  formatStrategy(row) {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      type: row.type,
      status: row.status,
      config: JSON.parse(row.config || '{}'),
      riskParams: JSON.parse(row.risk_params || '{}'),
      openConditions: JSON.parse(row.open_conditions || '[]'),
      closeConditions: JSON.parse(row.close_conditions || '[]'),
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  // 获取活跃策略
  async getActiveStrategies() {
    const sql = `
      SELECT s.*, u.api_keys 
      FROM strategies s
      JOIN users u ON s.user_id = u.id
      WHERE s.status = 'running'
    `;
    
    const rows = await this.db.query(sql);
    return rows.map(row => ({
      ...this.formatStrategy(row),
      apiKeys: JSON.parse(row.api_keys || '{}')
    }));
  }

  // 记录策略性能
  async recordPerformance(strategyId, stats) {
    const sql = `
      INSERT INTO performance_stats (
        strategy_id, date, total_trades, win_trades, loss_trades,
        total_profit, total_loss, max_drawdown, sharpe_ratio, win_rate,
        avg_profit_per_trade
      ) VALUES (?, CURDATE(), ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        total_trades = VALUES(total_trades),
        win_trades = VALUES(win_trades),
        loss_trades = VALUES(loss_trades),
        total_profit = VALUES(total_profit),
        total_loss = VALUES(total_loss),
        max_drawdown = VALUES(max_drawdown),
        sharpe_ratio = VALUES(sharpe_ratio),
        win_rate = VALUES(win_rate),
        avg_profit_per_trade = VALUES(avg_profit_per_trade)
    `;
    
    const params = [
      strategyId,
      stats.totalTrades || 0,
      stats.winTrades || 0,
      stats.lossTrades || 0,
      stats.totalProfit || 0,
      stats.totalLoss || 0,
      stats.maxDrawdown || 0,
      stats.sharpeRatio || 0,
      stats.winRate || 0,
      stats.avgProfitPerTrade || 0
    ];
    
    await this.db.query(sql, params);
  }
}

module.exports = StrategyModel;