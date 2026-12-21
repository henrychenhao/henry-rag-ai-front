<template>
  <div class="chat-page">
    <PageHeader
      eyebrow="知识库问答"
      icon="ChatDotRound"
      title="AI 问答"
      description="基于你的知识库做检索增强问答：勾选右侧文档，回答将被限定在这些资料的范围内，并支持逐字流式输出。"
    >
      <template #actions>
        <el-button :disabled="messages.length === 0" @click="clearMessages">
          <el-icon><Delete /></el-icon>清空对话
        </el-button>
      </template>
    </PageHeader>

    <div class="chat-shell card">
      <!-- 会话列表侧栏 -->
      <aside class="session-side">
        <button class="new-chat-btn" type="button" @click="startNewChat">
          <el-icon :size="15"><Plus /></el-icon>
          <span>新对话</span>
        </button>
        <div class="session-list">
          <div
            v-for="s in sessions"
            :key="s.id"
            class="session-item"
            :class="{ 'is-active': s.id === activeSessionId }"
            @click="switchSession(s.id)"
          >
            <el-icon class="session-item__icon" :size="14"><ChatDotRound /></el-icon>
            <span class="session-item__title" :title="s.title">{{ s.title || '新对话' }}</span>
            <button
              class="session-item__del"
              type="button"
              title="删除会话"
              @click.stop="handleDeleteSession(s)"
            >
              <el-icon :size="12"><Delete /></el-icon>
            </button>
          </div>
          <p v-if="sessions.length === 0" class="session-empty">还没有历史会话</p>
        </div>
      </aside>

      <!-- 会话主区 -->
      <section class="chat-main">
        <div class="chat-messages" ref="messageContainer">
          <!-- 欢迎态 -->
          <div v-if="messages.length === 0" class="welcome">
            <div class="welcome__mark">
              <el-icon :size="30"><MagicStick /></el-icon>
            </div>
            <h2>今天想从知识库里了解什么？</h2>
            <p>支持对已上传的文档提问，也可以直接进行通用对话。</p>
            <div class="welcome__chips">
              <button
                v-for="s in suggestions"
                :key="s"
                type="button"
                class="suggest-chip"
                @click="useSuggestion(s)"
              >
                <el-icon :size="13"><Right /></el-icon>{{ s }}
              </button>
            </div>
          </div>

          <!-- 消息列表 -->
          <div
            v-for="(message, index) in messages"
            :key="index"
            :class="['msg', message.role === 'user' ? 'msg--user' : 'msg--assistant']"
          >
            <span class="msg__avatar">
              <template v-if="message.role === 'user'">{{ userInitial }}</template>
              <el-icon v-else :size="16"><MagicStick /></el-icon>
            </span>
            <div class="msg__body">
              <div class="msg__meta">
                <span>{{ message.role === 'user' ? '你' : 'AI 助手' }}</span>
                <span
                  v-if="message.role === 'assistant' && message.meta"
                  class="route-badge"
                  :class="`route-badge--${message.meta.mode}`"
                >
                  {{ message.meta.modeLabel }}
                </span>
                <button class="msg__copy" type="button" title="复制回答" @click="copyMessage(message.content)">
                  <el-icon :size="13"><DocumentCopy /></el-icon>
                </button>
              </div>
              <div
                v-if="!message.isTyping || message.content"
                class="msg__bubble"
                :class="{ 'msg__bubble--typing': message.isTyping }"
                v-html="renderMessage(message, index)"
                @click="handleBubbleClick($event, index)"
              ></div>
              <div v-else class="msg__bubble msg__bubble--thinking">
                <span></span><span></span><span></span>
              </div>
              <div
                v-if="message.role === 'assistant' && message.meta?.grounding && message.meta.grounding.status !== 'SKIPPED'"
                class="grounding"
                :class="{ 'grounding--warn': message.meta.grounding.status === 'WARN' }"
              >
                <div class="grounding__head">
                  <span class="grounding__badge">
                    {{ message.meta.grounding.status === 'WARN' ? '校验提示' : '回答校验' }}
                  </span>
                  <span class="grounding__summary">{{ message.meta.grounding.summary }}</span>
                </div>
                <ul
                  v-if="message.meta.grounding.issues && message.meta.grounding.issues.length"
                  class="grounding__list"
                >
                  <li
                    v-for="(issue, gIdx) in message.meta.grounding.issues.slice(0, 4)"
                    :key="gIdx"
                    class="grounding__item"
                  >
                    <span class="grounding__tag">{{ groundingTag(issue.type) }}</span>
                    <span class="grounding__text">
                      {{ issue.detail }}<template v-if="issue.sentence">：{{ issue.sentence }}</template>
                    </span>
                  </li>
                </ul>
                <p
                  v-if="message.meta.grounding.issues && message.meta.grounding.issues.length > 4"
                  class="grounding__more"
                >
                  另有 {{ message.meta.grounding.issues.length - 4 }} 条未展示
                </p>
              </div>
              <div v-if="message.role === 'assistant' && message.meta" class="route-info">
                <div class="route-info__line">
                  <span class="route-info__reason">{{ message.meta.reason }}</span>
                  <button
                    v-if="message.meta.sql"
                    class="route-info__toggle"
                    type="button"
                    @click="toggleSql(index)"
                  >
                    {{ expandedSql === index ? '收起 SQL' : '查看 SQL' }}
                  </button>
                </div>
                <p v-if="message.meta.rewrittenQuery" class="route-info__rewrite">
                  检索改写：{{ message.meta.rewrittenQuery }}
                </p>
                <div class="route-info__chips">
                  <span v-if="message.meta.scopeFiles && message.meta.scopeFiles.length" class="route-chip">
                    范围：{{ message.meta.scopeFiles.join('、') }}
                  </span>
                  <span v-if="message.meta.retrievedCount != null" class="route-chip">
                    召回 {{ message.meta.retrievedCount }} 个分片
                  </span>
                  <span v-if="message.meta.chunkCount != null" class="route-chip">
                    覆盖 {{ message.meta.chunkCount }} 个分片 · {{ message.meta.batchCount }} 批{{ message.meta.truncated ? '（已截断）' : '' }}
                  </span>
                  <span v-if="message.meta.rowCount != null" class="route-chip">
                    SQL 命中 {{ message.meta.rowCount }} 行
                  </span>
                  <span v-if="message.meta.tables && message.meta.tables.length" class="route-chip">
                    表：{{ message.meta.tables.join('、') }}
                  </span>
                </div>
                <div v-if="message.meta.tools && message.meta.tools.length" class="route-tools">
                  <div v-for="(tool, tIdx) in message.meta.tools" :key="tIdx" class="route-tool">
                    <span class="route-tool__index">{{ tIdx + 1 }}</span>
                    <span class="route-tool__name">{{ tool.label || tool.name }}</span>
                    <span
                      class="route-tool__status"
                      :class="{ 'route-tool__status--failed': tool.success === false }"
                    >
                      {{ tool.success === false ? '失败' : '成功' }}
                    </span>
                    <span v-if="tool.args" class="route-tool__detail">入参：{{ tool.args }}</span>
                    <span v-if="tool.rowCount != null" class="route-tool__detail">命中 {{ tool.rowCount }} 行</span>
                    <span v-if="tool.retrievedCount != null" class="route-tool__detail">
                      召回 {{ tool.retrievedCount }} 个分片
                    </span>
                    <span
                      v-if="tool.success === false && tool.error"
                      class="route-tool__detail route-tool__detail--error"
                    >
                      {{ tool.error }}
                    </span>
                  </div>
                </div>
                <pre v-if="expandedSql === index && message.meta.sql" class="route-info__sql">{{ message.meta.sql }}</pre>
                <p v-if="message.meta.fallbackNote" class="route-info__fallback">{{ message.meta.fallbackNote }}</p>
              </div>
              <div
                v-if="message.role === 'assistant' && !message.isTyping && feedbackIdOf(message)"
                class="feedback"
              >
                <span class="feedback__label">这个回答有帮助吗？</span>
                <button
                  type="button"
                  class="feedback__btn"
                  :class="{ 'feedback__btn--up': feedbackOf(message) === 'UP' }"
                  @click="submitFeedback(message, 'UP')"
                >
                  <el-icon :size="13"><CircleCheck /></el-icon>有帮助
                </button>
                <button
                  type="button"
                  class="feedback__btn"
                  :class="{ 'feedback__btn--down': feedbackOf(message) === 'DOWN' }"
                  @click="submitFeedback(message, 'DOWN')"
                >
                  <el-icon :size="13"><CircleClose /></el-icon>没帮助
                </button>
              </div>
              <div
                v-if="message.role === 'assistant' && message.meta?.references?.length"
                class="refs-panel"
              >
                <div class="refs-panel__head">
                  <span class="refs-panel__title">引用来源</span>
                  <span class="refs-panel__summary">{{ refsSummary(message) }}</span>
                  <button
                    v-if="hasUncitedRefs(message)"
                    class="refs-panel__more"
                    type="button"
                    @click="toggleAllRefs(index)"
                  >
                    {{ showAllRefs[index] ? '仅看已引用' : `全部召回（${message.meta.references.length}）` }}
                  </button>
                </div>
                <div
                  v-for="group in visibleRefGroups(message, index)"
                  :key="group.key"
                  class="ref-group"
                  :class="{ 'is-open': isGroupOpen(index, group) }"
                >
                  <div class="ref-group__head" @click="toggleGroup(index, group)">
                    <span class="ref-group__icon">{{ fileExt(group.fileName) }}</span>
                    <span class="ref-group__file" :title="group.fileName">{{ group.fileName }}</span>
                    <span class="ref-group__count">
                      {{ group.citedRefs.length ? `引用 ${groupShownRefs(group, index).length} 处` : `参考 ${groupShownRefs(group, index).length} 段` }}
                    </span>
                    <span class="ref-group__nos">
                      <sup v-for="ref in groupShownRefs(group, index)" :key="ref.index">[{{ ref.index }}]</sup>
                    </span>
                    <span class="ref-group__actions">
                      <button
                        type="button"
                        class="ref-group__action"
                        title="查看原文件并定位到该片段"
                        @click.stop="openSourceViewer(groupShownRefs(group, index)[0] || group.refs[0])"
                      >
                        原文件
                      </button>
                      <button
                        type="button"
                        class="ref-group__action"
                        title="下载原文件"
                        @click.stop="downloadSourceRef(groupShownRefs(group, index)[0] || group.refs[0])"
                      >
                        下载
                      </button>
                    </span>
                    <span class="ref-group__toggle">{{ isGroupOpen(index, group) ? '收起' : '展开原文' }}</span>
                  </div>
                  <p v-if="!isGroupOpen(index, group)" class="ref-group__snippet">
                    {{ groupShownRefs(group, index)[0]?.snippet || '（无原文片段）' }}
                  </p>
                  <div v-else class="ref-group__body">
                    <div
                      v-for="ref in groupShownRefs(group, index)"
                      :key="ref.index"
                      class="ref-card"
                      :class="{
                        'is-active': activeRef === refKey(index, ref.index),
                        'is-uncited': !isRefCited(message, ref.index),
                      }"
                      :data-msg="index"
                      :data-ref="ref.index"
                    >
                      <div class="ref-card__head">
                        <span class="ref-card__no">[{{ ref.index }}]</span>
                        <span v-if="ref.type === 'structured'" class="ref-card__tag ref-card__tag--structured">
                          结构化表
                        </span>
                        <span v-else-if="ref.chunkIndex != null" class="ref-card__tag">
                          第 {{ ref.chunkIndex + 1 }} 片
                        </span>
                        <span v-if="ref.score != null" class="ref-card__score">相似度 {{ formatScore(ref.score) }}</span>
                        <span v-if="!isRefCited(message, ref.index)" class="ref-card__uncited">未被正文引用</span>
                        <button
                          v-if="canLocateRef(ref)"
                          type="button"
                          class="ref-card__locate"
                          title="在原文中定位并高亮该片段"
                          @click.stop="openSourceViewer(ref)"
                        >
                          定位原文
                        </button>
                      </div>
                      <pre class="ref-card__content">{{ ref.content || ref.snippet }}</pre>
                      <div v-if="ref.type === 'structured'" class="ref-card__meta">
                        <span>表：{{ ref.table }}</span>
                        <span v-if="ref.rowCount != null"> · 命中 {{ ref.rowCount }} 行</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 输入区 -->
        <div class="composer">
          <div class="composer__files" v-if="selectedFiles.length">
            <el-tag
              v-for="id in selectedFiles"
              :key="id"
              closable
              effect="light"
              size="small"
              @close="removeSelectedFile(id)"
            >
              {{ getFileNameById(id) }}
            </el-tag>
            <button class="link-btn" type="button" @click="selectedFiles = []">清空引用</button>
          </div>
          <el-input
            v-model="userInput"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 6 }"
            resize="none"
            class="composer__input"
            placeholder="输入问题，Enter 发送，Shift + Enter 换行…"
            @keydown.enter.exact.prevent="handleRagSend"
          />
          <div class="composer__bar">
            <div class="composer__left">
              <el-popover placement="top-start" :width="300" trigger="click" popper-class="file-popover">
                <template #reference>
                  <button class="tool-btn" type="button">
                    <el-icon :size="15"><Paperclip /></el-icon>
                    <span>知识库引用</span>
                    <span class="tool-btn__count" v-if="selectedFiles.length">{{ selectedFiles.length }}</span>
                  </button>
                </template>
                <p class="popover-title">选择检索范围</p>
                <el-input v-model="fileKeyword" size="small" placeholder="搜索文件名" clearable class="popover-search" />
                <div class="popover-list">
                  <div
                    v-for="file in filteredFiles"
                    :key="file.id"
                    class="popover-item"
                    @click="toggleFile(file)"
                  >
                    <el-checkbox :model-value="selectedFiles.includes(String(file.id))" @click.stop />
                    <span class="popover-item__name">{{ file.fileName }}</span>
                  </div>
                  <p v-if="filteredFiles.length === 0" class="popover-empty">没有匹配的文件</p>
                </div>
              </el-popover>
              <span class="composer__hint">
                {{ selectedFiles.length ? `已限定 ${selectedFiles.length} 份文档` : '未限定范围，将检索全部知识库' }}
              </span>
            </div>
            <el-button
              type="primary"
              class="send-btn"
              :loading="isLoading"
              :disabled="!userInput.trim()"
              @click="handleRagSend"
            >
              <el-icon v-if="!isLoading" :size="15"><Promotion /></el-icon>
              <span>发送</span>
            </el-button>
          </div>
        </div>
      </section>

      <!-- 知识库侧栏 -->
      <aside class="chat-side">
        <div class="side-head">
          <div>
            <h4>知识库文档</h4>
            <p>{{ knowledgeFiles.length }} 份文件可用</p>
          </div>
          <el-tag size="small" effect="plain" round>RAG</el-tag>
        </div>
        <el-input v-model="sideKeyword" size="small" placeholder="搜索文档…" clearable class="side-search">
          <template #prefix><el-icon><Search /></el-icon></template>
        </el-input>
        <div class="side-list">
          <div
            v-for="file in sideFiles"
            :key="file.id"
            class="side-item"
            :class="{ 'is-checked': selectedFiles.includes(String(file.id)) }"
            @click="toggleFile(file)"
          >
            <el-checkbox :model-value="selectedFiles.includes(String(file.id))" @click.stop />
            <span class="side-item__icon">{{ fileExt(file.fileName) }}</span>
            <span class="side-item__name" :title="file.fileName">{{ file.fileName }}</span>
          </div>
          <p v-if="sideFiles.length === 0" class="side-empty">暂无文档，先去「我的知识库」上传</p>
        </div>
        <p class="side-tip">
          <el-icon :size="13"><InfoFilled /></el-icon>
          <span>勾选文档后提问<br />回答将限定在所选文档范围内</span>
        </p>
      </aside>
    </div>

    <!-- 原文件查看 / 定位弹窗 -->
    <el-dialog
      v-model="sourceViewer.visible"
      :title="sourceViewer.fileName || '原文件'"
      width="min(1080px, 94vw)"
      top="5vh"
      class="source-viewer-dialog"
      append-to-body
      destroy-on-close
      @closed="closeSourceViewer"
    >
      <div v-loading="sourceViewer.loading" class="source-viewer">
        <div class="source-viewer__bar">
          <span class="source-viewer__icon">{{ fileExt(sourceViewer.fileName) }}</span>
          <span class="source-viewer__meta">
            <template v-if="sourceViewer.fileType === 'pdf'">
              <span v-if="sourceViewer.page" class="source-viewer__chip is-hit">
                第 {{ sourceViewer.page }} 页<template v-if="sourceViewer.totalPages"> / 共 {{ sourceViewer.totalPages }} 页</template>
              </span>
              <span v-else-if="sourceViewer.totalPages" class="source-viewer__chip">共 {{ sourceViewer.totalPages }} 页</span>
            </template>
            <span v-else-if="sourceViewer.fileType === 'text' && sourceViewer.located" class="source-viewer__chip is-hit">
              已定位到原文第 {{ sourceViewer.start + 1 }} 字起并高亮
            </span>
            <span v-else-if="sourceViewer.fileType === 'image'" class="source-viewer__chip">图片预览</span>
          </span>
          <span class="source-viewer__actions">
            <button
              v-if="sourceViewer.previewUrl && (sourceViewer.fileType === 'pdf' || sourceViewer.fileType === 'image')"
              type="button"
              class="source-viewer__btn"
              @click="openSourceExternally"
            >
              新窗口打开
            </button>
            <button
              type="button"
              class="source-viewer__btn is-primary"
              :disabled="sourceViewer.loading || !sourceViewer.fileId"
              @click="downloadSourceFile(sourceViewer.fileId, sourceViewer.fileName)"
            >
              下载原文件
            </button>
          </span>
        </div>
        <p v-if="sourceViewer.message" class="source-viewer__notice">{{ sourceViewer.message }}</p>
        <iframe
          v-if="sourceViewer.fileType === 'pdf' && sourceViewer.previewUrl"
          :src="sourceViewer.previewUrl"
          class="source-viewer__frame"
          title="原文件预览"
        ></iframe>
        <div
          v-else-if="sourceViewer.fileType === 'image' && sourceViewer.previewUrl"
          class="source-viewer__image-wrap"
        >
          <img :src="sourceViewer.previewUrl" :alt="sourceViewer.fileName" class="source-viewer__image" />
        </div>
        <pre v-else-if="sourceViewer.fileType === 'text'" ref="sourceTextRef" class="source-viewer__text"><template v-if="sourceHit"><span>{{ sourceBefore }}</span><mark ref="sourceMarkRef" class="source-viewer__mark">{{ sourceHit }}</mark><span>{{ sourceAfter }}</span></template><template v-else>{{ sourceViewer.text }}</template></pre>
        <div v-else-if="!sourceViewer.loading" class="source-viewer__empty">
          暂不支持在线预览该格式，请下载原文件查看。
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { marked } from 'marked'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ChatApi, submitFeedbackApi, type ChatMessage, type GroundingResult, type RagRouteMeta, type SourceReference } from '@/api/ChatApi'
import { locateSourceApi, fetchSourceBlobApi, type SourceLocateResult } from '@/api/SourceFileApi'
import { getStreamChat } from '@/api/StreamApi'
import { queryFileApi } from '@/api/KnowHubApi'
import {
  createSessionApi,
  listSessionsApi,
  listMessagesApi,
  deleteSessionApi,
  type ChatSessionInfo,
} from '@/api/SessionApi'
import { StoreFile } from '@/api/data'
import PageHeader from '@/components/PageHeader.vue'

