<template>
  <div class="page">
    <PageHeader
      eyebrow="知识资产"
      icon="Collection"
      title="我的知识库"
      description="上传文档前可配置分片策略并实时预览切分效果，确认后自动解析、向量化并用于 AI 问答检索。"
    >
      <template #actions>
        <el-button :disabled="isUploading" @click="refreshList">
          <el-icon><Refresh /></el-icon>刷新
        </el-button>
        <el-button type="primary" :loading="isUploading" :disabled="!fileList.length" @click="uploadFile">
          <el-icon><Upload /></el-icon>开始上传
        </el-button>
      </template>
    </PageHeader>

    <!-- 资料到期提醒 -->
    <section v-if="lifecycleNotices.length" class="card lifecycle-banner">
      <div class="lifecycle-banner__head">
        <p class="lifecycle-banner__title">
          <el-icon><Bell /></el-icon>资料到期提醒
          <span class="count-pill">{{ lifecycleNotices.length }}</span>
        </p>
        <p class="lifecycle-banner__sub">以下资料临近或已超过有效期，过期后将不再参与问答检索</p>
      </div>
      <div class="lifecycle-banner__list">
        <div v-for="notice in lifecycleNotices" :key="notice.id" class="lifecycle-banner__item">
          <span
            class="status-tag"
            :class="notice.noticeType === 'EXPIRED' ? 'status-tag--danger' : 'status-tag--warning'"
          >
            {{ notice.noticeType === "EXPIRED" ? "已过期" : "临期" }}
          </span>
          <span class="lifecycle-banner__msg" :title="notice.message">{{ notice.message }}</span>
          <div class="lifecycle-banner__actions">
            <el-button link type="primary" size="small" @click="renewFile(notice.fileId, notice.fileName)">续期</el-button>
            <el-button link type="danger" size="small" @click="offlineFile(notice.fileId, notice.fileName)">下线</el-button>
          </div>
        </div>
      </div>
    </section>

    <!-- 上传 + 分片策略 + 实时预览 -->
    <section class="card setup-card">
      <div class="setup-grid">
        <!-- 左：选文件 + 策略配置 -->
        <div class="setup-left">
          <div class="block-head">
            <p class="block-head__title">
              <el-icon><UploadFilled /></el-icon>选择文档
            </p>
            <p class="block-head__sub">支持 PDF、Word、Markdown、Excel、TXT 等格式，单文件最大 100MB；同名文件再次上传会自动作为新版本，旧版本下线</p>
          </div>

          <el-upload
            class="uploader"
            drag
            multiple
            v-model:file-list="fileList"
            :auto-upload="false"
            v-loading="isUploading"
          >
            <div class="uploader__icon">
              <el-icon><UploadFilled /></el-icon>
            </div>
            <div class="uploader__title">拖拽文件到这里，或 <em>点击选择文件</em></div>
            <div class="uploader__sub">选择后右侧会自动展示分片效果</div>
          </el-upload>

          <div class="config-block">
            <div class="config-block__head">
              <span class="config-block__title">分片策略</span>
              <button
                type="button"
                class="auto-toggle"
                :class="{ 'is-on': autoMode }"
                :disabled="isUploading"
                :title="
                  autoMode
                    ? '已开启：按文档内容自动匹配最优策略，点击切回手动配置'
                    : '按文档内容自动评估并匹配最优策略与参数'
                "
                @click="toggleAuto"
              >
                <el-icon :size="12"><MagicStick /></el-icon>
                {{ autoMode ? "智能推荐中" : "智能推荐" }}
              </button>
            </div>

            <div class="strategy-grid">
              <button
                v-for="opt in STRATEGY_DEFS"
                :key="opt.key"
                type="button"
                class="strategy-card"
                :class="{ 'is-active': strategyKey === opt.key }"
                :disabled="isUploading"
                @click="selectStrategy(opt.key)"
              >
                <span class="strategy-card__top">
                  <span class="strategy-card__icon">
                    <el-icon :size="13"><component :is="opt.icon" /></el-icon>
                  </span>
                  <span class="strategy-card__label">{{ opt.label }}</span>
                  <span
                    v-if="recommendation && recommendation.strategy === opt.key"
                    class="strategy-card__tag is-recommend"
                  >
                    {{ autoMode ? "为你推荐" : "推荐" }}
                  </span>
                  <span v-else-if="opt.tag" class="strategy-card__tag">{{ opt.tag }}</span>
                </span>
                <span class="strategy-card__desc">{{ opt.description }}</span>
              </button>
            </div>

            <div v-if="recommendation" class="reco-bar" :class="{ 'is-auto': autoMode }">
              <div class="reco-bar__head">
                <span class="reco-bar__badge">
                  <el-icon :size="12"><MagicStick /></el-icon>{{ autoMode ? "智能推荐" : "推荐参考" }}
                </span>
                <span class="reco-bar__title">
                  {{ recommendation.strategyLabel }} · {{ recommendation.chunkSize }} {{ recommendation.sizeUnit }}
                </span>
                <span class="reco-bar__score">匹配度 {{ recommendation.score }}</span>
                <button type="button" class="reco-bar__more" @click="showScores = !showScores">
                  {{ showScores ? "收起对比" : "对比全部策略" }}
                </button>
              </div>
              <p class="reco-bar__reason">{{ recommendation.reason }}</p>
              <ul class="reco-bar__points">
                <li v-for="point in recommendation.highlights" :key="point">{{ point }}</li>
              </ul>
              <div v-if="showScores" class="reco-scores">
                <div
                  v-for="(c, idx) in recommendation.candidates"
                  :key="c.strategy"
                  class="reco-score-row"
                  :class="{ 'is-best': c.recommended }"
                >
                  <span class="reco-score-row__name">{{ idx + 1 }}. {{ c.strategyLabel }}</span>
                  <span class="reco-score-row__bar"><i :style="{ width: Math.max(6, c.score) + '%' }"></i></span>
                  <span class="reco-score-row__val">{{ c.score }} 分</span>
                  <span class="reco-score-row__note">{{ c.chunkCount }} 片 · {{ c.note }}</span>
                </div>
              </div>
            </div>

            <p class="strategy-note">
              <el-icon :size="14"><InfoFilled /></el-icon>
              <span>{{ activeDef.description }}</span>
            </p>

            <div class="param-list">
              <div class="param-row">
                <div class="param-row__label">
                  <span>分片长度</span>
                  <em>每个片段的目标{{ activeDef.unit }}数</em>
                </div>
                <div class="param-row__control">
                  <el-slider
                    v-model="chunkSize"
                    :min="activeDef.minSize"
                    :max="activeDef.maxSize"
                    :step="activeDef.step"
                    :show-tooltip="false"
                    :disabled="isUploading"
                  />
                  <el-input-number
                    v-model="chunkSize"
                    :min="activeDef.minSize"
                    :max="activeDef.maxSize"
                    :step="activeDef.step"
                    controls-position="right"
                    class="param-number"
                    :disabled="isUploading"
                  />
                  <span class="param-unit">{{ activeDef.unit }}</span>
                </div>
              </div>

              <div v-if="activeDef.supportOverlap" class="param-row">
                <div class="param-row__label">
                  <span>重叠长度</span>
                  <em>相邻片段共享的上下文，最多为分片长度的一半</em>
                </div>
                <div class="param-row__control">
                  <el-slider
                    v-model="chunkOverlap"
                    :min="0"
                    :max="maxOverlap"
                    :step="10"
                    :show-tooltip="false"
                    :disabled="isUploading"
                  />
                  <el-input-number
                    v-model="chunkOverlap"
                    :min="0"
                    :max="maxOverlap"
                    :step="10"
                    controls-position="right"
                    class="param-number"
                    :disabled="isUploading"
                  />
                  <span class="param-unit">字符</span>
                </div>
              </div>
              <div v-else class="param-row">
                <p class="param-tip">
                  {{
                    strategyKey === "DEFAULT_TOKEN"
                      ? "该策略按 Token 数切分，与升级前行为保持一致，无需设置重叠。"
                      : "该策略按标题 / 章节边界自然分段，无需设置重叠；超长章节会自动再切分。"
                  }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- 右：实时分片预览 -->
        <div class="preview-pane">
          <div class="preview-head">
            <div class="preview-head__main">
              <p class="preview-title">
                <el-icon><View /></el-icon>实时分片预览
              </p>
              <p class="preview-sub" v-if="previewTarget">
                当前预览：<span class="preview-file">{{ previewTarget.name }}</span>
                <template v-if="extraFileCount > 0"> （其余 {{ extraFileCount }} 个文件按同一策略切分）</template>
              </p>
              <p class="preview-sub" v-else>选择文件后自动展示切分结果</p>
            </div>
            <el-select
              v-if="fileList.length > 1"
              v-model="previewUid"
              size="small"
              class="preview-file-select"
              placeholder="切换预览文件"
            >
              <el-option v-for="f in fileList" :key="f.uid" :label="f.name" :value="f.uid" />
            </el-select>
          </div>

          <div class="preview-body" v-loading="previewLoading">
            <template v-if="previewData">
              <div class="preview-stats">
                <div class="stat">
                  <span>分片数</span>
                  <strong>{{ previewData.chunkCount }}<em>片</em></strong>
                </div>
                <div class="stat">
                  <span>平均长度</span>
                  <strong>{{ previewData.avgChars }}<em>字</em></strong>
                </div>
                <div class="stat">
                  <span>最短 / 最长</span>
                  <strong>{{ previewData.minChars }} / {{ previewData.maxChars }}</strong>
                </div>
                <div class="stat">
                  <span>原文长度</span>
                  <strong>{{ previewData.totalChars }}<em>字</em></strong>
                </div>
                <div class="stat">
                  <span>切分耗时</span>
                  <strong>{{ previewData.elapsedMs }}<em>ms</em></strong>
                </div>
              </div>

              <div class="preview-meta">
                <span class="preview-meta__left">
                  <span v-if="previewData.auto" class="preview-badge is-auto">
                    <el-icon :size="11"><MagicStick /></el-icon>智能匹配
                  </span>
                  <span class="preview-badge">
                    {{ previewData.strategyLabel }} · {{ previewData.chunkSize }} {{ previewData.sizeUnit }}
                    <template v-if="previewData.chunkOverlap > 0"> · 重叠 {{ previewData.chunkOverlap }} 字符</template>
                  </span>
                </span>
                <span v-if="previewData.truncated" class="preview-truncated">
                  共 {{ previewData.chunkCount }} 片，仅展示前 {{ previewData.returnedCount }} 片
                </span>
              </div>

              <div class="chunk-list">
                <article v-for="chunk in previewData.chunks" :key="chunk.index" class="chunk-card">
                  <div class="chunk-card__head">
                    <span class="chunk-card__idx">#{{ chunk.index + 1 }}</span>
                    <span class="chunk-card__len">{{ chunk.charCount }} 字</span>
                  </div>
                  <pre class="chunk-card__text">{{ chunk.content }}</pre>
                </article>
              </div>
            </template>

            <div v-else-if="previewError" class="preview-empty is-error">
              <div class="preview-empty__icon"><el-icon><WarningFilled /></el-icon></div>
              <p>{{ previewError }}</p>
              <span>请调整策略参数或更换文件后重试</span>
            </div>

            <div v-else class="preview-empty">
              <div class="preview-empty__icon"><el-icon><View /></el-icon></div>
              <p>选择文件后，这里会实时展示切分出的每一段内容</p>
              <span>调整左侧策略或分片长度，预览会自动刷新</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 文档列表 -->
    <section class="card">
      <div class="card__head">
        <div>
          <p class="card__title">
            <el-icon :size="15"><Files /></el-icon>文档列表
            <span class="count-pill">{{ storeFileTotal }}</span>
          </p>
          <p class="card__subtitle">已入库文档可用于问答检索</p>
        </div>
        <div class="toolbar__right">
          <el-input
            v-model="queryFileDto.fileName"
            placeholder="按文件名搜索"
            clearable
            class="search-input"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-select
            v-model="queryFileDto.docStatus"
            placeholder="全部状态"
            clearable
            class="status-select"
            @change="handleSearch"
          >
            <el-option label="生效中" value="ACTIVE" />
            <el-option label="已过期" value="EXPIRED" />
            <el-option label="已替代" value="SUPERSEDED" />
            <el-option label="已归档" value="ARCHIVED" />
          </el-select>
          <el-button type="primary" plain @click="handleSearch">搜索</el-button>
        </div>
      </div>

      <div class="bulk-bar" v-if="selectedFiles.length">
        <span class="bulk-bar__count">已选择 {{ selectedFiles.length }} 项</span>
        <div class="bulk-bar__actions">
          <el-button size="small" plain type="primary" @click="batchDownload">
            <el-icon><Download /></el-icon>批量下载
          </el-button>
          <el-button size="small" plain type="danger" @click="batchDelete">
            <el-icon><Delete /></el-icon>批量删除
          </el-button>
          <el-button size="small" text @click="selectedFiles = []">取消选择</el-button>
        </div>
      </div>

      <div class="table-wrap">
        <el-table
          :data="storeFileData"
          v-loading="isLoading"
          @selection-change="handleSelectionChange"
          row-key="id"
        >
          <el-table-column type="selection" width="46" />
          <el-table-column label="序号" width="64">
            <template #default="scope">
              <span class="text-tertiary">{{ (queryFileDto.page - 1) * queryFileDto.pageSize + scope.$index + 1 }}</span>
            </template>
          </el-table-column>
          <el-table-column label="文件名" min-width="280">
            <template #default="{ row }">
              <div class="file-cell">
                <span class="file-cell__badge">{{ fileExt(row.fileName) }}</span>
                <span class="file-cell__name" :title="row.fileName">{{ row.fileName }}</span>
                <span v-if="row.version" class="version-pill" :title="`同一资料第 ${row.version} 版`">v{{ row.version }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="分片" width="190">
            <template #default="{ row }">
              <div v-if="row.chunkCount != null" class="chunk-meta">
                <span class="chunk-meta__count">{{ row.chunkCount }} 片</span>
                <span class="chunk-meta__strategy" :title="strategyLabel(row.chunkStrategy)">
                  {{ strategyLabel(row.chunkStrategy) }}
                </span>
              </div>
              <span v-else class="text-tertiary">—</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <span class="status-tag" :class="`status-tag--${statusMeta(row).tone}`">{{ statusMeta(row).label }}</span>
            </template>
          </el-table-column>
          <el-table-column label="有效期至" width="150">
            <template #default="{ row }">
              <span v-if="row.effectiveTo" :class="effectiveToClass(row)">{{ formatDate(row.effectiveTo) }}</span>
              <span v-else class="text-tertiary">长期有效</span>
            </template>
          </el-table-column>
          <el-table-column label="上传时间" width="165">
            <template #default="{ row }">
              <span class="text-muted">{{ formatDate(row.createTime) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="更新时间" width="165">
            <template #default="{ row }">
              <span class="text-muted">{{ formatDate(row.updateTime) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="230" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="openFilePreview(row)">下载</el-button>
              <el-button v-if="canRenew(row)" link type="primary" @click="renewFile(row.id, row.fileName)">续期</el-button>
              <el-button v-if="canOffline(row)" link type="warning" @click="offlineFile(row.id, row.fileName)">下线</el-button>
              <el-button link type="danger" @click="deleteStoreFile(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty-state">
              <div class="empty-state__icon"><el-icon><FolderOpened /></el-icon></div>
              <p>还没有文档，上传第一份资料开始构建知识库</p>
            </div>
          </template>
        </el-table>
      </div>

      <div class="pagination">
        <el-pagination
          v-model:current-page="queryFileDto.page"
          v-model:page-size="queryFileDto.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="storeFileTotal"
          background
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { type UploadUserFile, ElMessage, ElMessageBox } from "element-plus";
import {
  uploadFileApi,
  queryFileApi,
  deleteFileApi,
  downloadFileApi,
  previewChunksApi,
  renewFilesApi,
  offlineFilesApi,
  listLifecycleNoticesApi,
  type ChunkOptionsPayload,
} from "@/api/KnowHubApi";
import type { StoreFile, ChunkPreview, ChunkRecommendation, LifecycleNotice } from "@/api/data";
import type { QueryFileDto } from "@/api/dto";
import {
  STRATEGY_DEFS,
  DEFAULT_STRATEGY_KEY,
  AUTO_STRATEGY,
  getStrategyDef,
  strategyLabel,
  type ChunkStrategyKey,
} from "@/constants/chunking";
import { format } from "date-fns";
import PageHeader from "@/components/PageHeader.vue";

const MAX_FILE_SIZE = 100 * 1024 * 1024;

const storeFileData = ref<StoreFile[]>([]);
const queryFileDto = ref<QueryFileDto>({ page: 1, pageSize: 10, fileName: "", docStatus: "" });
const lifecycleNotices = ref<LifecycleNotice[]>([]);
const REMIND_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const isUploading = ref(false);
const isLoading = ref(false);
const storeFileTotal = ref(0);
const selectedFiles = ref<any[]>([]);
const fileList = ref<UploadUserFile[]>([]);

// ---------------- 分片策略与参数 ----------------
const autoMode = ref(true);
const recommendation = ref<ChunkRecommendation | null>(null);
const showScores = ref(false);
let suppressPreview = false;

const strategyKey = ref<ChunkStrategyKey>(DEFAULT_STRATEGY_KEY);
const activeDef = computed(() => getStrategyDef(strategyKey.value) || STRATEGY_DEFS[0]);
const chunkSize = ref(activeDef.value.chunkSize);
const chunkOverlap = ref(activeDef.value.overlap);
const maxOverlap = computed(() => Math.max(0, Math.floor((chunkSize.value || activeDef.value.minSize) / 2)));

// 把推荐策略与参数回填到左侧表单（不触发额外的预览请求）
const applyRecommendation = (rec: ChunkRecommendation) => {
  const nextKey = rec.strategy as ChunkStrategyKey;
  if (strategyKey.value === nextKey && chunkSize.value === rec.chunkSize && chunkOverlap.value === rec.chunkOverlap) {
    return;
  }
  suppressPreview = true;
  strategyKey.value = nextKey;
  chunkSize.value = rec.chunkSize;
  chunkOverlap.value = rec.chunkOverlap;
  nextTick(() => {
    suppressPreview = false;
  });
};

// ---------------- 实时预览 ----------------
const previewUid = ref<number>();
const previewData = ref<ChunkPreview | null>(null);
const previewError = ref("");
const previewLoading = ref(false);
let previewTimer: ReturnType<typeof setTimeout> | undefined;
let previewSeq = 0;

const previewTarget = computed<UploadUserFile | undefined>(() => {
  const list = fileList.value || [];
  return list.find((f) => f.uid === previewUid.value) || list[0];
});
const extraFileCount = computed(() => Math.max(0, (fileList.value?.length || 0) - 1));

const selectStrategy = (key: ChunkStrategyKey) => {
  if (isUploading.value) return;
  const def = getStrategyDef(key);
  if (!def) return;
  autoMode.value = false;
  if (strategyKey.value === key) return;
  strategyKey.value = key;
  chunkSize.value = def.chunkSize;
  chunkOverlap.value = def.overlap;
};

const toggleAuto = () => {
  if (isUploading.value) return;
  autoMode.value = !autoMode.value;
};

// 分片长度变小时，确保重叠不超过上限
watch(chunkSize, (val) => {
  const limit = Math.max(0, Math.floor((val || 0) / 2));
  if (chunkOverlap.value > limit) {
    chunkOverlap.value = limit;
  }
});

// 手动调整参数即视为退出智能推荐，改由使用人自己掌控
watch([chunkSize, chunkOverlap], () => {
  if (suppressPreview) return;
  if (autoMode.value) autoMode.value = false;
});

const runPreview = async (seq: number) => {
  const target = previewTarget.value;
  const file = target?.raw;
  if (!file) return;
  if (file.size > MAX_FILE_SIZE) {
    previewData.value = null;
    previewError.value = "文件超过 100MB，暂不支持预览";
    if (seq === previewSeq) previewLoading.value = false;
    return;
  }
  const def = activeDef.value;
  const form = new FormData();
  form.append("file", file);
  if (autoMode.value) {
    // 智能推荐：由后端按文档内容评估最优策略与参数
    form.append("strategy", AUTO_STRATEGY);
  } else {
    form.append("strategy", strategyKey.value);
    form.append("chunkSize", String(chunkSize.value || def.chunkSize));
    form.append("chunkOverlap", String(def.supportOverlap ? chunkOverlap.value || 0 : 0));
  }

  try {
    const res = await previewChunksApi(form);
    if (seq !== previewSeq) return;
    const body = res.data;
    if (body.code === 0) {
      const data = body.data as ChunkPreview;
      previewData.value = data;
      previewError.value = "";
      if (data.recommendation) {
        recommendation.value = data.recommendation;
        if (autoMode.value) {
          applyRecommendation(data.recommendation);
        }
      }
    } else {
      previewData.value = null;
      previewError.value = body.message || "分片预览失败";
    }
  } catch (err: any) {
    if (seq !== previewSeq) return;
    previewData.value = null;
    previewError.value = err?.response?.data?.message || err?.message || "分片预览请求失败";
  } finally {
    if (seq === previewSeq) {
      previewLoading.value = false;
    }
  }
};

const schedulePreview = (delay = 350) => {
  if (previewTimer) {
    clearTimeout(previewTimer);
    previewTimer = undefined;
  }
  previewSeq++;
  const seq = previewSeq;
  if (!previewTarget.value?.raw) {
    previewLoading.value = false;
    return;
  }
  previewLoading.value = true;
  previewError.value = "";
  previewTimer = setTimeout(() => runPreview(seq), delay);
};

// 文件列表变化（添加 / 移除 / 清空）
watch(
  () => (fileList.value || []).map((f) => `${f.uid}:${f.name}`).join(","),
  () => {
    const list = fileList.value || [];
    if (!list.some((f) => f.uid === previewUid.value)) {
      previewUid.value = list[0]?.uid;
    }
    if (!list.length) {
      previewSeq++;
      if (previewTimer) {
        clearTimeout(previewTimer);
        previewTimer = undefined;
      }
      previewData.value = null;
      previewError.value = "";
      previewLoading.value = false;
      recommendation.value = null;
      showScores.value = false;
      return;
    }
    schedulePreview(120);
  }
);

watch([strategyKey, chunkSize, chunkOverlap, autoMode, previewUid], () => {
  if (suppressPreview) return;
  if (previewTarget.value?.raw) {
    schedulePreview(350);
  }
});

// ---------------- 文件列表 ----------------
const formatDate = (time: Date | string) => {
  if (!time) return "—";
  return format(new Date(time), "yyyy-MM-dd HH:mm");
};

/** 文件后缀徽标 */
const fileExt = (name: string) => {
  const ext = (name.split(".").pop() || "").toUpperCase();
  return ext.length > 4 ? ext.slice(0, 4) : ext || "DOC";
};

const loadLifecycleNotices = () => {
  listLifecycleNoticesApi("PENDING")
    .then((res) => {
      if (res.code == 0) {
        lifecycleNotices.value = res.data || [];
      }
    })
    .catch(() => {});
};

const canRenew = (row: StoreFile) => row.docStatus !== "SUPERSEDED" && row.docStatus !== "ARCHIVED";
const canOffline = (row: StoreFile) => (row.docStatus || "ACTIVE") === "ACTIVE";

const isExpiring = (row: StoreFile) => {
  if ((row.docStatus || "ACTIVE") !== "ACTIVE" || !row.effectiveTo) return false;
  const diff = new Date(row.effectiveTo).getTime() - Date.now();
  return diff > 0 && diff <= REMIND_WINDOW_MS;
};

const statusMeta = (row: StoreFile): { tone: string; label: string } => {
  const status = row.docStatus || "ACTIVE";
  if (status === "SUPERSEDED") return { tone: "muted", label: "已替代" };
  if (status === "ARCHIVED") return { tone: "muted", label: "已归档" };
  if (status === "EXPIRED") return { tone: "danger", label: "已过期" };
  if (isExpiring(row)) return { tone: "warning", label: "临期" };
  return { tone: "success", label: "生效中" };
};

const effectiveToClass = (row: StoreFile) => {
  const tone = statusMeta(row).tone;
  if (tone === "danger") return "effective-danger";
  if (tone === "warning") return "effective-warning";
  return "text-muted";
};

const promptRenewDays = (fileName: string) =>
  ElMessageBox.prompt(`为「${fileName}」设置新的有效期（未来多少天后失效）`, "资料续期", {
    inputValue: "365",
    inputPattern: /^[1-9]\d*$/,
    inputErrorMessage: "请输入正整数天数",
    confirmButtonText: "确认续期",
    cancelButtonText: "取消",
  });

const renewFile = (id: number, fileName: string) => {
  promptRenewDays(fileName)
    .then(({ value }) => {
      renewFilesApi({ ids: [id], reviewCycleDays: Number(value) })
        .then((res) => {
          if (res.code == 0) {
            ElMessage({ type: "success", message: res.data });
            refreshList();
          } else {
            ElMessage({ type: "error", message: res.message });
          }
        })
        .catch((err) => {
          ElMessage({ type: "error", message: err?.response?.data?.message || "续期失败" });
        });
    })
    .catch(() => {});
};

const offlineFile = (id: number, fileName: string) => {
  ElMessageBox.confirm(`下线后「${fileName}」将立即停止参与问答检索（可随时续期恢复），确定下线吗？`, "资料下线", {
    confirmButtonText: "下线",
    cancelButtonText: "取消",
    type: "warning",
  })
    .then(() => {
      offlineFilesApi({ ids: [id] })
        .then((res) => {
          if (res.code == 0) {
            ElMessage({ type: "success", message: res.data });
            refreshList();
          } else {
            ElMessage({ type: "error", message: res.message });
          }
        })
        .catch((err) => {
          ElMessage({ type: "error", message: err?.response?.data?.message || "下线失败" });
        });
    })
    .catch(() => {});
};

const loadStoreFileData = () => {
  isLoading.value = true;
  const params = { ...queryFileDto.value };
  queryFileApi(params)
    .then((res) => {
      if (res.code == 0) {
        const data = res.data;
        storeFileTotal.value = data.total ?? 0;
        storeFileData.value = data.records;
      } else {
        ElMessage({ type: "error", message: res.message });
      }
    })
    .catch((err) => {
      ElMessage({ type: "error", message: err });
    })
    .finally(() => {
      isLoading.value = false;
    });
};

const refreshList = () => {
  loadStoreFileData();
  loadLifecycleNotices();
};

const handleSearch = () => {
  queryFileDto.value.page = 1;
  loadStoreFileData();
};

const uploadFile = () => {
  const files: File[] = [];
  fileList.value?.forEach((e) => {
    if (e.raw) files.push(e.raw as File);
  });
  if (files.length === 0) {
    ElMessage({ type: "warning", message: "请先选择要上传的文件" });
    return;
  }

  for (const file of files) {
    if (file.size > MAX_FILE_SIZE) {
      ElMessage({ type: "error", message: `文件 ${file.name} 超过了最大上传大小限制 (100MB)` });
      return;
    }
  }

  const def = activeDef.value;
  const options: ChunkOptionsPayload = autoMode.value
    ? { strategy: AUTO_STRATEGY }
    : {
        strategy: strategyKey.value,
        chunkSize: chunkSize.value || def.chunkSize,
        chunkOverlap: def.supportOverlap ? chunkOverlap.value || 0 : 0,
      };

  isUploading.value = true;
  uploadFileApi(files, options)
    .then((res) => {
      if (res.data.code == 0) {
        ElMessage({ type: "success", message: res.data.data });
        fileList.value = [];
        loadStoreFileData();
      } else {
        ElMessage({ type: "error", message: res.data.message });
      }
    })
    .catch((err) => {
      console.error(err);
      ElMessage({ type: "error", message: err?.response?.data?.message || err?.message || "上传失败" });
    })
    .finally(() => {
      isUploading.value = false;
    });
};

const deleteStoreFile = (e: any) => {
  ElMessageBox.confirm(`确定要删除「${e.fileName}」吗？删除后不可恢复。`, "删除文档", {
    confirmButtonText: "删除",
    cancelButtonText: "取消",
    type: "warning",
    confirmButtonClass: "el-button--danger",
  })
    .then(() => {
      deleteFileApi({ ids: e.id })
        .then((res) => {
          if (res.code == 0) {
            ElMessage({ type: "success", message: res.data });
            loadStoreFileData();
          } else {
            ElMessage({ type: "error", message: res.message });
          }
        })
        .catch((err) => {
          ElMessage({ type: "error", message: err });
        });
    })
    .catch(() => {});
};

const openFilePreview = (e: any) => {
  downloadFileApi({ ids: e.id })
    .then((res) => {
      if (res.code == 0) {
        ElMessage({ type: "success", message: res.data });
        loadStoreFileData();
      } else {
        ElMessage({ type: "error", message: res.message });
      }
    })
    .catch((err) => {
      ElMessage({ type: "error", message: err });
    });
};

const handleSizeChange = (val: number) => {
  queryFileDto.value.pageSize = val;
  loadStoreFileData();
};

const handleCurrentChange = (val: number) => {
  queryFileDto.value.page = val;
  loadStoreFileData();
};

const handleSelectionChange = (selection: any[]) => {
  selectedFiles.value = selection;
};

const batchDelete = () => {
  if (selectedFiles.value.length === 0) return;
  ElMessageBox.confirm(`确定要删除选中的 ${selectedFiles.value.length} 份文件吗？`, "批量删除", {
    confirmButtonText: "删除",
    cancelButtonText: "取消",
    type: "warning",
    confirmButtonClass: "el-button--danger",
  })
    .then(() => {
      const ids: number[] = selectedFiles.value.map((file) => file.id);
      deleteFileApi({ ids })
        .then((res) => {
          if (res.code == 0) {
            ElMessage({ type: "success", message: res.data });
            selectedFiles.value = [];
            loadStoreFileData();
          } else {
            ElMessage({ type: "error", message: res.message });
          }
        })
        .catch((err) => {
          ElMessage({ type: "error", message: err });
        });
    })
    .catch(() => {});
};

const batchDownload = () => {
  if (selectedFiles.value.length === 0) return;
  const ids: number[] = selectedFiles.value.map((file) => file.id);
  downloadFileApi({ ids })
    .then((res) => {
      if (res.code == 0) {
        ElMessage({ type: "success", message: res.data });
        selectedFiles.value = [];
        loadStoreFileData();
      } else {
        ElMessage({ type: "error", message: res.message });
      }
    })
    .catch((err) => {
      ElMessage({ type: "error", message: err });
    });
};

onMounted(() => {
  refreshList();
});

onBeforeUnmount(() => {
  if (previewTimer) clearTimeout(previewTimer);
});
</script>

<style scoped>
.setup-card {
  padding: 20px;
}

.setup-grid {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
  gap: 20px;
  align-items: start;
}

.setup-left {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.block-head__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.block-head__title .el-icon {
  color: var(--brand-600);
}

.block-head__sub {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-tertiary);
}

.uploader :deep(.el-upload) {
  width: 100%;
}
.uploader :deep(.el-upload-dragger) {
  width: 100%;
  padding: 22px 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.uploader__icon {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--brand-50);
  color: var(--brand-600);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  margin-bottom: 8px;
}
.uploader__title {
  font-size: 13.5px;
  color: var(--text-regular);
}
.uploader__title em {
  font-style: normal;
  color: var(--brand-600);
  font-weight: 550;
  cursor: pointer;
}
.uploader__sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-tertiary);
}

/* ---------------- 策略配置 ---------------- */
.config-block {
  padding: 14px;
  border: 1px solid var(--border-base);
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
}
.config-block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}
.config-block__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}
.config-block__hint {
  font-size: 11.5px;
  color: var(--text-tertiary);
}
.auto-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 9px;
  border: 1px solid var(--border-base);
  border-radius: var(--radius-full);
  background: var(--bg-surface);
  color: var(--text-secondary);
  font-size: 11.5px;
  font-weight: 550;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.16s ease;
}
.auto-toggle:hover:not(:disabled) {
  border-color: var(--brand-500);
  color: var(--brand-600);
}
.auto-toggle.is-on {
  border-color: var(--brand-500);
  background: var(--brand-50);
  color: var(--brand-700);
}
.auto-toggle:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.strategy-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.strategy-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 9px 10px;
  text-align: left;
  border: 1px solid var(--border-base);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, background 0.16s ease;
  font-family: inherit;
}
.strategy-card:hover:not(:disabled) {
  border-color: var(--brand-500);
}
.strategy-card:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}
.strategy-card.is-active {
  border-color: var(--brand-500);
  background: var(--brand-50);
  box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.12);
}
.strategy-card__top {
  display: flex;
  align-items: center;
  gap: 6px;
}
.strategy-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--brand-50);
  color: var(--brand-600);
  flex-shrink: 0;
}
.strategy-card.is-active .strategy-card__icon {
  background: var(--brand-600);
  color: #fff;
}
.strategy-card__label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}
.strategy-card__tag {
  margin-left: auto;
  flex-shrink: 0;
  font-size: 10px;
  line-height: 1;
  padding: 3px 5px;
  border-radius: 4px;
  color: var(--text-secondary);
  background: var(--bg-hover);
}
.strategy-card__tag.is-recommend {
  color: var(--brand-700);
  background: var(--brand-100);
}
.strategy-card__desc {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.reco-bar {
  margin-top: 10px;
  padding: 9px 10px;
  border: 1px solid var(--border-light);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
}
.reco-bar.is-auto {
  border-color: var(--brand-100);
  background: linear-gradient(180deg, var(--brand-50) 0%, var(--bg-surface) 100%);
}
.reco-bar__head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.reco-bar__badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--brand-600);
  color: #fff;
  font-size: 10.5px;
  font-weight: 600;
  line-height: 1.3;
}
.reco-bar__title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
}
.reco-bar__score {
  font-size: 11px;
  color: var(--brand-700);
  background: var(--brand-100);
  padding: 2px 6px;
  border-radius: 4px;
  line-height: 1.3;
}
.reco-bar__more {
  margin-left: auto;
  border: none;
  background: transparent;
  padding: 0;
  font-family: inherit;
  font-size: 11.5px;
  color: var(--brand-600);
  cursor: pointer;
}
.reco-bar__more:hover {
  text-decoration: underline;
}
.reco-bar__reason {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}
.reco-bar__points {
  margin: 5px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.reco-bar__points li {
  position: relative;
  padding-left: 10px;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--text-tertiary);
}
.reco-bar__points li::before {
  content: "";
  position: absolute;
  left: 1px;
  top: 7px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--brand-500);
}
.reco-scores {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--border-base);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.reco-score-row {
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr) 44px;
  align-items: center;
  column-gap: 8px;
  row-gap: 2px;
  font-size: 11.5px;
  color: var(--text-secondary);
}
.reco-score-row__name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.reco-score-row__bar {
  height: 6px;
  border-radius: 3px;
  background: var(--bg-hover);
  overflow: hidden;
}
.reco-score-row__bar i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--text-tertiary);
  transition: width 0.2s ease;
}
.reco-score-row.is-best .reco-score-row__name {
  color: var(--brand-700);
  font-weight: 600;
}
.reco-score-row.is-best .reco-score-row__bar i {
  background: var(--brand-600);
}
.reco-score-row__val {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.reco-score-row__note {
  grid-column: 1 / -1;
  padding-left: 86px;
  font-size: 10.5px;
  color: var(--text-tertiary);
  line-height: 1.4;
}

.strategy-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 12px;
  line-height: 1.55;
}
.strategy-note .el-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.param-list {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.param-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.param-row__label {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text-primary);
}
.param-row__label em {
  font-style: normal;
  font-weight: 400;
  font-size: 11.5px;
  color: var(--text-tertiary);
}
.param-row__control {
  display: flex;
  align-items: center;
  gap: 10px;
}
.param-row__control :deep(.el-slider) {
  flex: 1;
  margin-right: 4px;
}
.param-number {
  width: 96px;
  flex-shrink: 0;
}
.param-unit {
  width: 34px;
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-tertiary);
}
.param-tip {
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-tertiary);
}

