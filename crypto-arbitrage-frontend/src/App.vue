<template>
  <el-config-provider :locale="zhCn" :size="appStore.size" :button="buttonConfig">
    <router-view />
  </el-config-provider>
</template>

<script setup lang="ts">
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import { useAppStore } from '@/stores/app'
import { onMounted } from 'vue'

const appStore = useAppStore()

const buttonConfig = {
  autoInsertSpace: true,
}

onMounted(() => {
  // 初始化应用
  appStore.initializeApp()
  
  // 检查主题
  if (appStore.isDark) {
    document.documentElement.classList.add('dark')
  }
})
</script>

<style>
#app {
  height: 100vh;
  width: 100vw;
  margin: 0;
  padding: 0;
  overflow: hidden;
}
</style>