const messages = ref<ChatMessage[]>([])
const userInput = ref('')
const isLoading = ref(false)
const messageContainer = ref<HTMLElement | null>(null)
const knowledgeFiles = ref<StoreFile[]>([])
const selectedFiles = ref<string[]>([])
const fileKeyword = ref('')
const sideKeyword = ref('')
/** 当前展开 SQL 的消息下标 */
const expandedSql = ref<number | null>(null)
const toggleSql = (index: number) => {
  expandedSql.value = expandedSql.value === index ? null : index
}

/** 引用来源：按文档聚合，默认只展示正文真正引用过的片段，避免把召回噪声全部铺开 */
interface RefGroup {
  key: string
  fileName: string
  refs: SourceReference[]
  citedRefs: SourceReference[]
}
/** 是否展开「全部召回」（未在正文标注的片段） */
const showAllRefs = ref<Record<number, boolean>>({})
/** 文档分组展开状态 */
const expandedGroups = ref<Record<string, boolean>>({})
const activeRef = ref<string | null>(null)
let activeRefTimer: ReturnType<typeof setTimeout> | null = null
const refKey = (msgIdx: number, refIdx: number) => `${msgIdx}-${refIdx}`
const formatScore = (score: number) => (score <= 1 ? score.toFixed(2) : score.toFixed(1))

