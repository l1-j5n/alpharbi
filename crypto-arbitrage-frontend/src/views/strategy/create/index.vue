<template>
  <div class="strategy-create">
    <div class="page-header">
      <h1>创建套利策略</h1>
      <div class="header-actions">
        <el-button @click="$router.back()">返回</el-button>
        <el-button type="primary" @click="saveStrategy" :loading="saving">
          保存策略
        </el-button>
      </div>
    </div>

    <el-card class="strategy-form">
      <el-form ref="formRef" :model="strategy" :rules="rules" label-width="120px">
        <!-- 基础信息 -->
        <el-form-item label="策略名称" prop="name">
          <el-input v-model="strategy.name" placeholder="请输入策略名称" />
        </el-form-item>

        <el-form-item label="策略类型" prop="type">
          <el-select v-model="strategy.type" @change="onStrategyTypeChange" style="width: 100%">
            <el-option label="跨交易所套利" value="cross_exchange" />
            <el-option label="三角套利" value="triangular" />
            <el-option label="期货对冲套利" value="futures_hedge" />
            <el-option label="跳空对冲套利" value="gap_arbitrage" />
          </el-select>
        </el-form-item>

        <el-form-item label="描述">
          <el-input v-model="strategy.description" type="textarea" :rows="3" />
        </el-form-item>

        <!-- 策略参数配置 -->
        <el-divider content-position="left">策略参数配置</el-divider>
        
        <!-- 跨交易所套利参数 -->
        <template v-if="strategy.type === 'cross_exchange'">
          <CrossExchangeConfig v-model="strategy.params" />
        </template>

        <!-- 三角套利参数 -->
        <template v-if="strategy.type === 'triangular'">
          <TriangularConfig v-model="strategy.params" />
        </template>

        <!-- 期货对冲套利参数 -->
        <template v-if="strategy.type === 'futures_hedge'">
          <FuturesHedgeConfig v-model="strategy.params" />
        </template>

        <!-- 跳空对冲套利参数 -->
        <template v-if="strategy.type === 'gap_arbitrage'">
          <GapArbitrageConfig v-model="strategy.params" />
        </template>

        <!-- 开仓条件 -->
        <el-divider content-position="left">开仓条件</el-divider>
        <OpenConditionsConfig v-model="strategy.openConditions" />

        <!-- 平仓条件 -->
        <el-divider content-position="left">平仓条件</el-divider>
        <CloseConditionsConfig v-model="strategy.closeConditions" />

        <!-- 风险管理 -->
        <el-divider content-position="left">风险管理</el-divider>
        <RiskControlConfig v-model="strategy.risk" />

        <!-- 实时计算显示 -->
        <el-divider content-position="left">仓位计算</el-divider>
        <PositionCalculator :strategy="strategy" />
      </el-form>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import type { StrategyConfig, ArbitrageType } from '@/types/strategy'
import CrossExchangeConfig from '@/components/strategy/CrossExchangeConfig.vue'
import TriangularConfig from '@/components/strategy/TriangularConfig.vue'
import FuturesHedgeConfig from '@/components/strategy/FuturesHedgeConfig.vue'
import GapArbitrageConfig from '@/components/strategy/GapArbitrageConfig.vue'
import OpenConditionsConfig from '@/components/strategy/OpenConditionsConfig.vue'
import CloseConditionsConfig from '@/components/strategy/CloseConditionsConfig.vue'
import RiskControlConfig from '@/components/strategy/RiskControlConfig.vue'
import PositionCalculator from '@/components/strategy/PositionCalculator.vue'

const router = useRouter()
const formRef = ref()
const saving = ref(false)

// 策略配置
const strategy = reactive<Partial<StrategyConfig>>({
  name: '',
  type: 'cross_exchange',
  description: '',
  enabled: true,
  params: {},
  risk: {
    maxDrawdown: 5,
    maxPositionSize: 10000,
    dailyLossLimit: 1000,
    maxOpenOrders: 10,
    stopOnError: true,
    alertThreshold: 2,
    marginCallLevel: 80,
    liquidationLevel: 90
  },
  openConditions: [],
  closeConditions: []
})

// 表单验证规则
const rules = {
  name: [
    { required: true, message: '请输入策略名称', trigger: 'blur' }
  ],
  type: [
    { required: true, message: '请选择策略类型', trigger: 'change' }
  ]
}

// 策略类型变化处理
const onStrategyTypeChange = (type: ArbitrageType) => {
  // 重置参数配置
  strategy.params = {}
  
  // 设置默认参数
  switch (type) {
    case 'cross_exchange':
      strategy.params = {
        exchanges: ['binance', 'huobi'],
        symbol: 'BTC/USDT',
        minSpread: 0.1,
        maxSpread: 5,
        minVolume: 1,
        maxOrderSize: 1000,
        marginRatio: 50,
        slippage: 0.1
      }
      break
    case 'triangular':
      strategy.params = {
        exchange: 'binance',
        baseAsset: 'BTC',
        quoteAsset: 'USDT',
        intermediateAsset: 'ETH',
        minProfit: 0.1,
        maxOrderSize: 1000,
        marginRatio: 50
      }
      break
    // ... 其他策略类型的默认参数
  }
}

// 保存策略
const saveStrategy = async () => {
  try {
    await formRef.value.validate()
    saving.value = true
    
    // TODO: 调用API保存策略
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    ElMessage.success('策略保存成功')
    router.push('/strategy/list')
  } catch (error) {
    ElMessage.error('策略保存失败')
  } finally {
    saving.value = false
  }
}

// 初始化默认参数
onStrategyTypeChange(strategy.type as ArbitrageType)
</script>

<style lang="scss" scoped>
.strategy-create {
  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
    
    h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 500;
    }
  }
  
  .strategy-form {
    .el-divider {
      margin: 30px 0 20px;
      
      :deep(.el-divider__text) {
        font-size: 16px;
        font-weight: 500;
        color: #409eff;
      }
    }
  }
}
</style>
