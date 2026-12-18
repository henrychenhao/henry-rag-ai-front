<template>
  <div class="page-head">
    <div class="page-head__main">
      <span class="page-head__eyebrow" v-if="eyebrow">
        <el-icon v-if="icon" :size="13"><component :is="icon" /></el-icon>
        {{ eyebrow }}
      </span>
      <h1 class="page-head__title">{{ title }}</h1>
      <p class="page-head__desc" v-if="description">{{ description }}</p>
    </div>
    <div class="page-head__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
  description?: string;
  eyebrow?: string;
  icon?: string;
}>();
</script>
