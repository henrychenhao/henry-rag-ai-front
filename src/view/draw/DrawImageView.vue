<template>
  <div class="page">
    <PageHeader
      eyebrow="创作工具"
      icon="PictureRounded"
      title="AI 绘画"
      description="用一段文字描述画面，模型会生成对应的插图。生成结果可直接下载使用。"
    >
      <template #actions>
        <el-button v-if="generatedImage" @click="downloadImage">
          <el-icon><Download /></el-icon>下载图片
        </el-button>
      </template>
    </PageHeader>

    <div class="draw-grid">
      <!-- 提示词面板 -->
      <section class="card draw-panel">
        <div class="card__head">
          <div>
            <p class="card__title">
              <el-icon :size="15"><EditPen /></el-icon>描述画面
            </p>
            <p class="card__subtitle">越具体的描述，生成效果越稳定</p>
          </div>
        </div>
        <div class="draw-panel__body">
          <textarea
            v-model="prompt"
            class="prompt-input"
            placeholder="例如：一只戴着圆框眼镜的橘猫坐在书桌前，桌上摊着一本知识库手册，暖色调插画风格…"
          ></textarea>
          <div class="prompt-chips">
            <button
              v-for="chip in promptChips"
              :key="chip"
              type="button"
              class="prompt-chip"
              @click="applyChip(chip)"
            >
              + {{ chip }}
            </button>
          </div>
          <el-button
            type="primary"
            size="large"
            class="generate-btn"
            :loading="isLoading"
            :disabled="!prompt.trim()"
            @click="generateImage"
          >
            <el-icon v-if="!isLoading"><MagicStick /></el-icon>
            {{ isLoading ? '生成中…' : '生成图片' }}
          </el-button>
          <p class="panel-hint">
            <el-icon :size="13"><InfoFilled /></el-icon>
            生成通常需要 5–20 秒，请保持页面打开
          </p>
        </div>
      </section>

      <!-- 结果预览 -->
      <section class="card draw-result">
        <div class="card__head">
          <div>
            <p class="card__title">
              <el-icon :size="15"><Picture /></el-icon>生成结果
            </p>
            <p class="card__subtitle">{{ generatedImage ? '点击右上角可下载原图' : '生成结果会显示在这里' }}</p>
          </div>
        </div>
        <div class="result-body" v-loading="isLoading" element-loading-text="正在绘制…">
          <img v-if="generatedImage" :src="generatedImage" alt="生成的图片" class="result-image" />
          <div v-else class="result-placeholder">
            <div class="result-placeholder__icon"><el-icon><PictureRounded /></el-icon></div>
            <p class="result-placeholder__title">还没有生成图片</p>
            <p class="result-placeholder__sub">在左侧写下画面描述<br />点击「生成图片」开始创作</p>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import { BASE_URL } from '@/http/config.ts'
import PageHeader from '@/components/PageHeader.vue'

const prompt = ref('')
const generatedImage = ref('')
const isLoading = ref(false)

const promptChips = ['暖色调插画风', '写实摄影感', '极简扁平风', '国风水墨']

const applyChip = (chip: string) => {
  prompt.value = prompt.value ? `${prompt.value.replace(/，$/, '')}，${chip}` : chip
}

const generateImage = async () => {
  if (!prompt.value.trim()) {
    ElMessage({ type: 'warning', message: '请先描述画面内容' })
    return
  }
  isLoading.value = true
  try {
    const response = await fetch(BASE_URL + `/draw/image?prompt=${encodeURIComponent(prompt.value)}`)
    if (response.ok) {
      const blob = await response.blob()
      generatedImage.value = URL.createObjectURL(blob)
      ElMessage({ type: 'success', message: '生成完成' })
    } else {
      ElMessage({ type: 'error', message: '生成失败，请稍后重试' })
    }
  } catch (error) {
    console.error('生成图片失败:', error)
    ElMessage({ type: 'error', message: '生成失败，请检查服务是否可用' })
  } finally {
    isLoading.value = false
  }
}

const downloadImage = () => {
  if (!generatedImage.value) return
  const link = document.createElement('a')
  link.href = generatedImage.value
  link.download = `generated-image-${Date.now()}.png`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
</script>

<style scoped>
.draw-grid {
  display: grid;
  grid-template-columns: minmax(0, 420px) minmax(0, 1fr);
  gap: 16px;
  align-items: stretch;
}
@media (max-width: 1080px) {
  .draw-grid { grid-template-columns: 1fr; }
}

.draw-panel {
  display: flex;
  flex-direction: column;
}
.draw-panel__body {
  flex: 1;
  padding: 18px 20px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.prompt-input {
  width: 100%;
  flex: 1;
  min-height: 180px;
  padding: 13px 14px;
  border: 1px solid var(--border-base);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
  font-family: var(--font-sans);
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--text-primary);
  resize: vertical;
  outline: none;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
.prompt-input::placeholder {
  color: var(--text-tertiary);
}
.prompt-input:focus {
  border-color: var(--brand-500);
  box-shadow: 0 0 0 3px var(--brand-50);
}
.prompt-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.prompt-chip {
  border: 1px solid var(--border-base);
  background: var(--bg-subtle);
  color: var(--text-secondary);
  font-size: 12px;
  padding: 4px 10px;
  border-radius: var(--radius-full);
  cursor: pointer;
  transition: all 0.16s ease;
}
.prompt-chip:hover {
  border-color: var(--brand-200);
  background: var(--brand-50);
  color: var(--brand-700);
}
.generate-btn {
  width: 100%;
  height: 42px;
  font-weight: 550;
  background: var(--brand-gradient);
  border: none;
  box-shadow: 0 8px 18px rgba(99, 102, 241, 0.28);
}
.panel-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--text-tertiary);
}

.result-body {
  padding: 20px;
  min-height: 460px;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    radial-gradient(circle at 1px 1px, #eceef2 1px, transparent 0) 0 0 / 18px 18px;
}
.result-image {
  max-width: 100%;
  max-height: 640px;
  border-radius: var(--radius-md);
  box-shadow: var(--shadow-md);
}
.result-placeholder {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.result-placeholder__icon {
  width: 60px;
  height: 60px;
  border-radius: 18px;
  background: var(--bg-surface);
  border: 1px solid var(--border-base);
  color: var(--brand-500);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  margin-bottom: 8px;
  box-shadow: var(--shadow-sm);
}
.result-placeholder__title {
  font-size: 14px;
  font-weight: 550;
  color: var(--text-regular);
}
.result-placeholder__sub {
  font-size: 12px;
  text-wrap: pretty;
  color: var(--text-tertiary);
  max-width: 260px;
  line-height: 1.7;
}
</style>
