<template>
  <div class="page">
    <PageHeader
      eyebrow="质量保障"
      icon="DataAnalysis"
      title="效果评估"
      description="用评估集回归检索与回答质量，并结合线上问答日志观察无引用率、校验告警率、拒答率与用户反馈。"
    >
      <template #actions>
        <el-select v-model="days" style="width: 118px" @change="loadOnline">
          <el-option :value="1" label="近 1 天" />
          <el-option :value="7" label="近 7 天" />
          <el-option :value="30" label="近 30 天" />
        </el-select>
        <el-button @click="refreshAll">
          <el-icon><Refresh /></el-icon>刷新
        </el-button>
        <el-button type="primary" :loading="starting" :disabled="isRunning" @click="startRun">
          <el-icon><VideoPlay /></el-icon>{{ isRunning ? '评估进行中' : '运行评估' }}
        </el-button>
      </template>
    </PageHeader>

    <!-- 线上质量指标 -->
    <div class="stat-strip">
      <div class="stat-card">
        <span class="stat-card__label">线上问答总数</span>
        <strong class="stat-card__value">{{ metrics.total }}</strong>
        <span class="stat-card__hint">有效回答 {{ metrics.answeredCount }} · 拒答 {{ metrics.refusedCount }}</span>
      </div>
      <div class="stat-card" :class="{ 'stat-card--warn': metrics.uncitedRate >= 0.15 }">
        <span class="stat-card__label">无引用回答率</span>
        <strong class="stat-card__value">{{ pct(metrics.uncitedRate) }}</strong>
        <span class="stat-card__hint">{{ metrics.answeredCount }} 条有效回答中 {{ metrics.uncitedCount }} 条没有 [n] 引用</span>
      </div>
      <div class="stat-card" :class="{ 'stat-card--warn': metrics.groundingWarnRate >= 0.2 }">
        <span class="stat-card__label">生成后校验告警率</span>
        <strong class="stat-card__value">{{ pct(metrics.groundingWarnRate) }}</strong>
        <span class="stat-card__hint">通过 {{ metrics.groundingPassCount }} · 告警 {{ metrics.groundingWarnCount }}</span>
      </div>
      <div class="stat-card">
        <span class="stat-card__label">拒答率</span>
        <strong class="stat-card__value">{{ pct(metrics.refusalRate) }}</strong>
        <span class="stat-card__hint">回答「未检索到 / 未找到」等拒答话术的占比</span>
      </div>
      <div class="stat-card">
        <span class="stat-card__label">用户点赞率</span>
        <strong class="stat-card__value">{{ pct(metrics.upRate) }}</strong>
        <span class="stat-card__hint">共 {{ metrics.feedbackCount }} 条反馈 · 赞 {{ metrics.upCount }} · 踩 {{ metrics.downCount }}</span>
      </div>
      <div class="stat-card">
        <span class="stat-card__label">平均回答耗时</span>
        <strong class="stat-card__value">{{ ms(metrics.avgLatencyMs) }}</strong>
        <span class="stat-card__hint">从提问到回答结束（含校验）</span>
      </div>
    </div>

    <!-- 评估运行历史 -->
    <section class="card">
      <div class="card__head">
        <div>
          <div class="card__title">
            <el-icon :size="15"><TrendCharts /></el-icon>评估运行记录
          </div>
          <div class="card__subtitle">每次运行会依次执行全部启用用例，指标为各用例的平均值或通过率</div>
        </div>
        <span class="muted">最近 {{ runs.length }} 次</span>
      </div>
      <el-table v-loading="loadingRuns" :data="runs" class="eval-table" empty-text="还没有评估记录，点击右上角「运行评估」开始">
        <el-table-column label="运行时间" min-width="150">
          <template #default="{ row }">{{ formatTime(row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="runTagType(row.status)" effect="light">
              {{ runStatusLabel(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="进度" width="88">
          <template #default="{ row }">{{ row.progressCurrent ?? 0 }} / {{ row.progressTotal ?? row.total ?? 0 }}</template>
        </el-table-column>
        <el-table-column label="来源召回率" width="108">
          <template #default="{ row }">{{ pct(row.sourceRecall) }}</template>
        </el-table-column>
        <el-table-column label="上下文精度" width="108">
          <template #default="{ row }">{{ pct(row.contextPrecision) }}</template>
        </el-table-column>
        <el-table-column label="忠实度" width="88">
          <template #default="{ row }">{{ pct(row.faithfulness) }}</template>
        </el-table-column>
        <el-table-column label="引用覆盖" width="92">
          <template #default="{ row }">{{ pct(row.citationCoverage) }}</template>
        </el-table-column>
        <el-table-column label="拒答准确率" width="108">
          <template #default="{ row }">{{ pct(row.refusalAccuracy) }}</template>
        </el-table-column>
        <el-table-column label="要点命中率" width="108">
          <template #default="{ row }">{{ pct(row.keywordHitRate) }}</template>
        </el-table-column>
        <el-table-column label="平均耗时" width="96">
          <template #default="{ row }">{{ ms(row.avgLatencyMs) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">查看明细</el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 评估集用例 -->
    <section class="card">
      <div class="card__head">
        <div>
          <div class="card__title">
            <el-icon :size="15"><CollectionTag /></el-icon>评估集用例
          </div>
          <div class="card__subtitle">
            共 {{ cases.length }} 条，启用 {{ enabledCaseCount }} 条；每条用例记录期望来源文件、期望答案要点以及是否为「知识库无答案」
          </div>
        </div>
        <el-button type="primary" plain @click="openCreateCase">
          <el-icon><Plus /></el-icon>新增用例
        </el-button>
      </div>
      <el-table v-loading="loadingCases" :data="cases" class="eval-table" empty-text="暂无评估用例">
        <el-table-column label="问题" min-width="230">
          <template #default="{ row }">
            <div class="case-question">{{ row.question }}</div>
            <div v-if="row.history && row.history.length" class="case-remark">
              多轮前置：{{ row.history.join(' → ') }}
            </div>
            <div v-if="row.remark" class="case-remark">{{ row.remark }}</div>
          </template>
        </el-table-column>
        <el-table-column label="分类" width="120">
          <template #default="{ row }">{{ row.category || '未分类' }}</template>
        </el-table-column>
        <el-table-column label="期望来源" min-width="170">
          <template #default="{ row }">
            <template v-if="row.expectedFiles && row.expectedFiles.length">
              <el-tag v-for="f in row.expectedFiles" :key="f" size="small" effect="plain" class="case-tag">{{ f }}</el-tag>
            </template>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="期望要点" min-width="130">
          <template #default="{ row }">
            <template v-if="row.expectedKeywords && row.expectedKeywords.length">
              <el-tag v-for="k in row.expectedKeywords" :key="k" size="small" type="success" effect="plain" class="case-tag">{{ k }}</el-tag>
            </template>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="112">
          <template #default="{ row }">
            <el-tag v-if="row.unanswerable" size="small" type="warning" effect="light">拒答校验</el-tag>
            <el-tag v-else size="small" effect="light">可回答</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="启用" width="76">
          <template #default="{ row }">
            <el-tag size="small" :type="row.enabled ? 'success' : 'info'" effect="plain">
              {{ row.enabled ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEditCase(row)">编辑</el-button>
            <el-button link type="danger" @click="removeCase(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 用例编辑弹窗 -->
    <el-dialog v-model="caseDialogVisible" :title="caseForm.id ? '编辑评估用例' : '新增评估用例'" width="660px" destroy-on-close>
      <el-form label-width="92px" class="case-form">
        <el-form-item label="问题" required>
          <el-input v-model="caseForm.question" type="textarea" :rows="2" placeholder="输入用于评估的标准问题" />
        </el-form-item>
        <el-form-item label="分类">
          <el-input v-model="caseForm.category" placeholder="如 制度条款 / 分班查询 / 不可回答校验" />
        </el-form-item>
        <el-form-item label="用例类型">
          <el-switch
            v-model="caseForm.unanswerable"
            active-text="知识库无答案（校验拒答）"
            inactive-text="可回答"
          />
        </el-form-item>
        <el-form-item v-if="!caseForm.unanswerable" label="期望来源">
          <el-select
            v-model="caseForm.expectedFiles"
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="选择或输入来源文件名后回车，可填多个"
            style="width: 100%"
          >
            <el-option v-for="f in fileOptions" :key="f" :label="f" :value="f" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!caseForm.unanswerable" label="期望要点">
          <el-select
            v-model="caseForm.expectedKeywords"
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="答案中应出现的关键词或数字（如 5、罚款）"
            style="width: 100%"
          >
            <el-option v-for="k in keywordOptions" :key="k" :label="k" :value="k" />
          </el-select>
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="caseForm.enabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="caseForm.remark" placeholder="可选，说明标准答案或出题依据" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="caseDialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingCase" @click="saveCase">保存</el-button>
      </template>
    </el-dialog>

    <!-- 评估明细抽屉 -->
    <el-drawer v-model="detailVisible" size="68%" destroy-on-close>
      <template #header>
        <div class="drawer-title">
          <span>评估明细</span>
          <el-tag v-if="detailRun" size="small" :type="runTagType(detailRun.status)" effect="light">
            {{ runStatusLabel(detailRun.status) }}
          </el-tag>
        </div>
      </template>
      <div v-if="detailRun" class="detail">
        <div class="detail__meta">
          <span>运行时间：{{ formatTime(detailRun.createTime) }}</span>
          <span v-if="detailRun.finishTime">完成时间：{{ formatTime(detailRun.finishTime) }}</span>
          <span>用例数：{{ detailRun.total ?? 0 }}</span>
        </div>
        <div class="detail__metrics">
          <div class="metric-chip"><span>来源召回率</span><strong>{{ pct(detailRun.sourceRecall) }}</strong></div>
          <div class="metric-chip"><span>上下文精度</span><strong>{{ pct(detailRun.contextPrecision) }}</strong></div>
          <div class="metric-chip"><span>忠实度</span><strong>{{ pct(detailRun.faithfulness) }}</strong></div>
          <div class="metric-chip"><span>引用覆盖率</span><strong>{{ pct(detailRun.citationCoverage) }}</strong></div>
          <div class="metric-chip"><span>拒答准确率</span><strong>{{ pct(detailRun.refusalAccuracy) }}</strong></div>
          <div class="metric-chip"><span>要点命中率</span><strong>{{ pct(detailRun.keywordHitRate) }}</strong></div>
          <div class="metric-chip"><span>平均耗时</span><strong>{{ ms(detailRun.avgLatencyMs) }}</strong></div>
        </div>
        <p v-if="detailRun.errorMessage" class="detail__error">{{ detailRun.errorMessage }}</p>
        <el-table v-if="detailRun.results && detailRun.results.length" :data="detailRun.results" class="detail-table">
          <el-table-column type="expand">
            <template #default="{ row }">
              <div class="case-detail">
                <p v-if="row.expectedFiles && row.expectedFiles.length">
                  <span class="case-detail__label">期望来源：</span>{{ row.expectedFiles.join('、') }}
                </p>
                <p v-if="row.expectedKeywords && row.expectedKeywords.length">
                  <span class="case-detail__label">期望要点：</span>{{ row.expectedKeywords.join('、') }}
                </p>
                <p v-if="row.sources && row.sources.length">
                  <span class="case-detail__label">实际来源：</span>{{ row.sources.join('、') }}
                </p>
                <p v-if="row.error" class="case-detail__error">
                  <span class="case-detail__label">执行错误：</span>{{ row.error }}
                </p>
                <div class="case-detail__answer">
                  <span class="case-detail__label">回答摘要：</span>
                  <pre>{{ row.answerPreview || '（空）' }}</pre>
                </div>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="问题" min-width="200">
            <template #default="{ row }">
              <div class="case-question">{{ row.question }}</div>
              <div v-if="row.rewrittenQuestion" class="case-remark">检索改写：{{ row.rewrittenQuestion }}</div>
              <div class="case-remark">{{ row.category || '未分类' }} · {{ row.unanswerable ? '拒答校验' : '可回答' }}</div>
            </template>
          </el-table-column>
          <el-table-column label="模式" width="96">
            <template #default="{ row }">{{ modeLabel(row.mode) }}</template>
          </el-table-column>
          <el-table-column label="召回率" width="82">
            <template #default="{ row }">{{ pct(row.recall) }}</template>
          </el-table-column>
          <el-table-column label="精度" width="76">
            <template #default="{ row }">{{ pct(row.precision) }}</template>
          </el-table-column>
          <el-table-column label="要点" width="76">
            <template #default="{ row }">{{ pct(row.keywordHitRate) }}</template>
          </el-table-column>
          <el-table-column label="拒答" width="76">
            <template #default="{ row }">
              <el-tag size="small" :type="row.refusalCorrect ? 'success' : 'danger'" effect="plain">
                {{ row.refusalCorrect ? '正确' : '错误' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="校验" width="82">
            <template #default="{ row }">
              <el-tag
                v-if="row.groundingStatus && row.groundingStatus !== 'SKIPPED'"
                size="small"
                :type="row.groundingStatus === 'PASS' ? 'success' : 'warning'"
                effect="plain"
              >
                {{ row.groundingStatus === 'PASS' ? '通过' : `告警 ${row.groundingIssues ?? ''}` }}
              </el-tag>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <el-table-column label="引用" width="76">
            <template #default="{ row }">
              <span v-if="row.citationCovered === true" class="cite-ok">已标 [n]</span>
              <span v-else-if="row.citationCovered === false" class="cite-miss">未标</span>
              <span v-else class="muted">—</span>
            </template>
          </el-table-column>
          <el-table-column label="耗时" width="82">
            <template #default="{ row }">{{ ms(row.latencyMs) }}</template>
          </el-table-column>
        </el-table>
        <div v-else class="detail__empty">
          {{ detailRun.status === 'RUNNING' ? '评估正在执行，完成后将展示逐题明细…' : '暂无逐题明细' }}
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { format } from 'date-fns'
import PageHeader from '@/components/PageHeader.vue'
import { queryFileApi } from '@/api/KnowHubApi'
import {
  deleteEvalCaseApi,
  getEvalRunApi,
  getOnlineMetricsApi,
  listEvalCasesApi,
  listEvalRunsApi,
  saveEvalCaseApi,
  startEvalRunApi,
  type EvalCasePayload,
  type EvalCaseVO,
  type EvalRunVO,
  type OnlineMetricsVO,
} from '@/api/EvalApi'

const days = ref(7)
const loadingRuns = ref(false)
const loadingCases = ref(false)
const starting = ref(false)
const savingCase = ref(false)

const runs = ref<EvalRunVO[]>([])
const cases = ref<EvalCaseVO[]>([])
const knowledgeFileNames = ref<string[]>([])
const metrics = ref<OnlineMetricsVO>({
  days: 7,
  total: 0,
  answeredCount: 0,
  refusedCount: 0,
  uncitedCount: 0,
  uncitedRate: 0,
  refusalRate: 0,
  groundingPassCount: 0,
  groundingWarnCount: 0,
  groundingWarnRate: 0,
  feedbackCount: 0,
  upCount: 0,
  downCount: 0,
  upRate: 0,
  avgLatencyMs: 0,
  modeCounts: {},
})

const activeRunId = ref<number | null>(null)
let pollTimer: ReturnType<typeof setInterval> | null = null

const isRunning = computed(
  () => activeRunId.value !== null || runs.value.some((r) => r.status === 'RUNNING'),
)
const enabledCaseCount = computed(() => cases.value.filter((c) => c.enabled).length)

const formatTime = (time?: string | number | Date | null) => {
  if (!time) return '—'
  const date = new Date(time)
  if (Number.isNaN(date.getTime())) return '—'
  return format(date, 'yyyy-MM-dd HH:mm:ss')
}
const pct = (value?: number | null) => {
  if (value === null || value === undefined) return '—'
  return `${(value * 100).toFixed(1)}%`
}
const ms = (value?: number | null) => {
  if (value === null || value === undefined) return '—'
  return value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`
}
const runStatusLabel = (status?: string) => {
  if (status === 'RUNNING') return '执行中'
  if (status === 'DONE') return '已完成'
  if (status === 'FAILED') return '失败'
  return status || '—'
}
const runTagType = (status?: string) => {
  if (status === 'DONE') return 'success'
  if (status === 'FAILED') return 'danger'
  if (status === 'RUNNING') return 'warning'
  return 'info'
}
const modeLabel = (mode?: string) => {
  const map: Record<string, string> = {
    vector: '向量问答',
    scoped_vector: '限定范围',
    structured_sql: '结构化查询',
    map_reduce: '全文总结',
    tool_calling: '工具调用',
  }
  return (mode && map[mode]) || mode || '—'
}

const loadOnline = async () => {
  try {
    const res: any = await getOnlineMetricsApi(days.value)
    if (res?.code === 0 && res.data) {
      metrics.value = res.data as OnlineMetricsVO
    }
  } catch (e) {
    console.error('加载线上指标失败:', e)
  }
}

const loadRuns = async () => {
  loadingRuns.value = true
  try {
    const res: any = await listEvalRunsApi(10)
    if (res?.code === 0) {
      runs.value = (res.data || []) as EvalRunVO[]
      const running = runs.value.find((r) => r.status === 'RUNNING')
      if (running && activeRunId.value === null) {
        activeRunId.value = running.id
        startPolling(running.id)
      }
    }
  } catch (e) {
    console.error('加载评估记录失败:', e)
  } finally {
    loadingRuns.value = false
  }
}

const loadCases = async () => {
  loadingCases.value = true
  try {
    const res: any = await listEvalCasesApi()
    if (res?.code === 0) {
      cases.value = (res.data || []) as EvalCaseVO[]
    }
  } catch (e) {
    console.error('加载评估用例失败:', e)
  } finally {
    loadingCases.value = false
  }
}

const loadKnowledgeFiles = async () => {
  try {
    const res: any = await queryFileApi({ page: 1, pageSize: 100, fileName: '' } as any)
    if (res?.code === 0) {
      const records = res.data?.records || []
      knowledgeFileNames.value = records.map((r: any) => r.fileName).filter((n: any) => !!n)
    }
  } catch (e) {
    /* 文件名仅用于下拉建议，失败不提示 */
  }
}

const refreshAll = async () => {
  await Promise.all([loadOnline(), loadRuns(), loadCases()])
}

const stopPolling = () => {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

const startPolling = (id: number) => {
  stopPolling()
  pollTimer = setInterval(async () => {
    try {
      const res: any = await getEvalRunApi(id)
      if (res?.code !== 0 || !res.data) return
      const run = res.data as EvalRunVO
      if (detailVisible.value && detailRun.value?.id === id) {
        detailRun.value = run
      }
      if (run.status !== 'RUNNING') {
        stopPolling()
        activeRunId.value = null
        await loadRuns()
        if (detailVisible.value && detailRun.value?.id === id) {
          detailRun.value = run
        }
        ElMessage({
          type: run.status === 'DONE' ? 'success' : 'error',
          message: run.status === 'DONE' ? '评估完成，指标已更新' : `评估执行失败：${run.errorMessage || '未知错误'}`,
        })
      } else {
        const idx = runs.value.findIndex((r) => r.id === id)
        if (idx >= 0) runs.value[idx] = { ...runs.value[idx], ...run }
      }
    } catch (e) {
      /* 轮询失败下次重试 */
    }
  }, 2500)
}

const startRun = async () => {
  if (isRunning.value) return
  starting.value = true
  try {
    const res: any = await startEvalRunApi()
    if (res?.code === 0 && res.data) {
      const run = res.data as EvalRunVO
      runs.value.unshift(run)
      activeRunId.value = run.id
      startPolling(run.id)
      ElMessage.success(`评估已启动，共 ${run.total ?? 0} 条用例在后台执行`)
    } else {
      ElMessage.error(res?.message || '启动评估失败')
    }
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.message || '启动评估失败')
  } finally {
    starting.value = false
  }
}

// ---------------- 用例编辑 ----------------
const caseDialogVisible = ref(false)
const caseForm = reactive<EvalCasePayload>({
  question: '',
  category: '制度条款',
  expectedFiles: [],
  expectedKeywords: [],
  unanswerable: false,
  enabled: true,
  remark: '',
})

const fileOptions = computed(() => {
  const set = new Set<string>([...knowledgeFileNames.value, ...(caseForm.expectedFiles || [])])
  return Array.from(set)
})
const keywordOptions = computed(() => Array.from(new Set(caseForm.expectedKeywords || [])))

const resetCaseForm = (source?: EvalCaseVO) => {
  caseForm.id = source?.id
  caseForm.question = source?.question || ''
  caseForm.category = source?.category || '制度条款'
  caseForm.expectedFiles = [...(source?.expectedFiles || [])]
  caseForm.expectedKeywords = [...(source?.expectedKeywords || [])]
  caseForm.unanswerable = !!source?.unanswerable
  caseForm.enabled = source ? source.enabled !== false : true
  caseForm.remark = source?.remark || ''
}

const openCreateCase = () => {
  resetCaseForm()
  caseDialogVisible.value = true
}

const openEditCase = (row: EvalCaseVO) => {
  resetCaseForm(row)
  caseDialogVisible.value = true
}

const saveCase = async () => {
  if (!caseForm.question || !caseForm.question.trim()) {
    ElMessage.warning('请填写问题')
    return
  }
  savingCase.value = true
  try {
    const res: any = await saveEvalCaseApi({ ...caseForm })
    if (res?.code === 0) {
      caseDialogVisible.value = false
      ElMessage.success('评估用例已保存')
      await loadCases()
    } else {
      ElMessage.error(res?.message || '保存失败')
    }
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.message || '保存失败')
  } finally {
    savingCase.value = false
  }
}

const removeCase = async (row: EvalCaseVO) => {
  try {
    await ElMessageBox.confirm(`确定删除评估用例「${row.question}」吗？`, '删除用例', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      confirmButtonClass: 'el-button--danger',
    })
    const res: any = await deleteEvalCaseApi(row.id)
    if (res?.code === 0) {
      ElMessage.success('评估用例已删除')
      await loadCases()
    } else {
      ElMessage.error(res?.message || '删除失败')
    }
  } catch {
    /* 取消 */
  }
}

// ---------------- 明细抽屉 ----------------
const detailVisible = ref(false)
const detailRun = ref<EvalRunVO | null>(null)

const openDetail = async (row: EvalRunVO) => {
  detailVisible.value = true
  detailRun.value = { ...row, results: undefined }
  try {
    const res: any = await getEvalRunApi(row.id)
    if (res?.code === 0 && res.data) {
      detailRun.value = res.data as EvalRunVO
      if ((detailRun.value.status === 'RUNNING') && activeRunId.value === null) {
        activeRunId.value = detailRun.value.id
        startPolling(detailRun.value.id)
      }
    }
  } catch (e) {
    ElMessage.error('加载评估明细失败')
  }
}

onMounted(async () => {
  await Promise.all([loadOnline(), loadRuns(), loadCases(), loadKnowledgeFiles()])
})

onUnmounted(() => {
  stopPolling()
})
</script>

<style scoped>
.cite-ok { color: var(--el-color-success); }
.cite-miss { color: var(--el-color-danger); }
.muted {
  color: var(--text-tertiary);
  font-size: 12px;
}

.stat-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.stat-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-base);
  border-radius: var(--radius-lg);
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  box-shadow: var(--shadow-xs);
}
.stat-card--warn {
  border-color: #f5c26b;
  background: #fffdf7;
}
.stat-card__label {
  font-size: 12px;
  color: var(--text-tertiary);
}
.stat-card__value {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  line-height: 1.2;
}
.stat-card__hint {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.eval-table {
  width: 100%;
  padding: 0 6px 8px;
}
.case-question {
  font-weight: 500;
  color: var(--text-primary);
  line-height: 1.5;
}
.case-remark {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-tertiary);
}
.case-tag {
  margin: 2px 4px 2px 0;
  max-width: 100%;
}

.case-form {
  padding-right: 8px;
}
.drawer-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}
.detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.detail__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 12.5px;
  color: var(--text-secondary);
}
.detail__metrics {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 10px;
}
.metric-chip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--border-base);
  border-radius: var(--radius-md, 10px);
  background: var(--bg-subtle, #f8fafc);
}
.metric-chip span {
  font-size: 11.5px;
  color: var(--text-tertiary);
}
.metric-chip strong {
  font-size: 16px;
  color: var(--text-primary);
}
.detail__error {
  color: #c2410c;
  font-size: 12.5px;
}
.detail__empty {
  padding: 40px 0;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
}
.detail-table {
  width: 100%;
}
.case-detail {
  padding: 6px 12px 6px 8px;
  font-size: 12.5px;
  color: var(--text-secondary);
  line-height: 1.7;
}
.case-detail__label {
  color: var(--text-tertiary);
}
.case-detail__error {
  color: #c2410c;
}
.case-detail__answer pre {
  margin: 4px 0 0;
  padding: 10px 12px;
  background: var(--bg-subtle, #f8fafc);
  border: 1px solid var(--border-base);
  border-radius: 8px;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  color: var(--text-primary);
}

@media (max-width: 1100px) {
  .stat-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .detail__metrics {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
