<template>
  <div ref="chartContainer" class="price-comparison-chart"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import * as echarts from 'echarts'

interface Props {
  symbol: string
  exchanges: string[]
  timeframe: string
  height: number
}

const props = defineProps<Props>()

const chartContainer = ref<HTMLElement>()
let chart: echarts.ECharts | null = null

// 模拟价格数据
const generatePriceData = (exchange: string, basePrice: number) => {
  const data = []
  const now = Date.now()
  
  for (let i = 0; i < 100; i++) {
    const time = now - (100 - i) * 60000 // 每分钟一个数据点
    const volatility = 0.002 // 2% 波动率
    const change = (Math.random() - 0.5) * volatility
    const price = basePrice * (1 + change * i * 0.1)
    
    data.push([time, price.toFixed(2)])
  }
  
  return data
}

// 创建图表
const createChart = () => {
  if (!chartContainer.value) return
  
  if (chart) {
    chart.dispose()
  }
  
  chart = echarts.init(chartContainer.value)
  
  // 为不同交易所生成数据
  const series = props.exchanges.map((exchange, index) => {
    const basePrice = 43500 + index * 10 // 不同交易所的基础价格略有差异
    const data = generatePriceData(exchange, basePrice)
    
    return {
      name: exchange,
      type: 'line',
      data: data,
      smooth: true,
      lineStyle: {
        width: 2
      },
      areaStyle: {
        opacity: 0.1
      }
    }
  })
  
  const option = {
    title: {
      text: `${props.symbol} 价格对比`,
      left: 'center',
      textStyle: {
        fontSize: 16,
        fontWeight: 'normal'
      }
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      },
      formatter: (params: any) => {
        let html = `<div style="font-size: 14px; margin-bottom: 8px;">
          ${new Date(params[0].value[0]).toLocaleTimeString()}
        </div>`
        
        params.forEach((param: any) => {
          const color = param.color
          const exchange = param.seriesName
          const price = param.value[1]
          
          html += `
            <div style="display: flex; align-items: center; margin-bottom: 4px;">
              <span style="display: inline-block; width: 10px; height: 10px; 
                          background-color: ${color}; border-radius: 50%; margin-right: 8px;">
              </span>
              <span style="margin-right: 8px;">${exchange}:</span>
              <span style="font-weight: bold;">$${price}</span>
            </div>
          `
        })
        
        return html
      }
    },
    legend: {
      bottom: 10,
      data: props.exchanges
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      containLabel: true
    },
    xAxis: {
      type: 'time',
      axisLine: {
        lineStyle: {
          color: '#ccc'
        }
      },
      axisTick: {
        lineStyle: {
          color: '#ccc'
        }
      },
      axisLabel: {
        color: '#666',
        formatter: (value: number) => {
          return new Date(value).toLocaleTimeString([], { 
            hour: '2-digit', 
            minute: '2-digit' 
          })
        }
      }
    },
    yAxis: {
      type: 'value',
      scale: true,
      axisLine: {
        lineStyle: {
          color: '#ccc'
        }
      },
      axisTick: {
        lineStyle: {
          color: '#ccc'
        }
      },
      axisLabel: {
        color: '#666',
        formatter: (value: number) => `$${value.toFixed(0)}`
      },
      splitLine: {
        lineStyle: {
          color: '#f0f0f0'
        }
      }
    },
    series: series,
    color: ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de']
  }
  
  chart.setOption(option)
  
  // 响应式调整
  const resizeHandler = () => chart?.resize()
  window.addEventListener('resize', resizeHandler)
  
  // 清理函数
  return () => {
    window.removeEventListener('resize', resizeHandler)
  }
}

// 监听props变化
watch([() => props.symbol, () => props.exchanges, () => props.timeframe], () => {
  createChart()
}, { deep: true })

onMounted(() => {
  createChart()
})
</script>

<style lang="scss" scoped>
.price-comparison-chart {
  width: 100%;
  height: 100%;
}
</style>
