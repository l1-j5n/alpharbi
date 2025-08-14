<template>
  <div class="monitor-overview">
    <!-- 总览卡片 -->
    <el-row :gutter="20" class="overview-cards">
      <el-col :span="6">
        <el-card class="overview-card profit">
          <div class="card-content">
            <div class="card-icon">
              <el-icon><TrendCharts /></el-icon>
            </div>
            <div class="card-info">
              <div class="card-value">+${{ formatNumber(overview.totalProfit) }}</div>
              <div class="card-label">总盈利</div>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :span="6">
        <el-card class="overview-card">
          <div class="card-content">
            <div class="card-icon">
              <el-icon><Money /></el-icon>
            </div>
            <div class="card-info">
              <div class="card-value">${{ formatNumber(overview.totalBalance) }}</div>
              <div class="card-label">总资产</div>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :span="6">
        <el-card class="overview-card">
          <div class="card-content">
            <div class="card-icon">
              <el-icon><Position /></el-icon>
            </div>
            <div class="card-info">
              <div class="card-value">{{ overview.activeStrategies }}</div>
              <div class="card-label">活跃策略</div>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :span="6">
        <el-card class="overview-card">
          <div class="card-content">
            <div class="card-icon">
              <el-icon><Warning /></el-icon>
            </div>
            <div class="card-info">
              <div class="card-value" :class="{ 'danger': overview.riskLevel > 70 }">
                {{ overview.riskLevel }}%
              </div>
              <div class="card-label">风险等级</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 图表区域 -->
    <el-row :gutter="20" class="charts-section">
      <el-col :span="16">
        <el-card title="收益曲线">
          <ProfitChart :data="profitChartData" />
        </el-card>
      </el-col>
      
      <el-col :span="8">
        <el-card title="资产分布">
          <AssetDistributionChart :data="assetDistribution" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 策略状态表格 -->
    <el-card title="策略状态" class="strategy-status">
      <el-table :data="strategies" style="width: 100%">
        <el-table-column prop="name" label="策略名称" />
        <el-table-column prop="type" label="类型">
          <template #default="{ row }">
            <el-tag>{{ getStrategyTypeName(row.type) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">
              {{ getStatusName(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="profit" label="今日盈亏">
          <template #default="{ row }">
            <span :class="{ 'profit': row.profit > 0, 'loss': row.profit < 0 }">
              {{ row.profit > 0 ? '+' : '' }}${{ formatNumber(row.profit) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="riskLevel" label="风险等级">
          <template #default="{ row }">
            <el-progress
              :percentage="row.riskLevel"
              :color="getRiskColor(row.riskLevel)"
              :show-text="false"
              style="width: 80px"
            />
            <span style="margin-left: 10px">{{ row.riskLevel }}%</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120">
          <template #default="{ row }">
            <el-button
              size="small"
              :type="row.status === 'running' ? 'danger' : 'primary'"
              @click="toggleStrategy(row)"
            >
              {{ row.status === 'running' ? '停止' : '启动' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 实时警报 -->
    <el-card title="实时警报" class="alerts-section">
      <div class="alerts-list">
        <div
          v-for="alert in alerts"
          :key="alert.id"
          class="alert-item"
          :class="alert.level"
        >
          <div class="alert-icon">
            <el-icon>
              <Warning v-if="alert.level === 'warning'" />
              <CircleClose v-if="alert.level === 'error'" />
              <InfoFilled v-if="alert.level === 'info'" />
            </el-icon>
          </div>
          <div class="alert-content">
            <div class="alert-message">{{ alert.message }}</div>
            <div class="alert-time">{{ formatTime(alert.timestamp) }}</div>
          </div>
          <div class="alert-actions">
            <el-button size="small" text @click="markAsRead(alert.id)">
              标记已读
            </el-button>
          </div>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { formatNumber, formatTime } from '@/utils/format'
import ProfitChart from '@/components/charts/ProfitChart.vue'
import AssetDistributionChart from '@/components/charts/AssetDistributionChart.vue'

// 总览数据
const overview = ref({
  totalProfit: 2350.75,
  totalBalance: 125600.50,
  activeStrategies: 8,
  riskLevel: 35
})

// 收益图表数据
const profitChartData = ref([
  { time: '09:00', profit: 100 },
  { time: '10:00', profit: 250 },
  { time: '11:00', profit: 180 },
  { time: '12:00', profit: 320 },
  { time: '13:00', profit: 450 },
  { time: '14:00', profit: 380 },
  { time: '15:00', profit: 520 }
])

// 资产分布数据
const assetDistribution = ref([
  { name: 'BTC', value: 45000 },
  { name: 'ETH', value: 32000 },
  { name: 'USDT', value: 28000 },
  { name: 'BNB', value: 15000 },
  { name: '其他', value: 5600 }
])

// 策略状态数据
const strategies = ref([
  {
    id: '1',
    name: 'BTC跨所套利',
    type: 'cross_exchange',
    status: 'running',
    profit: 125.50,
    riskLevel: 25
  },
  {
    id: '2',
    name: 'ETH三角套利',
    type: 'triangular',
    status: 'running',
    profit: -32.20,
    riskLevel: 45
  },
  {
    id: '3',
    name: 'BTC期货对冲',
    type: 'futures_hedge',
    status: 'paused',
    profit: 0,
    riskLevel: 0
  }
])

// 警报数据
const alerts = ref([
  {
    id: '1',
    level: 'warning',
    message: 'BTC跨所套利策略保证金使用率达到85%',
    timestamp: Date.now() - 300000
  },
  {
    id: '2',
    level: 'error',
    message: '火币交易所连接异常',
    timestamp: Date.now() - 600000
  },
  {
    id: '3',
    level: 'info',
    message: '发现新的套利机会: BTC价差1.2%',
    timestamp: Date.now() - 900000
  }
])

// WebSocket连接
let ws: WebSocket | null = null

// 策略类型名称映射
const getStrategyTypeName = (type: string) => {
  const typeMap: Record<string, string> = {
    cross_exchange: '跨交易所套利',
    triangular: '三角套利',
    futures_hedge: '期货对冲套利',
    gap_arbitrage: '跳空对冲套利'
  }
  return typeMap[type] || type
}

// 状态类型映射
const getStatusType = (status: string) => {
  const statusMap: Record<string, string> = {
    running: 'success',
    paused: 'warning',
    stopped: 'info',
    error: 'danger'
  }
  return statusMap[status] || 'info'
}

// 状态名称映射
const getStatusName = (status: string) => {
  const statusMap: Record<string, string> = {
    running: '运行中',
    paused: '暂停',
    stopped: '已停止',
    error: '错误'
  }
  return statusMap[status] || status
}

// 风险等级颜色
const getRiskColor = (level: number) => {
  if (level < 30) return '#67c23a'
  if (level < 70) return '#e6a23c'
  return '#f56c6c'
}

// 切换策略状态
const toggleStrategy = (strategy: any) => {
  if (strategy.status === 'running') {
    strategy.status = 'paused'
  } else {
    strategy.status = 'running'
  }
}

// 标记警报为已读
const markAsRead = (alertId: string) => {
  const index = alerts.value.findIndex(alert => alert.id === alertId)
  if (index > -1) {
    alerts.value.splice(index, 1)
  }
}

// 初始化WebSocket连接
const initWebSocket = () => {
  ws = new WebSocket('ws://localhost:3000/ws')
  
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data)
    
    switch (data.type) {
      case 'account_update':
        overview.value = { ...overview.value, ...data.data }
        break
      case 'strategy_update':
        updateStrategyData(data.data)
        break
      case 'alert':
        alerts.value.unshift(data.data)
        break
    }
  }
}

// 更新策略数据
const updateStrategyData = (data: any) => {
  const index = strategies.value.findIndex(s => s.id === data.id)
  if (index > -1) {
    strategies.value[index] = { ...strategies.value[index], ...data }
  }
}

onMounted(() => {
  initWebSocket()
})

onUnmounted(() => {
  if (ws) {
    ws.close()
  }
})
</script>

<style lang="scss" scoped>
.monitor-overview {
  .overview-cards {
    margin-bottom: 20px;
    
    .overview-card {
      .card-content {
        display: flex;
        align-items: center;
        
        .card-icon {
          font-size: 40px;
          color: #409eff;
          margin-right: 16px;
        }
        
        .card-info {
          .card-value {
            font-size: 24px;
            font-weight: bold;
            line-height: 1;
          }
          
          .card-label {
            font-size: 14px;
            color: #666;
            margin-top: 4px;
          }
        }
      }
      
      &.profit {
        .card-icon {
          color: #67c23a;
        }
        
        .card-value {
          color: #67c23a;
        }
      }
    }
  }
  
  .charts-section {
    margin-bottom: 20px;
  }
  
  .strategy-status {
    margin-bottom: 20px;
    
    .profit {
      color: #67c23a;
    }
    
    .loss {
      color: #f56c6c;
    }
  }
  
  .alerts-section {
    .alerts-list {
      .alert-item {
        display: flex;
        align-items: center;
        padding: 12px;
        border-radius: 8px;
        margin-bottom: 8px;
        
        &.warning {
          background-color: #fdf6ec;
          border-left: 4px solid #e6a23c;
        }
        
        &.error {
          background-color: #fef0f0;
          border-left: 4px solid #f56c6c;
        }
        
        &.info {
          background-color: #f4f4f5;
          border-left: 4px solid #909399;
        }
        
        .alert-icon {
          margin-right: 12px;
          font-size: 20px;
        }
        
        .alert-content {
          flex: 1;
          
          .alert-message {
            font-size: 14px;
            line-height: 1.4;
          }
          
          .alert-time {
            font-size: 12px;
            color: #999;
            margin-top: 4px;
          }
        }
        
        .alert-actions {
          margin-left: 12px;
        }
      }
    }
  }
}
</style>
