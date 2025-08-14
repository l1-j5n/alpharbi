export interface AccountInfo {
  exchange: string
  accountType: 'spot' | 'futures' | 'margin'
  totalBalance: number
  availableBalance: number
  frozenBalance: number
  marginBalance: number
  positionMargin: number
  orderMargin: number
  unrealizedPnl: number
  realizedPnl: number
  totalPnl: number
  riskLevel: number
  marginLevel: number
  maintenanceMargin: number
  assets: Asset[]
  updateTime: number
}

export interface Asset {
  currency: string
  free: number
  locked: number
  freeze: number
  withdrawing: number
  total: number
  usdValue: number
  btcValue: number
  percentage: number
}

export interface Position {
  id: string
  symbol: string
  exchange: string
  accountType: 'spot' | 'futures' | 'margin'
  side: 'long' | 'short'
  positionSide?: 'BOTH' | 'LONG' | 'SHORT'
  size: number
  contracts?: number
  entryPrice: number
  markPrice: number
  lastPrice: number
  liquidationPrice?: number
  bankruptcyPrice?: number
  margin: number
  marginType?: 'isolated' | 'cross'
  leverage: number
  unrealizedPnl: number
  realizedPnl: number
  percentage: number
  roe: number
  fee: number
  funding?: number
  openTime: number
  updateTime: number
}

export interface Order {
  id: string
  clientOrderId: string
  symbol: string
  exchange: string
  type: OrderType
  side: OrderSide
  status: OrderStatus
  price: number
  stopPrice?: number
  amount: number
  filled: number
  remaining: number
  cost: number
  fee: number
  feeCurrency: string
  average?: number
  trades?: OrderTrade[]
  timestamp: number
  datetime: string
  lastTradeTimestamp?: number
  postOnly?: boolean
  reduceOnly?: boolean
  closePosition?: boolean
  timeInForce?: 'GTC' | 'IOC' | 'FOK' | 'GTX'
}

export type OrderType = 
  | 'market'
  | 'limit'
  | 'stop'
  | 'stop_limit'
  | 'trailing_stop'
  | 'take_profit'
  | 'take_profit_limit'

export type OrderSide = 'buy' | 'sell'

export type OrderStatus = 
  | 'pending'
  | 'open'
  | 'partially_filled'
  | 'filled'
  | 'cancelled'
  | 'rejected'
  | 'expired'
  | 'triggered'

export interface OrderTrade {
  id: string
  orderId: string
  symbol: string
  price: number
  amount: number
  fee: number
  feeCurrency: string
  timestamp: number
  side: OrderSide
  isMaker: boolean
}

export interface SystemStatus {
  status: 'healthy' | 'degraded' | 'error' | 'maintenance'
  uptime: number
  startTime: number
  version: string
  services: ServiceStatus[]
  resources: SystemResources
  connections: ConnectionStatus[]
  errors: SystemError[]
  lastCheck: number
}

export interface ServiceStatus {
  name: string
  status: 'running' | 'stopped' | 'error' | 'starting' | 'stopping'
  uptime: number
  responseTime: number
  errorRate: number
  requestCount: number
  lastError?: string
  lastCheck: number
}

export interface SystemResources {
  cpu: {
    usage: number
    cores: number
    temperature?: number
  }
  memory: {
    used: number
    total: number
    percentage: number
  }
  disk: {
    used: number
    total: number
    percentage: number
  }
  network: {
    rx: number
    tx: number
    connections: number
  }
}

export interface ConnectionStatus {
  service: string
  status: 'connected' | 'disconnected' | 'connecting' | 'error'
  latency: number
  lastPing: number
  reconnectCount: number
  errors: number
}

export interface SystemError {
  id: string
  service: string
  level: 'info' | 'warning' | 'error' | 'critical'
  message: string
  stack?: string
  count: number
  firstOccurred: number
  lastOccurred: number
  resolved: boolean
}

export interface Alert {
  id: string
  type: AlertType
  level: AlertLevel
  category: AlertCategory
  title: string
  message: string
  details?: any
  source: string
  count: number
  timestamp: number
  read: boolean
  resolved: boolean
  resolvedAt?: number
  actions?: AlertAction[]
}

export type AlertType = 'info' | 'warning' | 'error' | 'success'
export type AlertLevel = 'low' | 'medium' | 'high' | 'critical'
export type AlertCategory = 
  | 'system'
  | 'strategy'
  | 'market'
  | 'risk'
  | 'account'
  | 'order'
  | 'position'
  | 'network'

export interface AlertAction {
  id: string
  label: string
  action: string
  params?: any
}

export interface RiskMetrics {
  accountRisk: number
  positionRisk: number
  marketRisk: number
  liquidityRisk: number
  overallRisk: number
  var: number  // Value at Risk
  maxDrawdown: number
  sharpeRatio: number
  sortinoRatio: number
  beta: number
  correlation: Record<string, number>
  exposure: Record<string, number>
  concentration: Record<string, number>
}
