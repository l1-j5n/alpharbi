import { createApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import router from './router'
import App from './App.vue'
import './styles/index.scss'
import { setupDirectives } from './plugins/directives'
import { setupErrorHandler } from './plugins/errorHandler'

async function bootstrap() {
  const app = createApp(App)
  
  // 创建 Pinia
  const pinia = createPinia()
  pinia.use(piniaPluginPersistedstate)
  
  // 注册 Element Plus 图标
  for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(key, component)
  }
  
  // 使用插件
  app.use(pinia)
  app.use(router)
  app.use(ElementPlus, {
    locale: zhCn,
  })
  
  // 设置自定义指令
  setupDirectives(app)
  
  // 设置全局错误处理
  setupErrorHandler(app)
  
  // 挂载应用
  app.mount('#app')
  
  // 设置版本信息
  window.__APP_VERSION__ = import.meta.env.VITE_APP_VERSION || '2.0.0'
}

bootstrap().catch(console.error)