/** 生成后校验问题的分类标签 */
const groundingTag = (type: string) => {
  if (type === 'NUMBER') return '数字'
  if (type === 'CITATION') return '引用'
  if (type === 'CLAIM') return '依据'
  return '校验'
}

/** 回答反馈：qaId 来自 SSE qa 事件或历史消息 meta.qaId */
const feedbackIdOf = (message: ChatMessage): number | null => message.qaId ?? message.meta?.qaId ?? null
const feedbackOf = (message: ChatMessage): string => message.feedback || message.meta?.feedback || ''
const submitFeedback = async (message: ChatMessage, rating: 'UP' | 'DOWN') => {
  const id = feedbackIdOf(message)
  if (!id) return
  const prev = feedbackOf(message)
  if (prev === rating) return
  try {
    const res: any = await submitFeedbackApi({ id, rating })
    if (res?.code === 0) {
      message.feedback = rating
      ElMessage.success(rating === 'UP' ? '感谢认可，反馈已记录' : '已记录反馈，我们会持续改进')
    } else {
      ElMessage.error(res?.message || '提交反馈失败')
    }
  } catch (e) {
    console.error('提交反馈失败:', e)
    ElMessage.error('提交反馈失败')
  }
}

/** 提取正文中真实出现的 [n] 引用编号（兼容历史消息与正在流式输出的内容） */
const CITE_PATTERN = /\[(\d{1,2})\](?!\()/g
const citedSetOf = (content?: string) => {
  const set = new Set<number>()
  if (!content) return set
  CITE_PATTERN.lastIndex = 0
  let match: RegExpExecArray | null
  while ((match = CITE_PATTERN.exec(content)) !== null) {
    set.add(Number(match[1]))
  }
  return set
}

const refGroupKeyOf = (msgIdx: number, group: RefGroup) => `${msgIdx}-${group.key}`
const isGroupOpen = (msgIdx: number, group: RefGroup) => Boolean(expandedGroups.value[refGroupKeyOf(msgIdx, group)])
const toggleGroup = (msgIdx: number, group: RefGroup) => {
  const key = refGroupKeyOf(msgIdx, group)
  expandedGroups.value[key] = !expandedGroups.value[key]
}
/** 按文件名把引用分片聚合；引用过的分组排前面 */
const allRefGroups = (message: ChatMessage): RefGroup[] => {
  const refs = message.role === 'assistant' ? message.meta?.references || [] : []
  const cited = citedSetOf(message.content)
  const map = new Map<string, RefGroup>()
  for (const ref of refs) {
    if (!ref || ref.index == null) continue
    const fileName = ref.fileName || '未知来源'
    let group = map.get(fileName)
    if (!group) {
      group = { key: fileName, fileName, refs: [], citedRefs: [] }
      map.set(fileName, group)
    }
    group.refs.push(ref)
    if (cited.has(ref.index)) group.citedRefs.push(ref)
  }
  const groups = Array.from(map.values())
  const firstNo = (list: SourceReference[]) => list.reduce((min, r) => Math.min(min, r.index), Number.MAX_SAFE_INTEGER)
  groups.sort((a, b) => {
    const aCited = a.citedRefs.length > 0
    const bCited = b.citedRefs.length > 0
    if (aCited !== bCited) return aCited ? -1 : 1
    return (aCited ? firstNo(a.citedRefs) : firstNo(a.refs)) - (bCited ? firstNo(b.citedRefs) : firstNo(b.refs))
  })
  return groups
}
/** 当前分组实际展示的片段：默认只含被正文引用的片段，开启「全部召回」后展示该文档所有检索片段 */
const groupShownRefs = (group: RefGroup, msgIdx: number): SourceReference[] => {
  if (showAllRefs.value[msgIdx]) return group.refs
  return group.citedRefs.length ? group.citedRefs : group.refs
}
/** 默认只展示有正文引用的文档分组；模型没标 [n] 时退化为展示前 3 篇参考文档 */
const visibleRefGroups = (message: ChatMessage, msgIdx: number): RefGroup[] => {
  const groups = allRefGroups(message)
  if (showAllRefs.value[msgIdx]) return groups
  const citedGroups = groups.filter((g) => g.citedRefs.length > 0)
  return citedGroups.length ? citedGroups : groups.slice(0, 3)
}
const isRefCited = (message: ChatMessage, refIdx: number) => citedSetOf(message.content).has(refIdx)
const refsSummary = (message: ChatMessage) => {
  const refs = message.meta?.references || []
  const cited = citedSetOf(message.content)
  const citedRefs = refs.filter((r) => cited.has(r.index))
  if (!citedRefs.length) return `参考 ${refs.length} 个片段`
  const docs = new Set(citedRefs.map((r) => r.fileName || '未知来源')).size
  return `正文引用 ${citedRefs.length} 个片段 · ${docs} 篇文档`
}
const hasUncitedRefs = (message: ChatMessage) => {
  const refs = message.meta?.references || []
  const cited = citedSetOf(message.content)
  const citedCount = refs.filter((r) => cited.has(r.index)).length
  return citedCount > 0 && refs.length > citedCount
}
const toggleAllRefs = (msgIdx: number) => {
  showAllRefs.value[msgIdx] = !showAllRefs.value[msgIdx]
}

/* ---------------- 原文件查看 / 下载 / 定位 ---------------- */
const sourceTextRef = ref<HTMLElement | null>(null)
const sourceMarkRef = ref<HTMLElement | null>(null)
const sourceViewer = reactive({
  visible: false,
  loading: false,
  fileName: '',
  fileId: '',
  fileType: '',
  previewUrl: '',
  page: null as number | null,
  totalPages: null as number | null,
  located: false,
  start: 0,
  end: 0,
  text: '',
  message: '',
})
let sourceObjectUrl = ''

/** 解析引用对应的知识库文件 ID：优先用引用自带的 fileId，历史数据按文件名回查文件列表 */
const resolveSourceFileId = (ref?: SourceReference | null) => {
  if (!ref) return ''
  if (ref.fileId) return String(ref.fileId)
  const hit = knowledgeFiles.value.find((f) => f.fileName === ref.fileName)
  return hit ? String(hit.id) : ''
}

/** 结构化表引用不是具体分片，不提供「定位原文」，仅支持查看/下载原文件 */
const canLocateRef = (ref: SourceReference) =>
  ref.type !== 'structured' && (ref.chunkIndex != null || Boolean(ref.content || ref.snippet))

const revokeSourcePreview = () => {
  if (sourceObjectUrl) {
    URL.revokeObjectURL(sourceObjectUrl)
    sourceObjectUrl = ''
  }
  sourceViewer.previewUrl = ''
}

const blobErrorMessage = async (blob: unknown): Promise<string | null> => {
  if (!(blob instanceof Blob) || !blob.type.includes('json')) return null
  try {
    const text = await blob.text()
    const json = JSON.parse(text)
    return json?.message || json?.msg || null
  } catch {
    return null
  }
}

const extractRequestError = async (err: any, fallback: string): Promise<string> => {
  const data = err?.response?.data
  if (data instanceof Blob) {
    const msg = await blobErrorMessage(data)
    if (msg) return msg
  }
  if (typeof data === 'string' && data) return data
  return err?.message || fallback
}

const sourceBefore = computed(() => {
  if (sourceViewer.fileType !== 'text' || !sourceViewer.located) return ''
  return sourceViewer.text.slice(0, sourceViewer.start)
})
const sourceHit = computed(() => {
  if (sourceViewer.fileType !== 'text' || !sourceViewer.located) return ''
  return sourceViewer.text.slice(sourceViewer.start, sourceViewer.end)
})
const sourceAfter = computed(() => {
  if (sourceViewer.fileType !== 'text') return ''
  return sourceViewer.located ? sourceViewer.text.slice(sourceViewer.end) : sourceViewer.text
})

/** 下载原文件（保留原始文件名） */
const downloadSourceFile = async (fileId: string, fileName?: string) => {
  if (!fileId) return
  try {
    const res: any = await fetchSourceBlobApi(fileId, 'download')
    const blob = res instanceof Blob ? res : (res?.data as Blob)
    const jsonMsg = await blobErrorMessage(blob)
    if (jsonMsg) throw new Error(jsonMsg)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName || 'download'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
    ElMessage({ type: 'success', message: `已开始下载：${fileName || '原文件'}`, duration: 1800 })
  } catch (err: any) {
    ElMessage({ type: 'error', message: await extractRequestError(err, '下载原文件失败，请稍后重试') })
  }
}

const downloadSourceRef = (ref?: SourceReference | null) => {
  if (!ref) return
  const fileId = resolveSourceFileId(ref)
  if (!fileId) {
    ElMessage({ type: 'warning', message: '未找到该来源对应的知识库文件，可能已被删除' })
    return
  }
  downloadSourceFile(fileId, ref.fileName)
}

/** 打开原文件查看器并定位分片：PDF 跳到对应页，文本类高亮原文片段 */
const openSourceViewer = async (ref?: SourceReference | null) => {
  if (!ref) return
  const fileId = resolveSourceFileId(ref)
  if (!fileId) {
    ElMessage({ type: 'warning', message: '未找到该来源对应的知识库文件，可能已被删除' })
    return
  }
  revokeSourcePreview()
  Object.assign(sourceViewer, {
    visible: true,
    loading: true,
    fileName: ref.fileName || '原文件',
    fileId,
    fileType: '',
    previewUrl: '',
    page: null,
    totalPages: null,
    located: false,
    start: 0,
    end: 0,
    text: '',
    message: '',
  })
  try {
    const res: any = await locateSourceApi({
      fileId,
      chunkIndex: ref.chunkIndex,
      needle: ref.content || ref.snippet || undefined,
    })
    if (!res || res.code !== 0 || !res.data) {
      throw new Error(res?.message || '原文件定位失败')
    }
    const data = res.data as SourceLocateResult
    sourceViewer.fileType = data.fileType || 'other'
    if (data.fileName) sourceViewer.fileName = data.fileName
    sourceViewer.page = data.page ?? null
    sourceViewer.totalPages = data.totalPages ?? null
    sourceViewer.located = Boolean(data.located)
    sourceViewer.start = data.start ?? 0
    sourceViewer.end = data.end ?? 0
    sourceViewer.text = data.text || ''
    sourceViewer.message = data.message || ''

    if (data.fileType === 'pdf' || data.fileType === 'image') {
      const blobRes: any = await fetchSourceBlobApi(fileId, 'preview')
      const blob = blobRes instanceof Blob ? blobRes : (blobRes?.data as Blob)
      const jsonMsg = await blobErrorMessage(blob)
      if (jsonMsg) throw new Error(jsonMsg)
      sourceObjectUrl = URL.createObjectURL(blob)
      sourceViewer.previewUrl =
        data.fileType === 'pdf' && data.page
          ? `${sourceObjectUrl}#page=${data.page}&zoom=page-width`
          : sourceObjectUrl
    }
    sourceViewer.loading = false
    if (data.fileType === 'text' && data.located) {
      await nextTick()
      sourceMarkRef.value?.scrollIntoView({ block: 'center' })
    }
  } catch (err: any) {
    sourceViewer.loading = false
    sourceViewer.fileType = sourceViewer.fileType || 'other'
    sourceViewer.message =
      sourceViewer.message || (await extractRequestError(err, '原文件加载失败，请稍后重试'))
  }
}

const openSourceExternally = () => {
  if (sourceViewer.previewUrl) {
    window.open(sourceViewer.previewUrl, '_blank', 'noopener')
  }
}

const closeSourceViewer = () => {
  revokeSourcePreview()
  sourceViewer.loading = false
  sourceViewer.text = ''
  sourceViewer.message = ''
}

const userInitial = (localStorage.getItem('userRole') || 'U').charAt(0).toUpperCase()

const suggestions = [
  '一年级一班有多少人？',
  '李辰晞是男生还是女生？',
  '总结企业办公室规章制度的主要内容',
  '公司考勤制度是怎么规定的？',
]

/** 加载知识库文件列表 */
const loadKnowledgeFiles = () => {
  const params = { page: 1, pageSize: 100, fileName: '' }
  queryFileApi(params)
    .then((res) => {
      if (res.code == 0) {
        knowledgeFiles.value = res.data.records || []
      } else {
        ElMessage({ type: 'error', message: res.message })
      }
    })
    .catch((err) => {
      ElMessage({ type: 'error', message: err })
    })
}

const filteredFiles = computed(() => {
  const kw = fileKeyword.value.trim().toLowerCase()
  return kw ? knowledgeFiles.value.filter((f) => f.fileName.toLowerCase().includes(kw)) : knowledgeFiles.value
})

const sideFiles = computed(() => {
  const kw = sideKeyword.value.trim().toLowerCase()
  return kw ? knowledgeFiles.value.filter((f) => f.fileName.toLowerCase().includes(kw)) : knowledgeFiles.value
})

/** 勾选 / 取消勾选知识库文件 */
const toggleFile = (file: StoreFile) => {
  const id = String(file.id)
  const idx = selectedFiles.value.indexOf(id)
  if (idx > -1) {
    selectedFiles.value.splice(idx, 1)
  } else {
    selectedFiles.value.push(id)
  }
}

const removeSelectedFile = (id: string) => {
  const idx = selectedFiles.value.indexOf(id)
  if (idx > -1) selectedFiles.value.splice(idx, 1)
}

const getFileNameById = (id: string) => {
  const file = knowledgeFiles.value.find((f) => String(f.id) === id)
  return file ? file.fileName : '未知文件'
}

/** 取文件后缀作为类型标识 */
const fileExt = (name: string) => {
  const ext = name.split('.').pop() || ''
  return (ext.length > 4 ? ext.slice(0, 4) : ext).toUpperCase() || 'DOC'
}

const useSuggestion = (text: string) => {
  userInput.value = text
  handleRagSend()
}

/** RAG 问答 */
const handleRagSend = async () => {
  if (!userInput.value.trim() || isLoading.value) return
  await sendMessage(ChatApi.RagChat)
}

/* ---------------- 会话管理 ---------------- */
const sessions = ref<ChatSessionInfo[]>([])
/** 当前激活会话，null 表示新对话（首次发送时懒创建） */
const activeSessionId = ref<number | null>(null)

/** 加载会话列表，并默认选中最近一个 */
const loadSessions = async (selectLatest = true) => {
  try {
    const res: any = await listSessionsApi()
    if (res.code === 0) {
      sessions.value = res.data || []
      if (selectLatest && activeSessionId.value === null && sessions.value.length > 0) {
        await switchSession(sessions.value[0].id)
      }
    }
  } catch (err) {
    console.error('加载会话列表失败:', err)
  }
}

/** 切换会话：加载该会话历史消息 */
const switchSession = async (sessionId: number) => {
  if (isLoading.value) return
  activeSessionId.value = sessionId
  messages.value = []
  expandedSql.value = null
  showAllRefs.value = {}
  expandedGroups.value = {}
  activeRef.value = null
  try {
    const res: any = await listMessagesApi(sessionId)
    if (res.code === 0) {
      messages.value = (res.data || []).map((m: any) => {
        let meta: RagRouteMeta | undefined
        if (m.meta) {
          try {
            meta = typeof m.meta === 'string' ? (JSON.parse(m.meta) as RagRouteMeta) : (m.meta as RagRouteMeta)
          } catch {
            meta = undefined
          }
        }
        return {
          role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
          content: m.content,
          meta,
          qaId: meta?.qaId,
          feedback: meta?.feedback === 'UP' || meta?.feedback === 'DOWN' ? meta.feedback : '',
        }
      })
      scrollToBottom()
    }
  } catch (err) {
    ElMessage({ type: 'error', message: '加载历史消息失败' })
  }
}

/** 新对话：不立即创建，首次发送时懒创建，避免产生空会话 */
const startNewChat = () => {
  if (isLoading.value) return
  activeSessionId.value = null
  messages.value = []
  expandedSql.value = null
  showAllRefs.value = {}
  expandedGroups.value = {}
  activeRef.value = null
}

/** 删除会话 */
const handleDeleteSession = async (session: ChatSessionInfo) => {
  try {
    await ElMessageBox.confirm(`确定删除会话「${session.title || '新对话'}」吗？聊天记录将不可恢复。`, '删除会话', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      confirmButtonClass: 'el-button--danger',
    })
    const res: any = await deleteSessionApi(session.id)
    if (res.code === 0) {
      sessions.value = sessions.value.filter((s) => s.id !== session.id)
      if (activeSessionId.value === session.id) {
        startNewChat()
      }
      ElMessage({ type: 'success', message: '会话已删除' })
    } else {
      ElMessage({ type: 'error', message: res.message || '删除失败' })
    }
  } catch {
    /* 用户取消 */
  }
}

