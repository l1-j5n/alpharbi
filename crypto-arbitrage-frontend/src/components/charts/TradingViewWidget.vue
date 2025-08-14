<template>
  <div ref="chartContainer" class="tradingview-widget"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'

interface Props {
  symbol: string
  interval?: string
  height?: number
  width?: number
  theme?: 'light' | 'dark'
  hideTopToolbar?: boolean
  hideLegend?: boolean
  allowSymbolChange?: boolean
  saveImage?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  interval: '15m',
  height: 400,
  width: 800,
  theme: 'light',
  hideTopToolbar: false,
  hideLegend: false,
  allowSymbolChange: true,
  saveImage: true
})

const chartContainer = ref<HTMLElement>()
let widget: any = null

// 创建TradingView图表
const createWidget = () => {
  if (!chartContainer.value) return

  // 清理现有widget
  if (widget) {
    widget.remove()
    widget = null
  }

  // 确保TradingView库已加载
  if (typeof (window as any).TradingView === 'undefined') {
    loadTradingViewScript().then(() => {
      initWidget()
    })
  } else {
    initWidget()
  }
}

// 初始化widget
const initWidget = () => {
  if (!chartContainer.value) return

  widget = new (window as any).TradingView.widget({
    width: props.width,
    height: props.height,
    symbol: props.symbol,
    interval: props.interval,
    timezone: 'Asia/Shanghai',
    theme: props.theme,
    style: '1',
    locale: 'zh_CN',
    toolbar_bg: '#f1f3f6',
    enable_publishing: false,
    allow_symbol_change: props.allowSymbolChange,
    save_image: props.saveImage,
    hide_top_toolbar: props.hideTopToolbar,
    hide_legend: props.hideLegend,
    container_id: chartContainer.value,
    studies: [
      'MACD@tv-basicstudies',
      'RSI@tv-basicstudies',
      'Volume@tv-basicstudies'
    ],
    overrides: {
      'paneProperties.background': '#ffffff',
      'paneProperties.vertGridProperties.color': '#f0f0f0',
      'paneProperties.horzGridProperties.color': '#f0f0f0',
      'symbolWatermarkProperties.transparency': 90,
      'scalesProperties.textColor': '#666',
      'mainSeriesProperties.candleStyle.upColor': '#26a69a',
      'mainSeriesProperties.candleStyle.downColor': '#ef5350',
      'mainSeriesProperties.candleStyle.borderUpColor': '#26a69a',
      'mainSeriesProperties.candleStyle.borderDownColor': '#ef5350',
      'mainSeriesProperties.candleStyle.wickUpColor': '#26a69a',
      'mainSeriesProperties.candleStyle.wickDownColor': '#ef5350'
    }
  })
}

// 加载TradingView脚本
const loadTradingViewScript = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    if ((window as any).TradingView) {
      resolve()
      return
    }

    const script = document.createElement('script')
    script.src = 'https://s3.tradingview.com/tv.js'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load TradingView script'))
    document.head.appendChild(script)
  })
}

// 监听props变化
watch([() => props.symbol, () => props.interval], () => {
  createWidget()
})

onMounted(() => {
  createWidget()
})

onUnmounted(() => {
  if (widget) {
    widget.remove()
    widget = null
  }
})
</script>

<style lang="scss" scoped>
.tradingview-widget {
  width: 100%;
  height: 100%;
  
  :deep(iframe) {
    border-radius: 8px;
  }
}
</style>
