<template>
  <div class="page">
    <PageHeader
      eyebrow="运维审计"
      icon="List"
      title="日志管理"
      description="记录接口调用的方法、类与入参，用于问题追溯与行为审计。"
    >
      <template #actions>
        <el-button @click="loadLogData">
          <el-icon><Refresh /></el-icon>刷新
        </el-button>
        <el-button type="danger" plain @click="handleBatchDelete">
          <el-icon><Delete /></el-icon>清空日志
        </el-button>
      </template>
    </PageHeader>

    <section class="card">
      <!-- 筛选区 -->
      <div class="filter-bar">
        <el-form :inline="true" :model="searchForm" ref="searchFormRef" class="filter-form">
          <el-form-item label="方法名" prop="methodName">
            <el-input v-model="searchForm.methodName" placeholder="如 pageQuery" clearable class="filter-input" />
          </el-form-item>
          <el-form-item label="类名" prop="className">
            <el-input v-model="searchForm.className" placeholder="如 UserController" clearable class="filter-input" />
          </el-form-item>
          <el-form-item label="请求参数" prop="requestParams">
            <el-input v-model="searchForm.requestParams" placeholder="关键字" clearable class="filter-input" />
          </el-form-item>
          <el-form-item class="filter-actions">
            <el-button type="primary" @click="handleSearch">
              <el-icon><Search /></el-icon>查询
            </el-button>
            <el-button @click="resetSearch">重置</el-button>
          </el-form-item>
        </el-form>
      </div>

      <div class="list-head">
        <div>
          <p class="card__title">
            <el-icon :size="15"><Document /></el-icon>调用记录
            <span class="count-pill">{{ total }}</span>
          </p>
          <p class="card__subtitle">按产生时间倒序展示最近调用</p>
        </div>
        <span class="text-tertiary" v-if="selectedIds.length">已选 {{ selectedIds.length }} 条</span>
      </div>

      <div class="table-wrap">
        <el-table
          v-loading="isLoading"
          :data="logList"
          row-key="id"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="46" />
          <el-table-column label="方法名" width="170">
            <template #default="{ row }">
              <span class="method-chip">{{ row.methodName }}</span>
            </template>
          </el-table-column>
          <el-table-column label="类名" min-width="240">
            <template #default="{ row }">
              <span class="text-mono text-muted">{{ row.className }}</span>
            </template>
          </el-table-column>
          <el-table-column label="产生时间" width="180">
            <template #default="{ row }">
              <span class="text-muted">{{ formatTime(row.requestTime) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="请求参数" min-width="300">
            <template #default="{ row }">
              <span class="param-text" :title="row.requestParams">{{ row.requestParams || '—' }}</span>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty-state">
              <div class="empty-state__icon"><el-icon><Document /></el-icon></div>
              <p>暂无调用记录</p>
            </div>
          </template>
        </el-table>
      </div>

      <div class="pagination">
        <el-pagination
          v-model:current-page="queryParams.page"
          v-model:page-size="queryParams.size"
          :page-sizes="[10, 20, 50, 100]"
          :total="total"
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
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { queryLogApi, batchDeleteLogApi, type LogInfo, type LogQueryParams } from '@/api/LogApi'
import type { FormInstance } from 'element-plus'
import PageHeader from '@/components/PageHeader.vue'

const logList = ref<LogInfo[]>([])
const total = ref(0)
const isLoading = ref(false)
const selectedIds = ref<string[]>([])
const searchFormRef = ref<FormInstance>()

const queryParams = ref<LogQueryParams>({
  page: 1,
  size: 10,
  methodName: '',
  className: '',
  requestParams: ''
})

const searchForm = ref({
  methodName: '',
  className: '',
  requestParams: ''
})

const formatTime = (time: string | Date) => {
  if (!time) return '—'
  const d = new Date(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const loadLogData = async () => {
  isLoading.value = true
  try {
    const params = { ...queryParams.value }
    const res = await queryLogApi(params)
    if (res.code === 0) {
      logList.value = res.data.records
      total.value = res.data.total
    } else {
      ElMessage.error(res.message || '获取日志列表失败')
    }
  } catch (error) {
    console.error('获取日志列表错误:', error)
    ElMessage.error('获取日志列表失败')
  } finally {
    isLoading.value = false
  }
}

const handleSelectionChange = (selection: LogInfo[]) => {
  selectedIds.value = selection.map((item) => item.id.toString())
}

const handleBatchDelete = () => {
  ElMessageBox.confirm('确定要清空全部日志吗？该操作不可恢复。', '清空日志', {
    confirmButtonText: '清空',
    cancelButtonText: '取消',
    type: 'warning',
    confirmButtonClass: 'el-button--danger',
  })
    .then(async () => {
      try {
        const res = await batchDeleteLogApi()
        if (res.code === 0) {
          ElMessage.success('日志已清空')
          loadLogData()
        } else {
          ElMessage.error(res.message || '删除失败')
        }
      } catch (error) {
        console.error('删除日志错误:', error)
        ElMessage.error('删除失败')
      }
    })
    .catch(() => {})
}

const handleSearch = () => {
  queryParams.value = { ...queryParams.value, ...searchForm.value, page: 1 }
  loadLogData()
}

const resetSearch = () => {
  if (searchFormRef.value) searchFormRef.value.resetFields()
  queryParams.value = { page: 1, size: 10, methodName: '', className: '', requestParams: '' }
  loadLogData()
}

const handleSizeChange = (val: number) => {
  queryParams.value.size = val
  queryParams.value.page = 1
  loadLogData()
}

const handleCurrentChange = (val: number) => {
  queryParams.value.page = val
  loadLogData()
}

onMounted(() => {
  loadLogData()
})
</script>

<style scoped>
.filter-bar {
  padding: 16px 22px 4px;
  border-bottom: 1px solid var(--border-light);
  background: var(--bg-subtle);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
}
.filter-form :deep(.el-form-item) {
  margin-bottom: 12px;
  margin-right: 14px;
}
.filter-form :deep(.el-form-item__label) {
  font-size: 12.5px;
  color: var(--text-secondary);
}
.filter-input {
  width: 180px;
}
.filter-actions {
  margin-right: 0;
}

.list-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 22px 10px;
}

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

.method-chip {
  display: inline-block;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--brand-700);
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  border-radius: 5px;
  padding: 2px 7px;
}

.param-text {
  display: block;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
</style>
