<template>
  <div class="market-overview">
    <!-- TradingView 图表区域 -->
    <el-row :gutter="20">
      <el-col :span="16">
        <el-card title="K线图表">
          <div class="chart-controls">
            <el-select v-model="selectedSymbol" @change="onSymbolChange" style="width: 200px">
              <el-option
                v-for="symbol in symbols"
                :key="symbol.value"
                :label="symbol.label"
                :value="symbol.value"
              />
            </el-select>
            
            <el-select v-model="timeframe" @change="onTimeframeChange" style="width: 120px; margin-left: 10px">
              <el-option label="1分钟" value="1m" />
              <el-option label="5分钟" value="5m" />
              <el-option label="15分钟" value="15m" />
              <el-option label="1小时" value="1h" />
              <el-option label="4小时" value="4h" />
              <el-option label="1日" value="1d" />
            </el-select>
            
            <el-button-group style="margin-left: 20px">
              <el-button 
                :type="chartType === 'single' ? 'primary' : 'default'"
                @click="chartType = 'single'"
              >
                单一市场
              </el-button>
              <el-button 
                :type="chartType === 'comparison' ? 'primary' : 'default'"
                @click="chartType = 'comparison'"
              >
                价格对比
              </el-button>
            </el-button-group>
          </div>
          
          <!-- 单一市场图表 -->
          <div v-if="chartType === 'single'" class="chart-container">
            <TradingViewWidget
              :symbol="getFullSymbol(selectedSymbol, selectedExchange)"
              :interval="timeframe"
              :height="500"
            />
          </div>
          
          <!-- 价格对比图表 -->
          <div v-if="chartType === 'comparison'" class="chart-container">
            <PriceComparisonChart
              :symbol="selectedSymbol"
              :exchanges="comparisonExchanges"
              :timeframe="timeframe"
              :height="500"
            />
          </div>
        </el-card>
      </el-col>
      
      <el-col :span="8">
        <el-card title="市场深度">
          <OrderBookChart :symbol="selectedSymbol" :exchange="selectedExchange" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 多币种对比 -->
    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="24">
        <el-card title="多币种对比">
          <div class="multi-chart-container">
            <el-row :gutter="10">
              <el-col :span="8" v-for="symbol in watchList" :key="symbol">
                <div class="mini-chart">
                  <div class="mini-chart-header">
                    <span class="symbol">{{ symbol }}</span>
                    <span class="price" :class="getPriceChangeClass(symbol)">
                      ${{ formatNumber(getPriceData(symbol).price) }}
                    </span>
                  </div>
                  <TradingViewWidget
                    :symbol="getFullSymbol(symbol, 'BINANCE')"
                    :interval="timeframe"
                    :height="200"
                    :hide-top-toolbar="true"
                    :hide-legend="true"
                  />
                </div>
              </el-col>
            </el-row>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 套利机会监控 -->
    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="24">
        <el-card title="套利机会">
          <el-table :data="arbitrageOpportunities" style="width: 100%">
            <el-table-column prop="symbol" label="交易对" width="120" />
            <el-table-column prop="type" label="类型" width="120">
              <template #default="{ row }">
                <el-tag>{{ getArbitrageTypeName(row.type) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="buyExchange" label="买入交易所" width="120" />
            <el-table-column prop="sellExchange" label="卖出交易所" width="120" />
            <el-table-column prop="buyPrice" label="买入价格" width="120">
              <template #default="{ row }">
                ${{ formatNumber(row.buyPrice) }}
              </template>
            </el-table-column>
            <el-table-column prop="sellPrice" label="卖出价格" width="120">
              <template #default="{ row }">
                ${{ formatNumber(row.sellPrice) }}
              </template>
            </el-table-column>
            <el-table-column prop="spreadPercent" label="价差" width="100">
              <template #default="{ row }">
                <span class="profit">{{ formatPercent(row.spreadPercent) }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="estimatedProfit" label="预估利润" width="120">
              <template #default="{ row }">
                <span class="profit">+${{ formatNumber(row.estimatedProfit) }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="confidence" label="置信度" width="100">
              <template #default="{ row }">
                <el-progress
                  :percentage="row.confidence"
                  :show-text="false"
                  :color="getConfidenceColor(row.confidence)"
                />
              </template>
            </el-table-column>
            <el-table-column label="操作" width="120">
              <template #default="{ row }">
                <el-button size="small" type="primary" @click="executeArbitrage(row)">
                  执行套利
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { formatNumber, formatPercent } from '@/utils/format'
import TradingViewWidget from '@/components/charts/TradingViewWidget.vue'
import PriceComparisonChart from '@/components/charts/PriceComparisonChart.vue'
import OrderBookChart from '@/components/charts/OrderBookChart.vue'

// 选择的交易对和时间周期
const selectedSymbol = ref('BTCUSDT')
const selectedExchange = ref('BINANCE')
const timeframe = ref('15m')
const chartType = ref('single')

// 可选交易对
const symbols = ref([
  { label: 'BTC/USDT', value: 'BTCUSDT' },
  { label: 'ETH/USDT', value: 'ETHUSDT' },
  { label: 'BNB/USDT', value: 'BNBUSDT' },
  { label: 'ADA/USDT', value: 'ADAUSDT' },
  { label: 'SOL/USDT', value: 'SOLUSDT' }
])

// 对比交易所
const comparisonExchanges = ref(['BINANCE', 'HUOBI', 'MEXC'])

// 关注列表
const watchList = ref(['BTCUSDT', 'ETHUSDT', 'BNBUSDT'])

// 套利机会数据
const arbitrageOpportunities = ref([
  {
    id: '1',
    symbol: 'BTCUSDT',
    type: 'cross_exchange',
    buyExchange: '火币',
    sellExchange: '币安',
    buyPrice: 43250.50,
    sellPrice: 43789.20,
    spreadPercent: 1.25,
    estimatedProfit: 538.70,
    confidence: 85
  },
  {
    id: '2',
    symbol: 'ETHUSDT',
    type: 'cross_exchange',
    buyExchange: '抹茶',
    sellExchange: '币安',
    buyPrice: 2650.30,
    sellPrice: 2682.15,
    spreadPercent: 1.20,
    estimatedProfit: 318.50,
    confidence: 78
  }
])

// 价格数据缓存
const priceData = ref<Record<string, any>>({
  BTCUSDT: { price: 43520.80, change: 2.34 },
  ETHUSDT: { price: 2666.45, change: -1.23 },
  BNBUSDT: { price: 312.56, change: 0.89 }
})

// 获取完整交易对符号
const getFullSymbol = (symbol: string, exchange: string) => {
  return `${exchange}:${symbol}`
}

// 获取价格变化样式类
const getPriceChangeClass = (symbol: string) => {
  const change = priceData.value[symbol]?.change || 0
  return change > 0 ? 'profit' : change < 0 ? 'loss' : ''
}

// 获取价格数据
const getPriceData = (symbol: string) => {
  return priceData.value[symbol] || { price: 0, change: 0 }
}

// 获取套利类型名称
const getArbitrageTypeName = (type: string) => {
  const typeMap: Record<string, string> = {
    cross_exchange: '跨交易所',
    triangular: '三角套利',
    futures_hedge: '期货对冲'
  }
  return typeMap[type] || type
}

// 获取置信度颜色
const getConfidenceColor = (confidence: number) => {
  if (confidence > 80) return '#67c23a'
  if (confidence > 60) return '#e6a23c'
  return '#f56c6c'
}

// 交易对变化处理
const onSymbolChange = (symbol: string) => {
  console.log('切换交易对:', symbol)
  // TODO: 更新图表数据
}

// 时间周期变化处理
const onTimeframeChange = (tf: string) => {
  console.log('切换时间周期:', tf)
  // TODO: 更新图表数据
}

// 执行套利
const executeArbitrage = (opportunity: any) => {
  console.log('执行套利:', opportunity)
  // TODO: 调用API执行套利策略
}

onMounted(() => {
  // 初始化图表数据
  console.log('市场行情页面初始化')
})
</script>

<style lang="scss" scoped>
.market-overview {
  .chart-controls {
    display: flex;
    align-items: center;
    margin-bottom: 20px;
    padding-bottom: 15px;
    border-bottom: 1px solid #ebeef5;
  }
  
  .chart-container {
    width: 100%;
    height: 500px;
  }
  
  .multi-chart-container {
    .mini-chart {
      border: 1px solid #ebeef5;
      border-radius: 8px;
      padding: 10px;
      
      .mini-chart-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
        
        .symbol {
          font-weight: bold;
          font-size: 14px;
        }
        
        .price {
          font-weight: bold;
          
          &.profit {
            color: #67c23a;
          }
          
          &.loss {
            color: #f56c6c;
          }
        }
      }
    }
  }
  
  .profit {
    color: #67c23a;
  }
  
  .loss {
    color: #f56c6c;
  }
}
</style>