/** 发送前若无会话则懒创建，返回会话 ID */
const ensureSession = async (firstQuestion: string): Promise<number | null> => {
  if (activeSessionId.value !== null) return activeSessionId.value
  try {
    const res: any = await createSessionApi(firstQuestion)
    if (res.code === 0) {
      activeSessionId.value = res.data.id
      sessions.value.unshift(res.data)
      return res.data.id
    }
    ElMessage({ type: 'error', message: res.message || '创建会话失败' })
  } catch (err) {
    console.error('创建会话失败:', err)
    ElMessage({ type: 'error', message: '创建会话失败' })
  }
  return null
}

const sendMessage = async (url: string) => {
  const currentInput = userInput.value
  messages.value.push({ role: 'user', content: currentInput })
  userInput.value = ''
  isLoading.value = true

  // 无激活会话则懒创建（标题取首条提问）
  const sessionId = await ensureSession(currentInput)

  messages.value.push({ role: 'assistant', content: '', isTyping: true })
  const reactiveMessage = messages.value[messages.value.length - 1]
  scrollToBottom()

  // 选中的文件 → 文件名列表，作为检索范围
  const fileSources = selectedFiles.value
    .map((id) => getFileNameById(id))
    .filter((name) => name !== '未知文件')

  // 看门狗：45 秒无任何数据则强制结束，避免流卡死导致无限 loading
  let watchdog: ReturnType<typeof setTimeout> | null = null
  watchdog = setTimeout(() => {
    if (isLoading.value && !reactiveMessage.content) {
      reactiveMessage.content = '响应超时，请稍后重试。'
      isLoading.value = false
      reactiveMessage.isTyping = false
    }
  }, 45000)

  const clearWatchdog = () => {
    if (watchdog) {
      clearTimeout(watchdog)
      watchdog = null
    }
  }
  const onMessage = (value: any) => {
    // 任意事件（包括 meta）都说明服务端已开始响应，取消超时看门狗
    clearWatchdog()
    if (value.event === 'qa') {
      try {
        const qa = JSON.parse(value.data)
        if (qa && qa.id != null) {
          reactiveMessage.qaId = Number(qa.id)
        }
      } catch (e) {
        console.warn('解析问答日志 ID 失败:', e)
      }
      return
    }
    if (value.event === 'meta') {
      try {
        reactiveMessage.meta = JSON.parse(value.data) as RagRouteMeta
      } catch (e) {
        console.warn('解析路由信息失败:', e)
      }
      scrollToBottom()
      return
    }
    if (value.event === 'grounding') {
      try {
        const grounding = JSON.parse(value.data) as GroundingResult
        if (reactiveMessage.meta) {
          reactiveMessage.meta.grounding = grounding
        } else {
          reactiveMessage.meta = { mode: '', modeLabel: '', grounding }
        }
      } catch (e) {
        console.warn('解析回答校验结果失败:', e)
      }
      scrollToBottom()
      return
    }
    if (value.event === 'revision') {
      // 服务端补齐行内引用后下发修订全文，直接替换流式输出内容
      if (typeof value.data === 'string' && value.data) {
        reactiveMessage.content = value.data
      }
      scrollToBottom()
      return
    }
    if (value.event === 'done') return
    if (value.data) {
      reactiveMessage.content += value.data
    }
    scrollToBottom()
  }
  const onError = (error: any) => {
    clearWatchdog()
    console.error('Error:', error)
    // 保留已生成的部分回答，避免把已展示内容整段覆盖掉
    if (!reactiveMessage.content) {
      reactiveMessage.content = '抱歉，发生了错误，请稍后重试。'
    } else {
      reactiveMessage.content += '\n\n（回答生成中断，请稍后重试）'
    }
    isLoading.value = false
    reactiveMessage.isTyping = false
  }
  const onClose = () => {
    clearWatchdog()
    isLoading.value = false
    reactiveMessage.isTyping = false
    // 刷新会话列表（标题、活跃时间排序可能变化）
    loadSessions(false)
  }

  if (fileSources.length > 0) {
    getStreamChat(currentInput, url, onMessage, onError, onClose, fileSources, sessionId ?? undefined)
  } else {
    getStreamChat(currentInput, url, onMessage, onError, onClose, undefined, sessionId ?? undefined)
  }
}

