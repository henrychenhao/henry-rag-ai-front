<template>
  <div class="page">
    <PageHeader
      eyebrow="内容安全"
      icon="WarnTriangleFilled"
      title="敏感词管理"
      description="维护问答内容的安全词库，命中敏感词的提问或回答将被拦截或替换。"
    >
      <template #actions>
        <el-button
          type="danger"
          plain
          :disabled="selectedIds.length === 0"
          @click="handleBatchDelete()"
        >
          <el-icon><Delete /></el-icon>批量删除
        </el-button>
        <el-button type="primary" @click="handleAdd">
          <el-icon><Plus /></el-icon>新增敏感词
        </el-button>
      </template>
    </PageHeader>

    <section class="card">
      <div class="card__head">
        <div>
          <p class="card__title">
            <el-icon :size="15"><Warning /></el-icon>词条列表
            <span class="count-pill">{{ total }}</span>
          </p>
          <p class="card__subtitle">违禁词将直接阻断，其他类别仅做标记</p>
        </div>
        <span class="text-tertiary" v-if="selectedIds.length">已选 {{ selectedIds.length }} 条</span>
      </div>

      <div class="table-wrap">
        <el-table
          v-loading="isLoading"
          :data="sensitiveList"
          row-key="id"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="46" />
          <el-table-column label="敏感词" min-width="200">
            <template #default="{ row }">
              <span class="word-chip">{{ row.word }}</span>
            </template>
          </el-table-column>
          <el-table-column label="类别" width="120">
            <template #default="{ row }">
              <el-tag :type="row.category === '1' ? 'danger' : 'info'" effect="light">
                {{ row.category === '1' ? '违禁词' : '其他' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="row.status === '1' ? 'success' : 'danger'" effect="light">
                {{ row.status === '1' ? '启用' : '禁用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="180">
            <template #default="{ row }">
              <span class="text-muted">{{ row.createdAt || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="更新时间" width="180">
            <template #default="{ row }">
              <span class="text-muted">{{ row.updatedAt || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="100" fixed="right">
            <template #default="{ row }">
              <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty-state">
              <div class="empty-state__icon"><el-icon><Warning /></el-icon></div>
              <p>词库还是空的，先添加几个需要拦截的词</p>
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

    <!-- 新增敏感词对话框 -->
    <el-dialog align-center v-model="dialogVisible" title="新增敏感词" width="480px" :close-on-click-modal="false">
      <el-form ref="formRef" :model="sensitiveForm" :rules="formRules" label-width="80px">
        <el-form-item label="敏感词" prop="word">
          <el-input v-model="sensitiveForm.word" placeholder="请输入需要拦截的词" />
        </el-form-item>
        <el-form-item label="类别" prop="category">
          <el-select v-model="sensitiveForm.category" placeholder="请选择类别">
            <el-option label="违禁词（直接拦截）" value="1" />
            <el-option label="其他（仅标记）" value="2" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitForm">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import {
  querySensitiveApi,
  addSensitiveApi,
  batchDeleteSensitiveApi,
  type SensitiveInfo
} from '@/api/SensitiveApi'
import PageHeader from '@/components/PageHeader.vue'

const sensitiveList = ref<SensitiveInfo[]>([])
const total = ref(0)
const selectedIds = ref<number[]>([])
const dialogVisible = ref(false)
const formRef = ref<FormInstance>()
const isLoading = ref(false)

const queryParams = ref({ page: 1, size: 10 })

const sensitiveForm = ref({ word: '', category: '1' })

const formRules: FormRules = {
  word: [{ required: true, message: '请输入敏感词', trigger: 'blur' }],
  category: [{ required: true, message: '请选择类别', trigger: 'change' }]
}

const loadSensitiveList = async () => {
  isLoading.value = true
  try {
    const params = { page: queryParams.value.page, size: queryParams.value.size }
    const res = await querySensitiveApi(params)
    if (res.code === 0) {
      sensitiveList.value = res.data.records
      total.value = res.data.total
    } else {
      ElMessage.error(res.message || '获取敏感词列表失败')
    }
  } catch (error) {
    console.error('获取敏感词列表错误:', error)
    ElMessage.error('获取敏感词列表失败')
  } finally {
    isLoading.value = false
  }
}

const handleSelectionChange = (selection: SensitiveInfo[]) => {
  selectedIds.value = selection.map((item) => item.id)
}

const handleAdd = () => {
  sensitiveForm.value = { word: '', category: '1' }
  dialogVisible.value = true
}

const submitForm = async () => {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (!valid) return
    try {
      const res = await addSensitiveApi(sensitiveForm.value)
      if (res.code === 0) {
        ElMessage.success('添加成功')
        dialogVisible.value = false
        loadSensitiveList()
      } else {
        ElMessage.error(res.message || '添加失败')
      }
    } catch (error) {
      console.error('添加敏感词错误:', error)
      ElMessage.error('添加失败')
    }
  })
}

const handleDelete = (row: SensitiveInfo) => {
  handleBatchDelete([row.id])
}

const handleBatchDelete = (ids?: number[]) => {
  const deleteIds = ids || selectedIds.value
  if (deleteIds.length === 0) return

  ElMessageBox.confirm(`确定要删除选中的 ${deleteIds.length} 条敏感词吗？`, '删除敏感词', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning',
    confirmButtonClass: 'el-button--danger',
  })
    .then(async () => {
      try {
        const res = await batchDeleteSensitiveApi(deleteIds)
        if (res.code === 0) {
          ElMessage.success('删除成功')
          selectedIds.value = []
          loadSensitiveList()
        } else {
          ElMessage.error(res.message || '删除失败')
        }
      } catch (error) {
        console.error('删除敏感词错误:', error)
        ElMessage.error('删除失败')
      }
    })
    .catch(() => {})
}

const handleSizeChange = (val: number) => {
  queryParams.value.size = val
  queryParams.value.page = 1
  loadSensitiveList()
}

const handleCurrentChange = (val: number) => {
  queryParams.value.page = val
  loadSensitiveList()
}

onMounted(() => {
  loadSensitiveList()
})
</script>

<style scoped>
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
.word-chip {
  display: inline-block;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  background: var(--bg-subtle);
  border: 1px solid var(--border-base);
  border-radius: var(--radius-xs);
  padding: 2px 9px;
}
</style>
