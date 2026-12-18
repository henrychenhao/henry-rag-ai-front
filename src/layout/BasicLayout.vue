<template>
  <!-- 未登录的登录页：全屏独立，不套工作台外壳；已登录后 /login 即个人中心，套外壳 -->
  <RouterView v-if="isAuthPage" />

  <!-- 工作台：侧边栏 + 顶栏 + 内容区 -->
  <div v-else class="app-shell">
    <BasicAside :collapsed="collapsed" />
    <div class="app-main">
      <AppTopbar :collapsed="collapsed" @toggle="collapsed = !collapsed" />
      <main class="app-content">
        <RouterView v-slot="{ Component }">
          <transition name="fade-slide" mode="out-in">
            <component :is="Component" />
          </transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRoute } from "vue-router";
import BasicAside from "@/components/BasicAside.vue";
import AppTopbar from "@/components/AppTopbar.vue";

const route = useRoute();
// 仅未登录时登录页全屏独立；已登录访问 /login 渲染为个人中心，套工作台外壳
const isAuthPage = computed(() => route.name === "login" && !localStorage.getItem("token"));

const collapsed = ref(localStorage.getItem("aside-collapsed") === "1");
watch(collapsed, (v) => localStorage.setItem("aside-collapsed", v ? "1" : "0"));
</script>

<style scoped>
.app-shell {
  display: flex;
  width: 100%;
  height: 100%;
  background: var(--bg-canvas);
}
.app-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100%;
}
.app-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}
</style>