const scrollToBottom = () => {
  const container = messageContainer.value
  if (!container) return
  container.scrollTop = container.scrollHeight
  setTimeout(() => {
    container.scrollTop = container.scrollHeight
  }, 100)
}

const copyMessage = async (content: string) => {
  try {
    await navigator.clipboard.writeText(content)
    ElMessage({ message: '已复制到剪贴板', type: 'success', duration: 1600 })
  } catch {
    ElMessage({ message: '复制失败', type: 'error', duration: 1600 })
  }
}

const clearMessages = () => {
  // 兼容保留：与新对话同语义
  startNewChat()
}

const renderMarkdown = (content: string) => {
  try {
    return marked(content, { breaks: true, gfm: true })
  } catch (error) {
    console.error('Markdown parsing error:', error)
    return content
  }
}

/** 渲染回答：把正文中的 [n] 标注（仅当 n 命中本轮 references）转成可点击的溯源引用 */
const renderMessage = (message: ChatMessage, messageIndex: number) => {
  const rendered = renderMarkdown(message.content || '')
  const html = typeof rendered === 'string' ? rendered : ''
  const refs = message.role === 'assistant' ? message.meta?.references || [] : []
  if (!refs.length) return html
  const valid = new Set(refs.map((r) => r.index))
  return html.replace(/\[(\d{1,2})\](?!\()/g, (_match: string, num: string) => {
    const n = Number(num)
    // 只保留本轮真实存在的引用编号；模型臆造的 [n] 直接剔除，避免误导演示
    if (!valid.has(n)) return ''
    return `<sup class="cite-ref" data-cite="${n}" data-msg="${messageIndex}" title="查看来源片段 ${n}">[${n}]</sup>`
  })
}

/** 点击正文 [n]：展开对应溯源片段、滚动定位并短暂高亮 */
const handleBubbleClick = (event: MouseEvent, messageIndex: number) => {
  const target = event.target as HTMLElement | null
  const cite = target?.closest?.('[data-cite]') as HTMLElement | null
  if (!cite) return
  const refNo = Number(cite.getAttribute('data-cite'))
  if (!refNo) return
  event.preventDefault()
  // 点击 [n] 时先展开所属文档分组（若该分组默认被折叠），再滚动定位到具体片段并高亮
  const message = messages.value[messageIndex]
  if (message?.meta?.references) {
    const ref = message.meta.references.find((r) => r.index === refNo)
    if (ref) {
      const group = allRefGroups(message).find((g) => g.key === (ref.fileName || '未知来源'))
      if (group) expandedGroups.value[refGroupKeyOf(messageIndex, group)] = true
    }
  }
  const key = refKey(messageIndex, refNo)
  activeRef.value = key
  if (activeRefTimer) clearTimeout(activeRefTimer)
  activeRefTimer = setTimeout(() => {
    activeRef.value = null
  }, 2600)
  nextTick(() => {
    const el = messageContainer.value?.querySelector(
      `.ref-card[data-msg="${messageIndex}"][data-ref="${refNo}"]`
    ) as HTMLElement | null
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  })
}

onMounted(() => {
  loadKnowledgeFiles()
  // 加载历史会话并默认选中最近一个，刷新后不再丢聊天记录
  loadSessions()
})
</script>

<style scoped>
.chat-page {
  height: calc(100vh - var(--topbar-height));
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 20px 28px 20px;
  max-width: var(--content-max-width);
  margin: 0 auto;
  box-sizing: border-box;
}

.chat-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

/* ---------------- 会话列表侧栏 ---------------- */
.session-side {
  width: 232px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--border-light);
  background: var(--bg-subtle);
  min-height: 0;
}
.new-chat-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin: 14px 12px 10px;
  height: 34px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--brand-200);
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.16s ease;
}
.new-chat-btn:hover {
  background: var(--brand-100);
  border-color: var(--brand-500);
}
.session-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.session-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 9px;
  border-radius: var(--radius-xs);
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.14s ease;
}
.session-item:hover {
  background: var(--bg-surface);
  border-color: var(--border-light);
}
.session-item.is-active {
  background: var(--brand-50);
  border-color: var(--brand-100);
}
.session-item__icon {
  color: var(--text-tertiary);
  flex-shrink: 0;
}
.session-item.is-active .session-item__icon {
  color: var(--brand-600);
}
.session-item__title {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  color: var(--text-regular);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.session-item.is-active .session-item__title {
  color: var(--brand-700);
  font-weight: 550;
}
.session-item__del {
  flex-shrink: 0;
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  padding: 3px;
  border-radius: 4px;
  opacity: 0;
  transition: opacity 0.14s ease, color 0.14s ease;
}
.session-item:hover .session-item__del {
  opacity: 1;
}
.session-item__del:hover {
  color: var(--danger-600);
  background: var(--danger-50);
}
.session-empty {
  font-size: 12px;
  color: var(--text-tertiary);
  text-align: center;
  padding: 20px 0;
}

/* ---------------- 会话区 ---------------- */
.chat-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 26px 28px 10px;
  scroll-behavior: smooth;
}