/* ---------------- 预览面板 ---------------- */
.preview-pane {
  min-width: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-base);
  border-radius: var(--radius-lg);
  background: var(--bg-surface);
  overflow: hidden;
  min-height: 520px;
}
.preview-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border-light);
  background: var(--bg-subtle);
}
.preview-head__main {
  min-width: 0;
}
.preview-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}
.preview-title .el-icon {
  color: var(--brand-600);
}
.preview-sub {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-tertiary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.preview-file {
  color: var(--brand-600);
  font-weight: 550;
}
.preview-file-select {
  width: 160px;
  flex-shrink: 0;
}

.preview-body {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 14px 16px 16px;
}

.preview-stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: var(--bg-subtle);
  border: 1px solid var(--border-light);
  min-width: 0;
}
.stat span {
  font-size: 11px;
  color: var(--text-tertiary);
  white-space: nowrap;
}
.stat strong {
  font-size: 14px;
  font-weight: 650;
  color: var(--text-primary);
  line-height: 1.35;
  white-space: nowrap;
}
.stat strong em {
  margin-left: 2px;
  font-style: normal;
  font-size: 10.5px;
  font-weight: 500;
  color: var(--text-tertiary);
}

.preview-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin: 10px 0 8px;
  flex-wrap: wrap;
}
.preview-meta__left {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.preview-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 8px;
  border-radius: var(--radius-full);
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  color: var(--brand-700);
  font-size: 11.5px;
  font-weight: 550;
}
.preview-badge.is-auto {
  background: var(--brand-600);
  border-color: var(--brand-600);
  color: #fff;
}
.preview-truncated {
  font-size: 11.5px;
  color: var(--warning-600);
}

