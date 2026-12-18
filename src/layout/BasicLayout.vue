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
import { useHasToken } from "@/store/auth";

const route = useRoute();
// 仅未登录时登录页全屏独立；已登录访问 /login 渲染为个人中心，套工作台外壳。
// token 必须经响应式信号读取：localStorage 非响应式，登录成功/退出若发生在
// 同一路由上（route.name 不变），直读 localStorage 的 computed 不会重算，布局会卡死
const hasToken = useHasToken();
const isAuthPage = computed(() => route.name === "login" && !hasToken.value);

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