/* 欢迎态 */
.welcome {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 20px;
}
.welcome__mark {
  width: 64px;
  height: 64px;
  border-radius: 18px;
  background: var(--brand-50);
  color: var(--brand-600);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 18px;
  border: 1px solid var(--brand-100);
}
.welcome h2 {
  font-size: 20px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--text-primary);
}
.welcome p {
  margin-top: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}
.welcome__chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 26px;
  max-width: 620px;
}
.suggest-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 14px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-base);
  background: var(--bg-surface);
  color: var(--text-regular);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.16s ease;
}
.suggest-chip:hover {
  border-color: var(--brand-200);
  background: var(--brand-50);
  color: var(--brand-700);
}

/* 消息 */
.msg {
  display: flex;
  gap: 12px;
  margin-bottom: 22px;
  max-width: 86%;
}
.msg--user {
  flex-direction: row-reverse;
  margin-left: auto;
}
.msg__avatar {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12.5px;
  font-weight: 600;
}
.msg--user .msg__avatar {
  background: var(--brand-gradient);
  color: #fff;
}
.msg--assistant .msg__avatar {
  background: var(--brand-50);
  color: var(--brand-600);
  border: 1px solid var(--brand-100);
}
.msg__body {
  min-width: 0;
}
.msg__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: var(--text-tertiary);
  margin-bottom: 5px;
}
.msg--user .msg__meta {
  justify-content: flex-end;
}
.msg__copy {
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  cursor: pointer;
  padding: 2px;
  border-radius: 4px;
  opacity: 0;
  transition: opacity 0.16s ease, color 0.16s ease;
}
.msg:hover .msg__copy {
  opacity: 1;
}
.msg__copy:hover {
  color: var(--brand-600);
  background: var(--brand-50);
}
.msg__bubble {
  padding: 11px 15px;
  border-radius: 12px;
  font-size: 13.8px;
  line-height: 1.75;
  word-break: break-word;
  overflow-wrap: anywhere;
}
.msg--assistant .msg__bubble {
  background: var(--bg-subtle);
  border: 1px solid var(--border-light);
  color: var(--text-primary);
  border-top-left-radius: 4px;
}
.msg--user .msg__bubble {
  background: var(--brand-600);
  color: #fff;
  border-top-right-radius: 4px;
}

/* 思考中动画 */
.msg__bubble--thinking {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 14px 16px;
}
.msg__bubble--thinking span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--brand-400, #818cf8);
  animation: blink 1.2s infinite ease-in-out;
}
.msg__bubble--thinking span:nth-child(2) {
  animation-delay: 0.18s;
}
.msg__bubble--thinking span:nth-child(3) {
  animation-delay: 0.36s;
}
@keyframes blink {
  0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
  40% { opacity: 1; transform: translateY(-2px); }
}

