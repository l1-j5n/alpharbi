import mitt from 'mitt'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { useMonitorStore } from '@/stores/monitor'

type Events = {
  connect: void
  disconnect: void
  error: Error
  message: any
  'market:update': any
  'account:update': any
  'position:update': any
  'order:update': any
  'strategy:update': any
  'arbitrage:opportunity': any
  'system:alert': any
  'system:status': any
}

class WebSocketService {
  private ws: WebSocket | null = null
  private reconnectTimer: NodeJS.Timeout | null = null
  private heartbeatTimer: NodeJS.Timeout | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 10
  private reconnectInterval = 5000
  private heartbeatInterval = 30000
  private emitter = mitt<Events>()
  private subscriptions = new Set<string>()
  private messageQueue: any[] = []
  private isConnecting = false

  constructor() {
    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    // 监听系统警报
    this.on('system:alert', (data) => {
      const monitorStore = useMonitorStore()
      monitorStore.addAlert(data)
    })
  }

  connect(url?: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        resolve()
        return
      }

      if (this.isConnecting) {
        resolve()
        return
      }

      this.isConnecting = true
      const authStore = useAuthStore()
      const wsUrl = url || import.meta.env.VITE_WS_URL || 'ws://localhost:3000/ws'
      
      // 添加认证令牌
      const finalUrl = authStore.token 
        ? `${wsUrl}?token=${authStore.token}`
        : wsUrl

      try {
        this.ws = new WebSocket(finalUrl)
        this.setupWebSocketHandlers(resolve, reject)
      } catch (error) {
        console.error('WebSocket connection failed:', error)
        this.isConnecting = false
        reject(error)
      }
    })
  }

  private setupWebSocketHandlers(resolve: Function, reject: Function) {
    if (!this.ws) return

    this.ws.onopen = () => {
      console.log('WebSocket connected')
      this.isConnecting = false
      this.reconnectAttempts = 0
      this.startHeartbeat()
      this.processMessageQueue()
      this.resubscribe()
      this.emitter.emit('connect')
      resolve()
    }

    this.ws.onclose = (event) => {
      console.log('WebSocket disconnected:', event.code, event.reason)
      this.isConnecting = false
      this.stopHeartbeat()
      this.emitter.emit('disconnect')
      
      if (!event.wasClean) {
        this.handleReconnect()
      }
    }

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error)
      this.isConnecting = false
      this.emitter.emit('error', new Error('WebSocket error'))
      reject(error)
    }

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data)
        this.handleMessage(message)
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error)
      }
    }
  }

  private handleMessage(message: any) {
    const { type, data, id } = message

    // 处理心跳响应
    if (type === 'pong') {
      return
    }

    // 处理错误消息
    if (type === 'error') {
      console.error('WebSocket error message:', data)
      ElMessage.error(data.message || 'WebSocket 错误')
      return
    }

    // 触发事件
    this.emitter.emit('message', message)
    this.emitter.emit(type as keyof Events, data)
  }

  disconnect() {
    this.stopHeartbeat()
    this.clearReconnectTimer()
    this.subscriptions.clear()
    this.messageQueue = []
    
    if (this.ws) {
      this.ws.close(1000, 'Client disconnect')
      this.ws = null
    }
  }

  send(type: string, data?: any): void {
    const message = JSON.stringify({ 
      type, 
      data,
      timestamp: Date.now() 
    })

    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(message)
    } else {
      // 添加到消息队列
      this.messageQueue.push(message)
      
      // 尝试重连
      if (!this.isConnecting) {
        this.connect().catch(console.error)
      }
    }
  }

  subscribe(channel: string, params?: any): void {
    const subscription = JSON.stringify({ channel, params })
    this.subscriptions.add(subscription)
    this.send('subscribe', { channel, ...params })
  }

  unsubscribe(channel: string, params?: any): void {
    const subscription = JSON.stringify({ channel, params })
    this.subscriptions.delete(subscription)
    this.send('unsubscribe', { channel, ...params })
  }

  private resubscribe() {
    this.subscriptions.forEach(subscription => {
      try {
        const { channel, params } = JSON.parse(subscription)
        this.send('subscribe', { channel, ...params })
      } catch (error) {
        console.error('Failed to resubscribe:', error)
      }
    })
  }

  private processMessageQueue() {
    while (this.messageQueue.length > 0 && this.ws?.readyState === WebSocket.OPEN) {
      const message = this.messageQueue.shift()
      this.ws.send(message)
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat()
    this.heartbeatTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.send('ping')
      }
    }, this.heartbeatInterval)
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  private handleReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnect attempts reached')
      ElMessage.error('WebSocket 连接失败，请刷新页面重试')
      return
    }

    this.reconnectAttempts++
    const delay = Math.min(
      this.reconnectInterval * Math.pow(1.5, this.reconnectAttempts - 1),
      30000
    )

    console.log(`Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`)

    this.reconnectTimer = setTimeout(() => {
      this.connect().catch(console.error)
    }, delay)
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  on<K extends keyof Events>(event: K, handler: (data: Events[K]) => void) {
    this.emitter.on(event, handler)
  }

  off<K extends keyof Events>(event: K, handler: (data: Events[K]) => void) {
    this.emitter.off(event, handler)
  }

  once<K extends keyof Events>(event: K, handler: (data: Events[K]) => void) {
    const wrapper = (data: Events[K]) => {
      handler(data)
      this.off(event, wrapper)
    }
    this.on(event, wrapper)
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }

  get readyState(): number {
    return this.ws?.readyState || WebSocket.CLOSED
  }
}

// 创建单例
export const wsService = new WebSocketService()

// 自动连接
if (import.meta.env.VITE_WS_AUTO_CONNECT !== 'false') {
  wsService.connect().catch(console.error)
}

export default wsService
