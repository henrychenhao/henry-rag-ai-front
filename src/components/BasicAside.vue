<template>
  <aside class="sidebar" :class="{ 'is-collapsed': collapsed }">
    <RouterLink to="/ragChat" class="brand">
      <div class="brand__mark">
        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M4 6.5C4 5.12 5.12 4 6.5 4h5.2c3.9 0 7.1 3.2 7.1 7.1 0 2.2-1 4.2-2.6 5.5l2.3 3.1-3.2 1.3-1.9-2.6a7.1 7.1 0 0 1-1.7.2H6.5A2.5 2.5 0 0 1 4 16.1V6.5Z" fill="white" fill-opacity=".95"/>
          <circle cx="10" cy="11" r="1.6" fill="#6366F1"/>
          <circle cx="15" cy="11" r="1.6" fill="#8B5CF6"/>
        </svg>
      </div>
      <div class="brand__text" v-show="!collapsed">
        <span class="brand__name">Henry RAG</span>
        <span class="brand__desc">知识库 AI 问答系统</span>
      </div>
    </RouterLink>

    <div class="sidebar__scroll">
      <template v-for="group in menuGroups" :key="group.label">
        <p class="nav-label" v-show="!collapsed">{{ group.label }}</p>
        <nav class="nav-list">
          <RouterLink
            v-for="item in group.items"
            :key="item.path"
            :to="item.path"
            class="nav-item"
            :title="collapsed ? item.meta?.description : undefined"
          >
            <el-icon class="nav-item__icon">
              <component :is="item.meta?.icon" />
            </el-icon>
            <span class="nav-item__text" v-show="!collapsed">{{ item.meta?.description }}</span>
          </RouterLink>
        </nav>
      </template>
    </div>

    <div class="sidebar__foot">
      <div class="side-tip" v-show="!collapsed">
        <span class="dot"></span>
        <span>Milvus · 向量库已连接</span>
      </div>
      <p class="side-version" v-show="!collapsed">v1.0 · 本地部署</p>
    </div>
  </aside>
</template>

<script setup lang="ts">
import routes from "@/router/config";

defineProps<{ collapsed?: boolean }>();

/** 侧边栏分组：工作台（所有用户） / 管理台（admin） */
const menuGroups = computed(() => {
  const list = routes.filter((item: any) => item.meta?.isMenu && item.path !== "/login");
  const workspace = list.filter((item: any) => !item.meta?.roles);
  const admin = list.filter((item: any) => item.meta?.roles);
  const groups = [{ label: "工作台", items: workspace }];
  if (admin.length) groups.push({ label: "管理台", items: admin });
  return groups;
});
</script>

<style scoped>
.sidebar {
  width: var(--sidebar-width);
  flex-shrink: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--bg-surface);
  border-right: 1px solid var(--border-base);
  transition: width 0.22s ease;
  overflow: hidden;
}

.sidebar.is-collapsed {
  width: var(--sidebar-collapsed-width);
}

/* 品牌区 */
.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 16px 14px;
  margin: 0 8px;
}
.brand__mark {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 11px;
  background: var(--brand-gradient);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 12px rgba(99, 102, 241, 0.32);
}
.brand__mark svg {
  width: 24px;
  height: 24px;
}
.brand__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.brand__name {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text-primary);
  line-height: 1.3;
}
.brand__desc {
  font-size: 11px;
  color: var(--text-tertiary);
  white-space: nowrap;
}

/* 导航区 */
.sidebar__scroll {
  flex: 1;
  overflow-y: auto;
  padding: 6px 12px 12px;
}
.nav-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-tertiary);
  text-transform: uppercase;
  padding: 14px 10px 6px;
}
.nav-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 38px;
  padding: 0 11px;
  border-radius: var(--radius-sm);
  color: var(--text-regular);
  font-size: 13.5px;
  font-weight: 450;
  transition: background 0.16s ease, color 0.16s ease;
  white-space: nowrap;
}
.nav-item:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}
.nav-item__icon {
  font-size: 17px;
  flex-shrink: 0;
  color: var(--text-tertiary);
  transition: color 0.16s ease;
}
.nav-item:hover .nav-item__icon {
  color: var(--text-regular);
}
.nav-item.router-link-active {
  background: var(--brand-50);
  color: var(--brand-700);
  font-weight: 550;
}
.nav-item.router-link-active .nav-item__icon {
  color: var(--brand-600);
}

/* 底部 */
.sidebar__foot {
  padding: 12px 18px 16px;
  border-top: 1px solid var(--border-light);
}
.side-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: var(--text-secondary);
  padding: 6px 0;
}
.side-version {
  font-size: 11px;
  color: var(--text-tertiary);
  padding-top: 2px;
}
</style>
