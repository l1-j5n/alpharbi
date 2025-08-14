<template>
  <div class="position-calculator">
    <el-row :gutter="20">
      <el-col :span="12">
        <el-card title="账户信息">
          <div class="account-info">
            <div class="info-item">
              <span class="label">总资产:</span>
              <span class="value">${{ formatNumber(accountInfo.totalBalance) }}</span>
            </div>
            <div class="info-item">
              <span class="label">可用余额:</span>
              <span class="value">${{ formatNumber(accountInfo.availableBalance) }}</span>
            </div>
            <div class="info-item">
              <span class="label">已用保证金:</span>
              <span class="value">${{ formatNumber(accountInfo.usedMargin) }}</span>
            </div>
            <div class="info-item">
              <span class="label">保证金比例:</span>
              <span class="value" :class="getMarginRatioClass()">
                {{ formatPercent(accountInfo.marginRatio) }}
              </span>
            </div>
          </div>
        </el-card>
      </el-col>
      
      <el-col :span="12">
        <el-card title="仓位计算">
          <div class="position-calc" v-if="calculation">
            <div class="calc-item">
              <span class="label">可用保证金:</span>
              <span class="value">${{ formatNumber(calculation.availableMargin) }}</span>
            </div>
            <div class="calc-item">
              <span class="label">所需保证金:</span>
              <span class="value">${{ formatNumber(calculation.requiredMargin) }}</span>
            </div>
            <div class="calc-item">
              <span class="label">最大开仓数量:</span>
              <span class="value">{{ formatNumber(calculation.maxQuantity) }}</span>
            </div>
            <div class="calc-item">
              <span class="label">预估利润:</span>
              <span class="value profit">+${{ formatNumber(calculation.estimatedProfit) }}</span>
            </div>
            <div class="calc-item">
              <span class="label">预估风险:</span>
              <span class="value loss">-${{ formatNumber(calculation.estimatedLoss) }}</span>
            </div>
            <div class="calc-item" v-if="calculation.liquidationPrice">
              <span class="label">强平价格:</span>
              <span class="value">${{ formatNumber(calculation.liquidationPrice) }}</span>
            </div>
          </div>
          
          <div class="calc-controls">
            <el-button type="primary" @click="calculatePosition" :loading="calculating">
              重新计算
            </el-button>
            <el-button @click="refreshAccount" :loading="refreshing">
              刷新账户
            </el-button>
          </div>
        </el-card>
      </el-col>
    </el-row>
    
    <!-- 风险提示 -->
    <el-alert
      v-if="riskWarning"
      :title="riskWarning"
      type="warning"
      :closable="false"
      style="margin-top: 20px"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import type { StrategyConfig, PositionCalculation } from '@/types/strategy'
import { formatNumber, formatPercent } from '@/utils/format'

interface Props {
  strategy: Partial<StrategyConfig>
}

const props = defineProps<Props>()

const calculating = ref(false)
const refreshing = ref(false)

// 账户信息
const accountInfo = ref({
  totalBalance: 10000,
  availableBalance: 8500,
  usedMargin: 1500,
  marginRatio: 15
})

// 仓位计算结果
const calculation = ref<PositionCalculation | null>(null)

// 风险警告
const riskWarning = computed(() => {
  if (!calculation.value) return ''
  
  if (calculation.value.marginRatio > 80) {
    return '警告: 保证金使用率过高，存在强制平仓风险!'
  }
  
  if (calculation.value.estimatedLoss > accountInfo.value.availableBalance * 0.1) {
    return '警告: 预估损失超过可用余额的10%，请调整策略参数!'
  }
  
  return ''
})

// 计算仓位
const calculatePosition = async () => {
  if (!props.strategy.params) return
  
  calculating.value = true
  try {
    // 模拟计算延迟
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    const params = props.strategy.params as any
    const marginRatio = params.marginRatio || 50
    const maxOrderSize = params.maxOrderSize || 1000
    
    // 计算可用保证金
    const availableMargin = accountInfo.value.availableBalance
    
    // 计算所需保证金
    const requiredMargin = maxOrderSize * (marginRatio / 100)
    
    // 计算最大开仓数量
    const maxQuantity = Math.floor(availableMargin / (marginRatio / 100))
    
    // 预估利润和损失 (示例计算)
    const estimatedProfit = maxOrderSize * 0.02 // 2% 利润
    const estimatedLoss = maxOrderSize * 0.01   // 1% 风险
    
    calculation.value = {
      availableMargin,
      requiredMargin,
      maxQuantity: Math.min(maxQuantity, maxOrderSize),
      estimatedProfit,
      estimatedLoss,
      marginRatio: (requiredMargin / availableMargin) * 100,
      liquidationPrice: props.strategy.type === 'futures_hedge' ? 45000 : undefined
    }
  } catch (error) {
    console.error('计算仓位失败:', error)
  } finally {
    calculating.value = false
  }
}

// 刷新账户信息
const refreshAccount = async () => {
  refreshing.value = true
  try {
    // TODO: 调用API获取实时账户信息
    await new Promise(resolve => setTimeout(resolve, 800))
    
    // 模拟更新数据
    accountInfo.value = {
      totalBalance: 10500,
      availableBalance: 9000,
      usedMargin: 1500,
      marginRatio: 14.3
    }
  } catch (error) {
    console.error('刷新账户失败:', error)
  } finally {
    refreshing.value = false
  }
}

// 获取保证金比例样式类
const getMarginRatioClass = () => {
  const ratio = accountInfo.value.marginRatio
  if (ratio > 80) return 'danger'
  if (ratio > 60) return 'warning'
  return 'safe'
}

// 监听策略参数变化，自动重新计算
watch(
  () => props.strategy.params,
  () => {
    if (props.strategy.params) {
      calculatePosition()
    }
  },
  { deep: true }
)

onMounted(() => {
  calculatePosition()
})
</script>

<style lang="scss" scoped>
.position-calculator {
  .account-info,
  .position-calc {
    .info-item,
    .calc-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
      
      &:last-child {
        border-bottom: none;
      }
      
      .label {
        color: #666;
        font-size: 14px;
      }
      
      .value {
        font-weight: 500;
        font-size: 14px;
        
        &.profit {
          color: #67c23a;
        }
        
        &.loss {
          color: #f56c6c;
        }
        
        &.safe {
          color: #67c23a;
        }
        
        &.warning {
          color: #e6a23c;
        }
        
        &.danger {
          color: #f56c6c;
        }
      }
    }
  }
  
  .calc-controls {
    margin-top: 20px;
    text-align: center;
    
    .el-button {
      margin: 0 5px;
    }
  }
}
</style>
