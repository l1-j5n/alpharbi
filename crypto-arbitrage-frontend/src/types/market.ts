export interface MarketData {
  symbol: string
  exchange: string
  price: number
  bid: number
  ask: number
  spread: number
  spreadPercent: number
  change24h: number
  changePercent24h: number
  volume24h: number
  quoteVolume24h: number
  high24h: number
  low24h: number
  open24h: number
  openTime: number
  closeTime: number
  timestamp: number
  count: number
}

export interface KlineData {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
  quoteVolume: number
  trades: number
  takerBuyVolume: number
  takerBuyQuoteVolume: number
}

export interface OrderBook {
  symbol: string
  exchange: string
  bids: OrderBookLevel[]
  asks: OrderBookLevel[]
  timestamp: number
  lastUpdateId: number
}

export interface OrderBookLevel {
  price: number
  amount: number
  total?: number
  count?: number
}

export interface Ticker {
  symbol: string
  exchange: string
  bid: number
  bidSize: number
  ask: number
  askSize: number
  last: number
  volume: number
  timestamp: number
}

export interface ArbitrageOpportunity {
  id: string
  type: 'cross_exchange' | 'triangular' | 'futures_spot'
  symbol: string
  buyExchange: string
  sellExchange: string
  buyPrice: number
  sellPrice: number
  spread: number
  spreadPercent: number
  estimatedProfit: number
  requiredCapital: number
  roi: number
  volume: number
  confidence: number
  riskScore: number
  expiresAt: number
  timestamp: number
  path?: string[]
  metadata?: any
}

export interface ExchangeInfo {
  id: string
  name: string
  displayName: string
  status: 'online' | 'offline' | 'maintenance' | 'degraded'
  latency: number
  responseTime: number
  uptime: number
  tradingFee: {
    maker: number
    taker: number
  }
  withdrawalFee: Record<string, number>
  depositFee: Record<string, number>
  supportedSymbols: string[]
  supportedCurrencies: string[]
  limits: {
    minOrderSize: Record<string, number>
    maxOrderSize: Record<string, number>
    minOrderValue: Record<string, number>
    maxOrderValue: Record<string, number>
    maxOpenOrders: number
    rateLimit: number
  }
  features: string[]
  lastUpdate: number
}

export interface MarketStats {
  totalVolume24h: number
  totalTrades24h: number
  dominance: Record<string, number>
  marketCap: number
  fearGreedIndex: number
  volatilityIndex: number
  correlations: Record<string, number>
  trending: string[]
  gainers: MarketData[]
  losers: MarketData[]
}

export interface CurrencyInfo {
  symbol: string
  name: string
  rank: number
  price: number
  marketCap: number
  volume24h: number
  circulatingSupply: number
  totalSupply: number
  maxSupply?: number
  ath: number
  athDate: string
  atl: number
  atlDate: string
  roi?: number
}
