<template>
  <header class="topbar">
    <div class="topbar__left">
      <button class="icon-btn" type="button" @click="emit('toggle')" :title="collapsed ? '展开侧栏' : '收起侧栏'">
        <el-icon :size="17">
          <Expand v-if="collapsed" />
          <Fold v-else />
        </el-icon>
      </button>
      <div class="topbar__crumb">
        <span class="topbar__section">知识库工作台</span>
        <el-icon class="topbar__sep" :size="12"><ArrowRight /></el-icon>
        <span class="topbar__title">{{ currentTitle }}</span>
      </div>
    </div>

    <div class="topbar__right">
      <div class="topbar__status">
        <span class="dot"></span>
        <span>服务正常</span>
      </div>
      <el-dropdown trigger="click" @command="handleCommand">
        <button class="user-chip" type="button">
          <span class="user-chip__avatar">{{ initial }}</span>
          <span class="user-chip__name">{{ userName }}</span>
          <el-icon class="user-chip__arrow" :size="12"><ArrowDown /></el-icon>
        </button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item command="profile">
              <el-icon><User /></el-icon>个人中心
            </el-dropdown-item>
            <el-dropdown-item command="logout" divided>
              <el-icon><SwitchButton /></el-icon>退出登录
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </header>
</template>

<script setup lang="ts">
import { useRoute, useRouter } from "vue-router";
import { ElMessageBox } from "element-plus";

defineProps<{ collapsed?: boolean }>();
const emit = defineEmits(["toggle"]);

const route = useRoute();
const router = useRouter();

const currentTitle = computed(() => (route.meta as any)?.description || "工作台");
const userName = computed(() => localStorage.getItem("userRole") || "用户");
const initial = computed(() => userName.value.charAt(0).toUpperCase());

const handleCommand = async (command: string) => {
  if (command === "profile") {
    router.push("/login");
    return;
  }
  if (command === "logout") {
    try {
      await ElMessageBox.confirm("确定要退出登录吗？", "退出登录", {
        confirmButtonText: "退出",
        cancelButtonText: "取消",
        type: "warning",
      });
      localStorage.removeItem("token");
      localStorage.removeItem("userRole");
      localStorage.removeItem("userId");
      router.push("/login");
    } catch {
      /* 用户取消 */
    }
  }
};
</script>

<style scoped>
.topbar {
  height: var(--topbar-height);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 22px 0 16px;
  background: rgba(255, 255, 255, 0.86);
  backdrop-filter: saturate(160%) blur(8px);
  border-bottom: 1px solid var(--border-base);
  position: sticky;
  top: 0;
  z-index: 20;
}

.topbar__left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.icon-btn {
  width: 32px;
  height: 32px;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.16s ease;
}
.icon-btn:hover {
  background: var(--bg-hover);
  color: var(--text-primary);
}

.topbar__crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  min-width: 0;
}
.topbar__section {
  color: var(--text-tertiary);
  white-space: nowrap;
}
.topbar__sep {
  color: var(--text-tertiary);
}
.topbar__title {
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topbar__right {
  display: flex;
  align-items: center;
  gap: 18px;
}
.topbar__status {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  color: var(--text-secondary);
  padding: 4px 10px;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-full);
  background: var(--bg-subtle);
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px 4px 4px;
  border-radius: var(--radius-full);
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  transition: background 0.16s ease;
}
.user-chip:hover {
  background: var(--bg-hover);
}
.user-chip__avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--brand-gradient);
  color: #fff;
  font-size: 12.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.user-chip__name {
  font-size: 13px;
  color: var(--text-primary);
  max-width: 120px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.user-chip__arrow {
  color: var(--text-tertiary);
}
</style>
