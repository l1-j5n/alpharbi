// 基础响应类型
export interface ApiResponse<T = any> {
  code: number
  message: string
  data: T
  timestamp: number
}

// 分页请求
export interface PageRequest {
  page: number
  pageSize: number
  sortBy?: string
  sortOrder?: 'asc' | 'desc'
}

// 分页响应
export interface PageResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

// 时间范围
export interface TimeRange {
  start: string | Date
  end: string | Date
}

// 键值对
export interface KeyValue {
  key: string
  value: any
  label?: string
}

// 用户信息
export interface UserInfo {
  id: string
  username: string
  email: string
  nickname: string
  avatar?: string
  roles: string[]
  permissions: string[]
  createdAt: string
  lastLoginAt: string
}

// 菜单项
export interface MenuItem {
  id: string
  title: string
  path?: string
  icon?: string
  component?: string
  children?: MenuItem[]
  permission?: string
  hidden?: boolean
  cache?: boolean
  affix?: boolean
}