.chunk-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  max-height: 520px;
  padding-right: 4px;
}
.chunk-card {
  border: 1px solid var(--border-base);
  border-left: 3px solid var(--brand-500);
  border-radius: var(--radius-sm);
  background: var(--bg-surface);
  padding: 8px 11px 10px;
}
.chunk-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 5px;
}
.chunk-card__idx {
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--brand-600);
}
.chunk-card__len {
  font-size: 11px;
  color: var(--text-tertiary);
}
.chunk-card__text {
  margin: 0;
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text-regular);
  white-space: pre-wrap;
  word-break: break-word;
}

.preview-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 36px 16px;
  text-align: center;
  border: 1px dashed var(--border-base);
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
}
.preview-empty__icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: var(--brand-50);
  color: var(--brand-500);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  margin-bottom: 4px;
}
.preview-empty p {
  font-size: 13px;
  color: var(--text-regular);
}
.preview-empty span {
  font-size: 12px;
  color: var(--text-tertiary);
}
.preview-empty.is-error {
  border-color: #fecaca;
  background: var(--danger-50);
}
.preview-empty.is-error .preview-empty__icon {
  background: #fee2e2;
  color: var(--danger-600);
}
.preview-empty.is-error p {
  color: var(--danger-600);
}

/* ---------------- 列表与其他 ---------------- */
.count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 22px;
  height: 20px;
  padding: 0 7px;
  border-radius: 10px;
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 11.5px;
  font-weight: 600;
}

