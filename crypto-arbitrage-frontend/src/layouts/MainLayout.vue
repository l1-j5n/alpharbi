<template>
  <div class="main-layout">
    <div class="sidebar" :class="{ collapsed: appStore.settings.sidebarCollapsed }">
      <div class="logo">
        <img src="/logo.png" alt="Logo" />
        <span v-if="!appStore.settings.sidebarCollapsed">套利系统</span>
      </div>
      <el-menu
        :default-active="activeMenu"
        :collapse="appStore.settings.sidebarCollapsed"
        :unique-opened="true"
        router
      >
        <template v-for="item in menuItems" :key="item.path">
          <el-sub-menu v-if="item.children" :index="item.path">
            <template #title>
              <el-icon><component :is="item.icon" /></el-icon>
              <span>{{ item.title }}</span>
            </template>
            <el-menu-item
              v-for="child in item.children"
              :key="child.path"
              :index="child.path"
            >
              {{ child.title }}
            </el-menu-item>
          </el-sub-menu>
          <el-menu-item v-else :index="item.path">
            <el-icon><component :is="item.icon" /></el-icon>
            <span>{{ item.title }}</span>
          </el-menu-item>
        </template>
      </el-menu>
    </div>

    <div class="main-container">
      <header class="header">
        <div class="header-left">
          <el-button
            text
            @click="appStore.toggleSidebar"
          >
            <el-icon size="20">
              <Fold v-if="!appStore.settings.sidebarCollapsed" />
              <Expand v-else />
            </el-icon>
          </el-button>
          <Breadcrumb />
        </div>
        <div class="header-right">
          <ThemeSwitch />
          <FullScreen />
          <Notifications />
          <UserMenu />
        </div>
      </header>

      <div class="tags-view" v-if="appStore.settings.showTagsView">
        <TagsView />
      </div>

      <main class="main-content">
        <router-view v-slot="{ Component }">
          <transition name="fade-transform" mode="out-in">
            <keep-alive :include="appStore.cachedViews">
              <component :is="Component" />
            </keep-alive>
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAppStore } from '@/stores/app'
import Breadcrumb from './components/Breadcrumb.vue'
import TagsView from './components/TagsView.vue'
import ThemeSwitch from './components/ThemeSwitch.vue'
import FullScreen from './components/FullScreen.vue'
import Notifications from './components/Notifications.vue'
import UserMenu from './components/UserMenu.vue'

const route = useRoute()
const appStore = useAppStore()

const activeMenu = computed(() => route.path)

const menuItems = [
  {
    path: '/dashboard',
    title: '仪表盘',
    icon: 'Dashboard',
  },
  {
    path: '/strategy',
    title: '策略管理',
    icon: 'Setting',
    children: [
      { path: '/strategy/list', title: '策略列表' },
      { path: '/strategy/create', title: '创建策略' },
    ],
  },
  {
    path: '/monitor',
    title: '实时监控',
    icon: 'Monitor',
  },
  {
    path: '/market',
    title: '市场行情',
    icon: 'TrendCharts',
  },
  {
    path: '/backtest',
    title: '策略回测',
    icon: 'DataAnalysis',
  },
  {
    path: '/settings',
    title: '系统设置',
    icon: 'Setting',
  },
]
</script>

<style lang="scss" scoped>
.main-layout {
  display: flex;
  height: 100vh;
  overflow: hidden;

  .sidebar {
    width: 260px;
    background: #304156;
    transition: width 0.3s;
    overflow: hidden;

    &.collapsed {
      width: 64px;
    }

    .logo {
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 20px;
      font-weight: bold;
      border-bottom: 1px solid #434a50;

      img {
        width: 32px;
        height: 32px;
        margin-right: 10px;
      }
    }

    :deep(.el-menu) {
      border: none;
      background: transparent;

      .el-menu-item,
      .el-sub-menu__title {
        color: #bfcbd9;

        &:hover {
          background-color: #263445;
        }

        &.is-active {
          color: #409eff;
          background-color: #263445;
        }
      }
    }
  }

  .main-container {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;

    .header {
      height: 60px;
      background: white;
      border-bottom: 1px solid #e6e6e6;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 20px;

      .header-left,
      .header-right {
        display: flex;
        align-items: center;
        gap: 20px;
      }
    }

    .tags-view {
      height: 40px;
      background: white;
      border-bottom: 1px solid #e6e6e6;
    }

    .main-content {
      flex: 1;
      padding: 20px;
      background: #f5f7fa;
      overflow-y: auto;
    }
  }
}

.fade-transform-enter-active,
.fade-transform-leave-active {
  transition: all 0.3s;
}

.fade-transform-enter-from {
  opacity: 0;
  transform: translateX(-30px);
}

.fade-transform-leave-to {
  opacity: 0;
  transform: translateX(30px);
}
</style>
