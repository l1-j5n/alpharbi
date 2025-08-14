-- 创建数据库初始化脚本
-- database/init.sql

CREATE DATABASE IF NOT EXISTS crypto_arbitrage CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE crypto_arbitrage;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  api_keys JSON,
  settings JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_username (username),
  INDEX idx_email (email)
) ENGINE=InnoDB;

-- 策略配置表
CREATE TABLE IF NOT EXISTS strategies (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  type ENUM('cross_exchange', 'triangular', 'futures_hedge', 'gap_arbitrage') NOT NULL,
  status ENUM('draft', 'testing', 'running', 'stopped', 'error', 'paused') DEFAULT 'draft',
  config JSON NOT NULL,
  risk_params JSON,
  performance_metrics JSON,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_id (user_id),
  INDEX idx_type (type),
  INDEX idx_status (status)
) ENGINE=InnoDB;

-- 交易记录表
CREATE TABLE IF NOT EXISTS trades (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  strategy_id INT NOT NULL,
  trade_id VARCHAR(100) UNIQUE NOT NULL,
  type VARCHAR(50) NOT NULL,
  symbol VARCHAR(20) NOT NULL,
  exchange VARCHAR(50) NOT NULL,
  side ENUM('buy', 'sell') NOT NULL,
  price DECIMAL(20, 8) NOT NULL,
  quantity DECIMAL(20, 8) NOT NULL,
  cost DECIMAL(20, 8) NOT NULL,
  fee DECIMAL(20, 8),
  profit_loss DECIMAL(20, 8),
  status VARCHAR(20),
  metadata JSON,
  executed_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (strategy_id) REFERENCES strategies(id) ON DELETE CASCADE,
  INDEX idx_strategy_id (strategy_id),
  INDEX idx_symbol (symbol),
  INDEX idx_exchange (exchange),
  INDEX idx_executed_at (executed_at)
) ENGINE=InnoDB;

-- 套利机会记录表
CREATE TABLE IF NOT EXISTS arbitrage_opportunities (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  type VARCHAR(50) NOT NULL,
  symbol VARCHAR(20) NOT NULL,
  exchanges JSON NOT NULL,
  spread_percent DECIMAL(10, 4) NOT NULL,
  estimated_profit DECIMAL(20, 8) NOT NULL,
  confidence INT NOT NULL,
  executed BOOLEAN DEFAULT FALSE,
  metadata JSON,
  discovered_at TIMESTAMP NOT NULL,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_type (type),
  INDEX idx_symbol (symbol),
  INDEX idx_discovered_at (discovered_at),
  INDEX idx_executed (executed)
) ENGINE=InnoDB;

-- 账户余额快照表
CREATE TABLE IF NOT EXISTS account_balances (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  exchange VARCHAR(50) NOT NULL,
  balances JSON NOT NULL,
  total_value_usd DECIMAL(20, 2),
  margin_ratio DECIMAL(10, 4),
  snapshot_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user_exchange (user_id, exchange),
  INDEX idx_snapshot_at (snapshot_at)
) ENGINE=InnoDB;

-- 市场数据历史表
CREATE TABLE IF NOT EXISTS market_data (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  exchange VARCHAR(50) NOT NULL,
  symbol VARCHAR(20) NOT NULL,
  open DECIMAL(20, 8) NOT NULL,
  high DECIMAL(20, 8) NOT NULL,
  low DECIMAL(20, 8) NOT NULL,
  close DECIMAL(20, 8) NOT NULL,
  volume DECIMAL(20, 8) NOT NULL,
  timestamp TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_exchange_symbol (exchange, symbol),
  INDEX idx_timestamp (timestamp),
  UNIQUE KEY unique_exchange_symbol_timestamp (exchange, symbol, timestamp)
) ENGINE=InnoDB;

-- 风险事件表
CREATE TABLE IF NOT EXISTS risk_events (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  strategy_id INT,
  type VARCHAR(50) NOT NULL,
  severity ENUM('low', 'medium', 'high', 'critical') NOT NULL,
  message TEXT NOT NULL,
  details JSON,
  resolved BOOLEAN DEFAULT FALSE,
  resolved_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (strategy_id) REFERENCES strategies(id) ON DELETE SET NULL,
  INDEX idx_strategy_id (strategy_id),
  INDEX idx_type (type),
  INDEX idx_severity (severity),
  INDEX idx_created_at (created_at)
) ENGINE=InnoDB;

-- 策略性能统计表
CREATE TABLE IF NOT EXISTS strategy_performance (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  strategy_id INT NOT NULL,
  period_start TIMESTAMP NOT NULL,
  period_end TIMESTAMP NOT NULL,
  total_trades INT DEFAULT 0,
  win_trades INT DEFAULT 0,
  loss_trades INT DEFAULT 0,
  total_profit DECIMAL(20, 8) DEFAULT 0,
  total_loss DECIMAL(20, 8) DEFAULT 0,
  max_drawdown DECIMAL(10, 4) DEFAULT 0,
  sharpe_ratio DECIMAL(10, 4),
  win_rate DECIMAL(10, 4),
  profit_factor DECIMAL(10, 4),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (strategy_id) REFERENCES strategies(id) ON DELETE CASCADE,
  INDEX idx_strategy_period (strategy_id, period_start, period_end)
) ENGINE=InnoDB;