/* Markdown 排版 */
.msg__bubble :deep(p) {
  margin: 0 0 8px;
}
.msg__bubble :deep(p:last-child) {
  margin-bottom: 0;
}
.msg__bubble :deep(h1),
.msg__bubble :deep(h2),
.msg__bubble :deep(h3),
.msg__bubble :deep(h4) {
  margin: 14px 0 8px;
  font-weight: 650;
  line-height: 1.4;
}
.msg__bubble :deep(h1) { font-size: 17px; }
.msg__bubble :deep(h2) { font-size: 16px; }
.msg__bubble :deep(h3) { font-size: 14.5px; }
.msg__bubble :deep(ul),
.msg__bubble :deep(ol) {
  padding-left: 20px;
  margin: 8px 0;
}
.msg__bubble :deep(li) {
  margin: 3px 0;
}
.msg__bubble :deep(pre) {
  background: #0f172a;
  color: #e2e8f0;
  padding: 14px 16px;
  border-radius: 10px;
  overflow-x: auto;
  font-size: 12.5px;
  line-height: 1.6;
  margin: 10px 0;
}
.msg__bubble :deep(pre code) {
  background: transparent;
  padding: 0;
  color: inherit;
  font-family: var(--font-mono);
}
.msg__bubble :deep(code) {
  font-family: var(--font-mono);
  font-size: 12.5px;
  background: rgba(99, 102, 241, 0.08);
  color: var(--brand-700);
  padding: 1.5px 5px;
  border-radius: 5px;
}
.msg__bubble :deep(blockquote) {
  margin: 10px 0;
  padding: 4px 0 4px 12px;
  border-left: 3px solid var(--brand-200);
  color: var(--text-secondary);
}
.msg__bubble :deep(table) {
  border-collapse: collapse;
  width: 100%;
  margin: 10px 0;
  font-size: 12.8px;
}
.msg__bubble :deep(th),
.msg__bubble :deep(td) {
  border: 1px solid var(--border-base);
  padding: 6px 10px;
  text-align: left;
}
.msg__bubble :deep(th) {
  background: var(--bg-subtle);
  font-weight: 600;
}
.msg__bubble :deep(a) {
  color: var(--brand-600);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.msg--user .msg__bubble :deep(a) {
  color: #fff;
}

/* ---------------- 路由与模式信息 ---------------- */
.route-badge {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.01em;
  border: 1px solid transparent;
}
.route-badge--vector {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #475569;
}
.route-badge--scoped_vector {
  background: var(--brand-50);
  border-color: var(--brand-100);
  color: var(--brand-700);
}
.route-badge--structured_sql {
  background: #ecfdf5;
  border-color: #a7f3d0;
  color: #047857;
}
.route-badge--map_reduce {
  background: #fff7ed;
  border-color: #fed7aa;
  color: #c2410c;
}
.route-badge--tool_calling {
  background: #f5f3ff;
  border-color: #ddd6fe;
  color: #6d28d9;
}
.route-info {
  margin-top: 6px;
  max-width: 100%;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-tertiary);
}
.route-info__line {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.route-info__reason {
  flex: 1;
  min-width: 0;
  text-wrap: pretty;
}
.route-info__toggle {
  flex-shrink: 0;
  border: none;
  background: transparent;
  padding: 0;
  font-family: inherit;
  font-size: 11.5px;
  color: var(--brand-600);
  cursor: pointer;
}
.route-info__toggle:hover {
  text-decoration: underline;
}
.route-info__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 5px;
}
.route-chip {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  padding: 1px 7px;
  border-radius: 6px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-light);
  color: var(--text-tertiary);
  font-size: 10.8px;
  line-height: 1.7;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.route-info__sql {
  margin: 6px 0 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: #0f172a;
  color: #e2e8f0;
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
  overflow-x: auto;
}
.route-info__fallback {
  margin: 5px 0 0;
  color: #c2410c;
}
.route-info__rewrite {
  margin: 5px 0 0;
  color: #2563eb;
}

/* ---------------- 回答反馈 ---------------- */
.feedback {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-tertiary);
}
.feedback__label {
  color: var(--text-secondary);
}
.feedback__btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 10px;
  border: 1px solid var(--border-base);
  border-radius: 999px;
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
  transition: all 0.16s ease;
}
.feedback__btn:hover {
  border-color: var(--brand-400, #93b4f5);
  color: var(--brand-600, #2463eb);
}
.feedback__btn--up {
  border-color: var(--brand-500, #3b82f6);
  background: var(--brand-50, #eff6ff);
  color: var(--brand-600, #2463eb);
}
.feedback__btn--down {
  border-color: #f59e0b;
  background: #fffbeb;
  color: #b45309;
}

/* ---------------- 回答生成后校验 ---------------- */
.grounding {
  margin-top: 8px;
  max-width: 100%;
  padding: 7px 10px;
  border: 1px solid var(--border-light);
  border-radius: 8px;
  background: var(--bg-subtle);
  color: var(--text-tertiary);
  font-size: 11.5px;
  line-height: 1.6;
}
.grounding--warn {
  border-color: rgba(234, 88, 12, 0.35);
  background: rgba(234, 88, 12, 0.07);
}
.grounding__head {
  display: flex;
  align-items: baseline;
  gap: 7px;
}
.grounding__badge {
  flex-shrink: 0;
  font-weight: 500;
  color: var(--text-secondary);
}
.grounding--warn .grounding__badge {
  color: #c2410c;
}
.grounding__summary {
  flex: 1;
  min-width: 0;
  text-wrap: pretty;
}
.grounding__list {
  margin: 5px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.grounding__item {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}
.grounding__tag {
  flex-shrink: 0;
  padding: 0 5px;
  border: 1px solid var(--border-light);
  border-radius: 4px;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--text-tertiary);
}
.grounding__text {
  flex: 1;
  min-width: 0;
  word-break: break-word;
}
.grounding__more {
  margin: 4px 0 0;
}

/* ---------------- 来源溯源（分片级引用） ---------------- */
:deep(.cite-ref) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 16px;
  padding: 0 4px;
  margin: 0 1px;
  border-radius: 4px;
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  color: var(--brand-700);
  font-size: 10px;
  font-weight: 650;
  line-height: 1;
  vertical-align: super;
  cursor: pointer;
  user-select: none;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
:deep(.cite-ref:hover) {
  background: var(--brand-100);
  border-color: var(--brand-500);
  color: var(--brand-700);
}
.refs-panel {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-width: 100%;
}
.refs-panel__head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-tertiary);
}
.refs-panel__title {
  font-weight: 600;
  color: var(--text-secondary);
  letter-spacing: 0.01em;
}
.refs-panel__summary {
  font-size: 10.5px;
  color: var(--text-tertiary);
}
.refs-panel__more {
  margin-left: auto;
  flex-shrink: 0;
  padding: 0;
  border: none;
  background: transparent;
  font-size: 10.5px;
  color: var(--brand-600);
  cursor: pointer;
}
.refs-panel__more:hover {
  color: var(--brand-700);
  text-decoration: underline;
}
.ref-group {
  border: 1px solid var(--border-light);
  border-radius: 8px;
  background: var(--bg-subtle);
  overflow: hidden;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.ref-group.is-open {
  background: var(--bg-surface);
  border-color: var(--brand-200);
}
.ref-group__head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  min-width: 0;
  font-size: 11.5px;
  line-height: 1.5;
  cursor: pointer;
}
.ref-group__head:hover {
  background: var(--bg-surface);
}
.ref-group__icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 16px;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.ref-group__file {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-regular);
  font-weight: 550;
}
.ref-group__count {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  color: var(--brand-700);
  font-size: 10px;
  line-height: 1.6;
}
.ref-group__nos {
  display: inline-flex;
  gap: 2px;
  flex-shrink: 0;
}
.ref-group__nos sup {
  font-size: 9.5px;
  font-weight: 650;
  color: var(--brand-600);
  font-variant-numeric: tabular-nums;
}
.ref-group__actions {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  margin-left: auto;
}
.ref-group__action {
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid var(--border-light);
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 10px;
  line-height: 1.6;
  cursor: pointer;
  transition: all 0.14s ease;
}
.ref-group__action:hover {
  border-color: var(--brand-200);
  color: var(--brand-700);
  background: var(--brand-50);
}
.ref-group__toggle {
  margin-left: 2px;
  flex-shrink: 0;
  font-size: 10.5px;
  color: var(--brand-600);
}
.ref-group__snippet {
  margin: 0;
  padding: 0 10px 7px;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.ref-group__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 0 8px 8px;
}
.ref-card {
  padding: 7px 9px;
  border-radius: 6px;
  border: 1px solid var(--border-light);
  background: var(--bg-subtle);
  transition: border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
}
.ref-card.is-uncited {
  border-style: dashed;
  opacity: 0.85;
}
.ref-card.is-active {
  border-color: var(--brand-500);
  background: var(--bg-surface);
  box-shadow: 0 0 0 3px var(--brand-50);
}
.ref-card__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  font-size: 11px;
  line-height: 1.5;
}
.ref-card__no {
  flex-shrink: 0;
  font-weight: 700;
  color: var(--brand-700);
  font-variant-numeric: tabular-nums;
}
.ref-card__tag {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  color: var(--brand-700);
  font-size: 10px;
  line-height: 1.6;
}
.ref-card__tag--structured {
  background: #ecfdf5;
  border-color: #a7f3d0;
  color: #047857;
}
.ref-card__score {
  flex-shrink: 0;
  font-size: 10px;
  color: var(--text-tertiary);
  font-variant-numeric: tabular-nums;
}
.ref-card__uncited {
  flex-shrink: 0;
  padding: 0 5px;
  border-radius: 4px;
  border: 1px dashed var(--border-light);
  font-size: 10px;
  line-height: 1.6;
  color: var(--text-tertiary);
}
.ref-card__content {
  margin: 6px 0 0;
  padding: 7px 9px;
  border-radius: 5px;
  background: var(--bg-surface);
  border: 1px solid var(--border-light);
  color: var(--text-regular);
  font-family: inherit;
  font-size: 11.5px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 200px;
  overflow-y: auto;
}
.ref-card__meta {
  margin-top: 4px;
  font-size: 10.5px;
  color: var(--text-tertiary);
}
.ref-card__locate {
  margin-left: auto;
  flex-shrink: 0;
  padding: 1px 6px;
  border-radius: 4px;
  border: 1px solid var(--brand-100);
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 10px;
  line-height: 1.6;
  cursor: pointer;
  transition: all 0.14s ease;
}
.ref-card__locate:hover {
  border-color: var(--brand-300);
  background: var(--brand-100);
}
.route-tools {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 6px;
}
.route-tool {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 5px;
  padding: 4px 8px;
  border-radius: 7px;
  background: #faf5ff;
  border: 1px solid #ede9fe;
  font-size: 11px;
  line-height: 1.6;
  color: #5b21b6;
}
.route-tool__index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  border-radius: 999px;
  background: #ede9fe;
  color: #6d28d9;
  font-size: 9.5px;
  font-weight: 700;
  flex-shrink: 0;
}
.route-tool__name {
  font-weight: 600;
}
.route-tool__status {
  padding: 0 5px;
  border-radius: 999px;
  background: #ecfdf5;
  color: #047857;
  font-size: 10px;
  font-weight: 600;
}
.route-tool__status--failed {
  background: #fef2f2;
  color: #b91c1c;
}
.route-tool__detail {
  color: var(--text-tertiary);
  word-break: break-all;
}
.route-tool__detail--error {
  color: #b91c1c;
}

