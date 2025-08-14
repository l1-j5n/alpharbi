import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

interface AppSettings {
  theme: 'light' | 'dark' | 'auto'
  language: 'zh-CN' | 'en-US'
  size: 'small' | 'default' | 'large'
  sidebarCollapsed: boolean
  showSettings: boolean
  showTagsView: boolean
  fixedHeader: boolean
  sidebarLogo: boolean
  dynamicTitle: boolean
}

export const useAppStore = defineStore('app', () => {
  // State
  const settings = ref<AppSettings>({
    theme: 'light',
    language: 'zh-CN',
    size: 'default',
    sidebarCollapsed: false,
    showSettings: true,
    showTagsView: true,
    fixedHeader: true,
    sidebarLogo: true,
    dynamicTitle: true,
  })

  const routeHistory = ref<RouteLocationNormalized[]>([])
  const cachedViews = ref<string[]>([])
  const loading = ref(false)
  const initialized = ref(false)

  // Getters
  const isDark = computed(() => settings.value.theme === 'dark')
  const size = computed(() => settings.value.size)

  // Actions
  function toggleSidebar() {
    settings.value.sidebarCollapsed = !settings.value.sidebarCollapsed
  }

  function toggleTheme() {
    settings.value.theme = settings.value.theme === 'light' ? 'dark' : 'light'
    if (settings.value.theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }

  function updateSettings(newSettings: Partial<AppSettings>) {
    Object.assign(settings.value, newSettings)
  }

  function addRouteHistory(route: RouteLocationNormalized) {
    const exists = routeHistory.value.find(r => r.path === route.path)
    if (!exists) {
      routeHistory.value.push(route)
      if (routeHistory.value.length > 10) {
        routeHistory.value.shift()
      }
    }
  }

  function removeRouteHistory(path: string) {
    const index = routeHistory.value.findIndex(r => r.path === path)
    if (index > -1) {
      routeHistory.value.splice(index, 1)
    }
  }

  function addCachedView(name: string) {
    if (!cachedViews.value.includes(name)) {
      cachedViews.value.push(name)
    }
  }

  function removeCachedView(name: string) {
    const index = cachedViews.value.indexOf(name)
    if (index > -1) {
      cachedViews.value.splice(index, 1)
    }
  }

  function setLoading(value: boolean) {
    loading.value = value
  }

  async function initializeApp() {
    if (initialized.value) return
    
    loading.value = true
    try {
      // 加载用户设置
      const savedSettings = localStorage.getItem('app-settings')
      if (savedSettings) {
        Object.assign(settings.value, JSON.parse(savedSettings))
      }
      
      // 应用主题
      if (settings.value.theme === 'dark') {
        document.documentElement.classList.add('dark')
      }
      
      initialized.value = true
    } catch (error) {
      console.error('Failed to initialize app:', error)
    } finally {
      loading.value = false
    }
  }

  // 持久化设置
  watch(settings, (newSettings) => {
    localStorage.setItem('app-settings', JSON.stringify(newSettings))
  }, { deep: true })

  return {
    settings,
    routeHistory,
    cachedViews,
    loading,
    initialized,
    isDark,
    size,
    toggleSidebar,
    toggleTheme,
    updateSettings,
    addRouteHistory,
    removeRouteHistory,
    addCachedView,
    removeCachedView,
    setLoading,
    initializeApp,
  }
}, {
  persist: {
    key: 'app-store',
    storage: localStorage,
    paths: ['settings'],
  },
})
