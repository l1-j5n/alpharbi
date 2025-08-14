import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'
import { useAuthStore } from '@/stores/auth'
import { useAppStore } from '@/stores/app'

// 配置 NProgress
NProgress.configure({ showSpinner: false })

// 公开路由
const publicRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/auth/Login.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/auth/Register.vue'),
    meta: { title: '注册', public: true },
  },
]

// 主要路由
const mainRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '仪表盘', icon: 'Dashboard' },
      },
      {
        path: 'strategy',
        name: 'Strategy',
        redirect: '/strategy/list',
        meta: { title: '策略管理', icon: 'Setting' },
        children: [
          {
            path: 'list',
            name: 'StrategyList',
            component: () => import('@/views/strategy/StrategyList.vue'),
            meta: { title: '策略列表' },
          },
          {
            path: 'create',
            name: 'StrategyCreate',
            component: () => import('@/views/strategy/StrategyCreate.vue'),
            meta: { title: '创建策略' },
          },
          {
            path: 'edit/:id',
            name: 'StrategyEdit',
            component: () => import('@/views/strategy/StrategyEdit.vue'),
            meta: { title: '编辑策略' },
          },
          {
            path: 'detail/:id',
            name: 'StrategyDetail',
            component: () => import('@/views/strategy/StrategyDetail.vue'),
            meta: { title: '策略详情' },
          },
        ],
      },
      {
        path: 'monitor',
        name: 'Monitor',
        component: () => import('@/views/monitor/index.vue'),
        meta: { title: '实时监控', icon: 'Monitor' },
      },
      {
        path: 'market',
        name: 'Market',
        component: () => import('@/views/market/index.vue'),
        meta: { title: '市场行情', icon: 'TrendCharts' },
      },
      {
        path: 'backtest',
        name: 'Backtest',
        component: () => import('@/views/backtest/index.vue'),
        meta: { title: '策略回测', icon: 'DataAnalysis' },
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('@/views/settings/index.vue'),
        meta: { title: '系统设置', icon: 'Setting' },
      },
    ],
  },
]

// 错误页面
const errorRoutes: RouteRecordRaw[] = [
  {
    path: '/403',
    name: 'Forbidden',
    component: () => import('@/views/error/403.vue'),
    meta: { title: '无权限', public: true },
  },
  {
    path: '/404',
    name: 'NotFound',
    component: () => import('@/views/error/404.vue'),
    meta: { title: '页面不存在', public: true },
  },
  {
    path: '/500',
    name: 'ServerError',
    component: () => import('@/views/error/500.vue'),
    meta: { title: '服务器错误', public: true },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/404',
  },
]

const routes = [...publicRoutes, ...mainRoutes, ...errorRoutes]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

// 路由守卫
router.beforeEach(async (to, from, next) => {
  NProgress.start()
  
  const authStore = useAuthStore()
  const appStore = useAppStore()
  
  // 设置页面标题
  document.title = `${to.meta.title || '加载中'} - ${import.meta.env.VITE_APP_TITLE}`
  
  // 公开页面直接放行
  if (to.meta.public) {
    next()
    return
  }
  
  // 检查登录状态
  if (!authStore.isLoggedIn) {
    next({ name: 'Login', query: { redirect: to.fullPath } })
    return
  }
  
  // 检查权限
  if (to.meta.permission && !authStore.hasPermission(to.meta.permission as string)) {
    next({ name: 'Forbidden' })
    return
  }
  
  // 记录路由历史
  appStore.addRouteHistory(to)
  
  next()
})

router.afterEach(() => {
  NProgress.done()
})

export default router
