import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { authApi } from '@/api/auth'
import type { UserInfo } from '@/types'
import router from '@/router'

export const useAuthStore = defineStore('auth', () => {
  // State
  const token = ref<string>('')
  const refreshToken = ref<string>('')
  const user = ref<UserInfo | null>(null)
  const permissions = ref<string[]>([])
  const roles = ref<string[]>([])
  const remember = ref(false)

  // Getters
  const isLoggedIn = computed(() => !!token.value && !!user.value)
  const username = computed(() => user.value?.username || '')
  const avatar = computed(() => user.value?.avatar || '')

  // Actions
  async function login(credentials: { username: string; password: string; remember?: boolean }) {
    try {
      const response = await authApi.login(credentials)
      
      token.value = response.token
      refreshToken.value = response.refreshToken
      user.value = response.user
      permissions.value = response.user.permissions
      roles.value = response.user.roles
      remember.value = credentials.remember || false
      
      // 保存到存储
      saveAuthData()
      
      return response
    } catch (error) {
      clearAuthData()
      throw error
    }
  }

  async function logout() {
    try {
      await authApi.logout()
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      clearAuthData()
      router.push('/login')
    }
  }

  async function refreshUserInfo() {
    try {
      const userInfo = await authApi.getUserInfo()
      user.value = userInfo
      permissions.value = userInfo.permissions
      roles.value = userInfo.roles
    } catch (error) {
      console.error('Failed to refresh user info:', error)
      throw error
    }
  }

  async function refreshAccessToken() {
    try {
      const response = await authApi.refreshToken(refreshToken.value)
      token.value = response.token
      refreshToken.value = response.refreshToken
      saveAuthData()
      return response.token
    } catch (error) {
      clearAuthData()
      throw error
    }
  }

  function hasPermission(permission: string): boolean {
    return permissions.value.includes(permission) || permissions.value.includes('*')
  }

  function hasRole(role: string): boolean {
    return roles.value.includes(role) || roles.value.includes('admin')
  }

  function hasAnyPermission(perms: string[]): boolean {
    return perms.some(p => hasPermission(p))
  }

  function hasAllPermissions(perms: string[]): boolean {
    return perms.every(p => hasPermission(p))
  }

  function saveAuthData() {
    const storage = remember.value ? localStorage : sessionStorage
    storage.setItem('token', token.value)
    storage.setItem('refreshToken', refreshToken.value)
    if (user.value) {
      storage.setItem('user', JSON.stringify(user.value))
    }
  }

  function loadAuthData() {
    const storage = localStorage.getItem('token') ? localStorage : sessionStorage
    
    token.value = storage.getItem('token') || ''
    refreshToken.value = storage.getItem('refreshToken') || ''
    
    const userStr = storage.getItem('user')
    if (userStr) {
      try {
        user.value = JSON.parse(userStr)
        permissions.value = user.value?.permissions || []
        roles.value = user.value?.roles || []
      } catch (error) {
        console.error('Failed to parse user data:', error)
        clearAuthData()
      }
    }
  }

  function clearAuthData() {
    token.value = ''
    refreshToken.value = ''
    user.value = null
    permissions.value = []
    roles.value = []
    
    localStorage.removeItem('token')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('refreshToken')
    sessionStorage.removeItem('user')
  }

  // 初始化时加载认证数据
  loadAuthData()

  return {
    token,
    refreshToken,
    user,
    permissions,
    roles,
    remember,
    isLoggedIn,
    username,
    avatar,
    login,
    logout,
    refreshUserInfo,
    refreshAccessToken,
    hasPermission,
    hasRole,
    hasAnyPermission,
    hasAllPermissions,
    saveAuthData,
    loadAuthData,
    clearAuthData,
  }
}, {
  persist: false, // 手动管理持久化
})