/* ---------------- 输入区 ---------------- */
.composer {
  border-top: 1px solid var(--border-light);
  padding: 14px 18px 16px;
  background: var(--bg-surface);
}
.composer__files {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.link-btn {
  border: none;
  background: transparent;
  color: var(--text-tertiary);
  font-size: 12px;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.link-btn:hover {
  color: var(--brand-600);
}
.composer__input :deep(.el-textarea__inner) {
  border-radius: var(--radius-md);
  border: 1px solid var(--border-base);
  box-shadow: none;
  padding: 11px 13px;
  font-size: 13.8px;
  line-height: 1.65;
  background: var(--bg-surface);
}
.composer__input :deep(.el-textarea__inner:focus) {
  border-color: var(--brand-500);
  box-shadow: 0 0 0 3px var(--brand-50);
}
.composer__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
}
.composer__left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-base);
  background: var(--bg-surface);
  color: var(--text-regular);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.16s ease;
  white-space: nowrap;
}
.tool-btn:hover {
  border-color: var(--brand-200);
  color: var(--brand-700);
  background: var(--brand-50);
}
.tool-btn__count {
  background: var(--brand-600);
  color: #fff;
  font-size: 10.5px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.composer__hint {
  font-size: 11.5px;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.send-btn {
  height: 34px;
  padding: 0 18px;
  border-radius: var(--radius-sm);
  font-weight: 550;
}

/* 引用弹层 */
.popover-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 8px;
}
.popover-search {
  margin-bottom: 8px;
}
.popover-list {
  max-height: 260px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.popover-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px;
  border-radius: var(--radius-xs);
  cursor: pointer;
  font-size: 12.5px;
}
.popover-item:hover {
  background: var(--bg-hover);
}
.popover-item__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-regular);
}
.popover-empty,
.side-empty {
  font-size: 12px;
  color: var(--text-tertiary);
  padding: 10px 6px;
  text-align: center;
}

/* ---------------- 右侧知识库 ---------------- */
.chat-side {
  width: 288px;
  flex-shrink: 0;
  border-left: 1px solid var(--border-light);
  background: var(--bg-subtle);
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.side-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 16px 18px 10px;
}
.side-head h4 {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}
.side-head p {
  font-size: 11.5px;
  color: var(--text-tertiary);
  margin-top: 2px;
}
.side-search {
  margin: 0 14px 10px;
}
.side-search :deep(.el-input__wrapper) {
  background: var(--bg-surface);
}
.side-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin: 0 12px 12px;
  padding: 8px;
  background: var(--bg-surface);
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.side-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: var(--radius-xs);
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.14s ease;
}
.side-item:hover {
  background: var(--bg-surface);
  border-color: var(--border-light);
}
.side-item.is-checked {
  background: var(--brand-50);
  border-color: var(--brand-100);
}
.side-item__icon {
  font-size: 9.5px;
  font-weight: 700;
  color: var(--brand-600);
  background: var(--bg-surface);
  border: 1px solid var(--brand-100);
  border-radius: 4px;
  padding: 2px 4px;
  letter-spacing: 0.02em;
  flex-shrink: 0;
}
.side-item__name {
  font-size: 12.3px;
  color: var(--text-regular);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.side-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 16px;
  padding: 0 0 14px;
  font-size: 11.3px;
  line-height: 1.7;
  color: var(--text-tertiary);
  text-wrap: pretty;
}

@media (max-width: 1180px) {
  .chat-side {
    display: none;
  }
}

@media (max-width: 860px) {
  .session-side {
    width: 180px;
  }
}
</style>

<style>
/* 原文件查看弹窗（el-dialog 追加到 body，使用非 scoped 样式） */
.source-viewer-dialog .el-dialog__header {
  padding: 16px 20px 10px;
  margin-right: 0;
}
.source-viewer-dialog .el-dialog__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}
.source-viewer-dialog .el-dialog__body {
  padding: 0 18px 16px;
}
.source-viewer {
  min-height: 180px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.source-viewer__bar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border: 1px solid var(--border-light);
  border-radius: 8px;
  background: var(--bg-subtle);
}
.source-viewer__icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 18px;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  color: var(--brand-700);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.source-viewer__meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.source-viewer__chip {
  padding: 1px 7px;
  border-radius: 999px;
  border: 1px solid var(--border-light);
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 11px;
  line-height: 1.7;
}
.source-viewer__chip.is-hit {
  border-color: #fcd34d;
  background: #fffbeb;
  color: #b45309;
  font-weight: 600;
}
.source-viewer__actions {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.source-viewer__btn {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid var(--border-light);
  background: var(--bg-surface);
  color: var(--text-regular);
  font-size: 11.5px;
  line-height: 1.5;
  cursor: pointer;
  transition: all 0.14s ease;
}
.source-viewer__btn:hover:not(:disabled) {
  border-color: var(--brand-300);
  color: var(--brand-700);
}
.source-viewer__btn.is-primary {
  border-color: var(--brand-500);
  background: var(--brand-600, #2563eb);
  color: #fff;
}
.source-viewer__btn.is-primary:hover:not(:disabled) {
  opacity: 0.92;
  color: #fff;
}
.source-viewer__btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}
.source-viewer__notice {
  margin: 0;
  padding: 6px 10px;
  border-radius: 6px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #b45309;
  font-size: 11.5px;
  line-height: 1.6;
}
.source-viewer__frame {
  width: 100%;
  height: 74vh;
  border: 1px solid var(--border-light);
  border-radius: 8px;
  background: #f8fafc;
}
.source-viewer__image-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  border: 1px solid var(--border-light);
  border-radius: 8px;
  background: #f8fafc;
  max-height: 74vh;
  overflow: auto;
}
.source-viewer__image {
  max-width: 100%;
  max-height: 72vh;
  object-fit: contain;
  border-radius: 4px;
}
.source-viewer__text {
  margin: 0;
  padding: 14px 16px;
  max-height: 68vh;
  overflow: auto;
  border: 1px solid var(--border-light);
  border-radius: 8px;
  background: var(--bg-surface);
  color: var(--text-regular);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.85;
  white-space: pre-wrap;
  word-break: break-word;
}
.source-viewer__mark {
  background: #fde68a;
  color: #7c2d12;
  padding: 1px 2px;
  border-radius: 3px;
  box-shadow: 0 0 0 2px #fde68a;
  scroll-margin: 120px;
}
.source-viewer__empty {
  padding: 30px 16px;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 12.5px;
  border: 1px dashed var(--border-light);
  border-radius: 8px;
}
</style>