.search-input {
  width: 220px;
}

.status-select {
  width: 130px;
}

.lifecycle-banner {
  padding: 16px 20px;
  margin-bottom: 16px;
  border-left: 3px solid var(--warning-600);
}
.lifecycle-banner__head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}
.lifecycle-banner__title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}
.lifecycle-banner__sub {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
}
.lifecycle-banner__list {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.lifecycle-banner__item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: var(--bg-subtle);
  border: 1px solid var(--border-light);
}
.lifecycle-banner__msg {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--text-regular);
}
.lifecycle-banner__actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.status-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: var(--radius-full);
  font-size: 11.5px;
  font-weight: 600;
  border: 1px solid transparent;
  white-space: nowrap;
}
.status-tag--success {
  color: var(--success-600);
  background: var(--success-50);
  border-color: #bbf7d0;
}
.status-tag--warning {
  color: var(--warning-600);
  background: var(--warning-50);
  border-color: #fde68a;
}
.status-tag--danger {
  color: var(--danger-600);
  background: var(--danger-50);
  border-color: #fecaca;
}
.status-tag--muted {
  color: var(--text-secondary);
  background: var(--bg-subtle);
  border-color: var(--border-base);
}

.version-pill {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--bg-subtle);
  border: 1px solid var(--border-base);
  border-radius: 5px;
  padding: 1px 5px;
}

.effective-danger {
  color: var(--danger-600);
  font-weight: 500;
}
.effective-warning {
  color: var(--warning-600);
  font-weight: 500;
}

.bulk-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 12px 16px 0;
  padding: 9px 14px;
  border-radius: var(--radius-sm);
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
}
.bulk-bar__count {
  font-size: 12.5px;
  font-weight: 550;
  color: var(--brand-700);
}
.bulk-bar__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.file-cell__badge {
  flex-shrink: 0;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  color: var(--brand-600);
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  border-radius: 5px;
  padding: 3px 5px;
  min-width: 34px;
  text-align: center;
}
.file-cell__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-primary);
}

.chunk-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.chunk-meta__count {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  color: var(--brand-700);
  font-size: 11.5px;
  font-weight: 600;
}
.chunk-meta__strategy {
  font-size: 12px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 1080px) {
  .setup-grid {
    grid-template-columns: 1fr;
  }
  .preview-pane {
    min-height: 420px;
  }
  .preview-stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
</style>
