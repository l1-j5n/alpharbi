// 套利策略类型
export type ArbitrageType = 
  | 'cross_exchange'      // 跨交易所套利
  | 'triangular'         // 三角套利
  | 'futures_hedge'      // 期货合约对冲套利
  | 'gap_arbitrage'      // 跳空对冲套利
  | 'statistical'        // 统计套利
  | 'market_making'      // 做市策略

export type StrategyStatus = 'draft' | 'testing' | 'running' | 'stopped' | 'error' | 'paused'

// 跨交易所套利参数
export interface CrossExchangeParams {
  exchanges: string[]           // 交易所列表
  symbol: string               // 交易对
  minSpread: number           // 最小价差 (%)
  maxSpread: number           // 最大价差 (%)
  minVolume: number           // 最小交易量
  maxOrderSize: number        // 最大订单大小
  marginRatio: number         // 保证金使用比例
  slippage: number           // 滑点容忍度
}

// 三角套利参数
export interface TriangularParams {
  exchange: string            // 交易所
  baseAsset: string          // 基础资产 (如 BTC)
  quoteAsset: string         // 报价资产 (如 USDT)
  intermediateAsset: string   // 中间资产 (如 ETH)
  minProfit: number          // 最小利润率 (%)
  maxOrderSize: number       // 最大订单大小
  marginRatio: number        // 保证金使用比例
}

// 期货对冲套利参数
export interface FuturesHedgeParams {
  spotExchange: string       // 现货交易所
  futuresExchange: string    // 期货交易所
  symbol: string            // 交易对
  contractType: string      // 合约类型 (weekly, monthly, quarterly)
  minBasis: number          // 最小基差 (%)
  maxBasis: number          // 最大基差 (%)
  leverage: number          // 杠杆倍数
  marginRatio: number       // 保证金使用比例
  hedgeRatio: number        // 对冲比例
}

// 跳空对冲套利参数
export interface GapArbitrageParams {
  exchanges: string[]        // 交易所列表
  symbol: string            // 交易对
  gapThreshold: number      // 跳空阈值 (%)
  timeWindow: number        // 时间窗口 (秒)
  maxHoldTime: number       // 最大持仓时间 (分钟)
  stopLoss: number          // 止损比例 (%)
  takeProfit: number        // 止盈比例 (%)
  marginRatio: number       // 保证金使用比例
}

// 风险控制参数
export interface RiskControl {
  maxDrawdown: number           // 最大回撤 (%)
  maxPositionSize: number       // 最大仓位大小
  dailyLossLimit: number        // 日损失限额
  maxOpenOrders: number         // 最大开放订单数
  stopOnError: boolean          // 错误时停止
  alertThreshold: number        // 警报阈值
  marginCallLevel: number       // 保证金警戒线
  liquidationLevel: number      // 强制平仓线
}

// 开仓条件
export interface OpenCondition {
  type: 'price_diff' | 'volume' | 'time' | 'technical_indicator'
  operator: '>' | '<' | '>=' | '<=' | '==' | '!='
  value: number
  timeframe?: string
  indicator?: string
}

// 平仓条件
export interface CloseCondition {
  type: 'profit_target' | 'stop_loss' | 'time_limit' | 'manual'
  value: number
  unit: 'percent' | 'absolute' | 'minutes'
}

// 策略参数联合类型
export type StrategyParams = 
  | CrossExchangeParams
  | TriangularParams 
  | FuturesHedgeParams
  | GapArbitrageParams

// 完整策略配置
export interface StrategyConfig {
  id: string
  name: string
  description?: string
  type: ArbitrageType
  status: StrategyStatus
  enabled: boolean
  params: StrategyParams
  risk: RiskControl
  openConditions: OpenCondition[]
  closeConditions: CloseCondition[]
  tags?: string[]
  createdBy: string
  createdAt: string
  updatedAt: string
  lastRunAt?: string
  nextRunAt?: string
}

// 策略性能统计
export interface StrategyPerformance {
  totalTrades: number
  winTrades: number
  lossTrades: number
  winRate: number
  totalProfit: number
  totalLoss: number
  netProfit: number
  profitFactor: number
  sharpeRatio: number
  maxDrawdown: number
  avgHoldTime: number
  roi: number
  expectancy: number
}

// 实时计算结果
export interface PositionCalculation {
  availableMargin: number       // 可用保证金
  requiredMargin: number        // 所需保证金
  maxQuantity: number           // 最大开仓数量
  estimatedProfit: number       // 预估利润
  estimatedLoss: number         // 预估损失
  marginRatio: number           // 保证金比例
  liquidationPrice?: number     // 强制平仓价格
}

// 套利机会
export interface ArbitrageOpportunity {
  id: string
  type: ArbitrageType
  symbol: string
  exchanges: string[]
  spread: number
  spreadPercent: number
  volume: number
  estimatedProfit: number
  confidence: number
  expiresAt: number
  metadata: any
}
