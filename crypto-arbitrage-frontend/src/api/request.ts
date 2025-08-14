import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import router from '@/router'

// 创建 axios 实例
const service: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// 请求拦截器
service.interceptors.request.use(
  (config: AxiosRequestConfig) => {
    const authStore = useAuthStore()
    
    // 添加认证令牌
    if (authStore.token) {
      config.headers = config.headers || {}
      config.headers.Authorization = `Bearer ${authStore.token}`
    }
    
    // 添加时间戳防止缓存
    if (config.method === 'get') {
      config.params = {
        ...config.params,
        _t: Date.now(),
      }
    }
    
    return config
  },
  (error: AxiosError) => {
    console.error('Request error:', error)
    return Promise.reject(error)
  }
)

// 响应拦截器
service.interceptors.response.use(
  (response: AxiosResponse) => {
    const res = response.data
    
    // 如果是下载文件，直接返回
    if (response.config.responseType === 'blob') {
      return response
    }
    
    // 业务错误处理
    if (res.code !== 0 && res.code !== 200) {
      ElMessage.error(res.message || '请求失败')
      
      // 认证失败
      if (res.code === 401) {
        const authStore = useAuthStore()
        authStore.clearAuthData()
        router.push('/login')
      }
      
      return Promise.reject(new Error(res.message || 'Error'))
    }
    
    return res.data
  },
  async (error: AxiosError) => {
    console.error('Response error:', error)
    
    if (error.response) {
      const { status, data } = error.response as any
      
      switch (status) {
        case 401:
          // Token 过期，尝试刷新
          const authStore = useAuthStore()
          try {
            await authStore.refreshAccessToken()
            // 重试原请求
            return service(error.config!)
          } catch (refreshError) {
            ElMessage.error('认证已过期，请重新登录')
            authStore.clearAuthData()
            router.push('/login')
          }
          break
          
        case 403:
          ElMessage.error('没有权限访问该资源')
          break
          
        case 404:
          ElMessage.error('请求的资源不存在')
          break
          
        case 429:
          ElMessage.error('请求过于频繁，请稍后再试')
          break
          
        case 500:
          ElMessage.error('服务器内部错误')
          break
          
        default:
          ElMessage.error(data?.message || `请求失败: ${status}`)
      }
    } else if (error.request) {
      ElMessage.error('网络连接失败，请检查网络')
    } else {
      ElMessage.error('请求配置错误')
    }
    
    return Promise.reject(error)
  }
)

// 通用请求方法
export default service

// 便捷方法
export const request = {
  get<T = any>(url: string, params?: any): Promise<T> {
    return service.get(url, { params })
  },
  
  post<T = any>(url: string, data?: any): Promise<T> {
    return service.post(url, data)
  },
  
  put<T = any>(url: string, data?: any): Promise<T> {
    return service.put(url, data)
  },
  
  delete<T = any>(url: string, params?: any): Promise<T> {
    return service.delete(url, { params })
  },
  
  patch<T = any>(url: string, data?: any): Promise<T> {
    return service.patch(url, data)
  },
  
  download(url: string, params?: any): Promise<Blob> {
    return service.get(url, {
      params,
      responseType: 'blob',
    })
  },
  
  upload(url: string, formData: FormData): Promise<any> {
    return service.post(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
  },
}
