<template>
  <div class="page">
    <PageHeader
      eyebrow="内容安全"
      icon="Grid"
      title="敏感词分类"
      description="为敏感词划分归类，便于按类别配置拦截策略与统计命中情况。"
    >
      <template #actions>
        <el-button type="danger" plain :disabled="!selectedRows.length" @click="handleBatchDelete">
          <el-icon><Delete /></el-icon>批量删除
        </el-button>
        <el-button type="primary" @click="handleAdd">
          <el-icon><Plus /></el-icon>新增分类
        </el-button>
      </template>
    </PageHeader>

    <section class="card">
      <div class="card__head">
        <div>
          <p class="card__title">
            <el-icon :size="15"><Grid /></el-icon>分类列表
            <span class="count-pill">{{ total }}</span>
          </p>
          <p class="card__subtitle">分类用于组织敏感词，删除分类不会删除词条</p>
        </div>
        <span class="text-tertiary" v-if="selectedRows.length">已选 {{ selectedRows.length }} 项</span>
      </div>

      <div class="table-wrap">
        <el-table
          v-loading="isLoading"
          :data="categoryList"
          row-key="id"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="46" />
          <el-table-column label="分类名称" min-width="220">
            <template #default="{ row }">
              <div class="cat-cell">
                <span class="cat-cell__icon"><el-icon><Folder /></el-icon></span>
                <span class="cat-cell__name">{{ row.categoryName }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="110">
            <template #default="{ row }">
              <el-tag :type="row.status === '1' ? 'success' : 'danger'" effect="light">
                {{ row.status === '1' ? '启用' : '禁用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="190">
            <template #default="{ row }">
              <span class="text-muted">{{ row.createdTime || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="更新时间" width="190">
            <template #default="{ row }">
              <span class="text-muted">{{ row.updateTime || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="120" fixed="right">
            <template #default="{ row }">
              <el-button link type="primary" @click="handleEdit(row)">编辑</el-button>
              <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty-state">
              <div class="empty-state__icon"><el-icon><Grid /></el-icon></div>
              <p>还没有分类，先创建一个分类来组织敏感词</p>
            </div>
          </template>
        </el-table>
      </div>

      <div class="pagination">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 30, 40]"
          :total="total"
          background
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </section>

    <!-- 分类信息对话框 -->
    <el-dialog align-center v-model="dialogVisible" :title="dialogTitle" width="480px" :close-on-click-modal="false">
      <el-form ref="categoryFormRef" :model="categoryForm" :rules="categoryRules" label-width="88px">
        <el-form-item label="分类名称" prop="categoryName">
          <el-input v-model="categoryForm.categoryName" placeholder="2 到 20 个字符" />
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
  addCategoryApi,
  queryCategoryPageApi,
  updateCategoryApi,
  batchDeleteCategoryApi,
  type CategoryInfo,
  type CategoryUpdateDto
} from '@/api/SensitiveApi'
import PageHeader from '@/components/PageHeader.vue'

const categoryList = ref<CategoryInfo[]>([])
const currentPage = ref(1)
const pageSize = ref(10)
const total = ref(0)
const isLoading = ref(false)
const selectedRows = ref<CategoryInfo[]>([])

const dialogVisible = ref(false)
const dialogTitle = ref('新增分类')
const categoryFormRef = ref<FormInstance>()
const isEdit = ref(false)
const currentId = ref<number | null>(null)

const categoryForm = ref({ categoryName: '' })

const categoryRules: FormRules = {
  categoryName: [
    { required: true, message: '请输入分类名称', trigger: 'blur' },
    { min: 2, max: 20, message: '长度在 2 到 20 个字符', trigger: 'blur' }
  ]
}

const loadCategoryData = async () => {
  isLoading.value = true
  try {
    const response = await queryCategoryPageApi({
      page: currentPage.value,
      size: pageSize.value
    })
    if (response.code === 0) {
      const data = response.data
      categoryList.value = data.records
      total.value = data.total
    } else {
      ElMessage.error(response.message || '获取数据失败')
    }
  } catch (error) {
    console.error('Error:', error)
    ElMessage.error('获取数据失败')
  } finally {
    isLoading.value = false
  }
}

const handleCurrentChange = (val: number) => {
  currentPage.value = val
  loadCategoryData()
}

const handleSizeChange = (val: number) => {
  pageSize.value = val
  currentPage.value = 1
  loadCategoryData()
}

const handleSelectionChange = (rows: CategoryInfo[]) => {
  selectedRows.value = rows
}

const handleAdd = () => {
  isEdit.value = false
  dialogTitle.value = '新增分类'
  currentId.value = null
  categoryForm.value = { categoryName: '' }
  dialogVisible.value = true
}

const handleEdit = (row: CategoryInfo) => {
  isEdit.value = true
  dialogTitle.value = '编辑分类'
  currentId.value = row.id
  categoryForm.value = { categoryName: row.categoryName }
  dialogVisible.value = true
}

const handleDelete = (row: CategoryInfo) => {
  ElMessageBox.confirm(`确定要删除分类 ${row.categoryName} 吗？`, '删除分类', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning',
    confirmButtonClass: 'el-button--danger',
  })
    .then(async () => {
      try {
        const response = await batchDeleteCategoryApi([row.id])
        if (response.code === 0) {
          ElMessage.success('删除成功')
          loadCategoryData()
        } else {
          ElMessage.error(response.message || '删除失败')
        }
      } catch (error) {
        console.error('Error:', error)
        ElMessage.error('删除失败')
      }
    })
    .catch(() => {})
}

const handleBatchDelete = () => {
  if (!selectedRows.value.length) {
    ElMessage.warning('请选择要删除的分类')
    return
  }
  const categoryNames = selectedRows.value.map((row) => row.categoryName).join('、')
  ElMessageBox.confirm(`确定要删除以下分类吗？\n${categoryNames}`, '批量删除', {
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    type: 'warning',
    confirmButtonClass: 'el-button--danger',
  })
    .then(async () => {
      try {
        const ids = selectedRows.value.map((row) => row.id)
        const response = await batchDeleteCategoryApi(ids)
        if (response.code === 0) {
          ElMessage.success('批量删除成功')
          loadCategoryData()
        } else {
          ElMessage.error(response.message || '批量删除失败')
        }
      } catch (error) {
        console.error('Error:', error)
        ElMessage.error('批量删除失败')
      }
    })
    .catch(() => {})
}

const submitForm = async () => {
  if (!categoryFormRef.value) return
  await categoryFormRef.value.validate(async (valid: boolean) => {
    if (!valid) return
    try {
      let response
      if (isEdit.value && currentId.value) {
        const updateData: CategoryUpdateDto = {
          id: currentId.value,
          categoryName: categoryForm.value.categoryName
        }
        response = await updateCategoryApi(updateData)
      } else {
        response = await addCategoryApi(categoryForm.value)
      }

      if (response.code === 0) {
        ElMessage.success(isEdit.value ? '更新分类成功' : '添加分类成功')
        dialogVisible.value = false
        loadCategoryData()
      } else {
        ElMessage.error(response.message || (isEdit.value ? '更新失败' : '添加失败'))
      }
    } catch (error) {
      console.error('Error:', error)
      ElMessage.error(isEdit.value ? '更新失败' : '添加失败')
    }
  })
}

onMounted(() => {
  loadCategoryData()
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
.cat-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}
.cat-cell__icon {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--brand-50);
  border: 1px solid var(--brand-100);
  color: var(--brand-600);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
}
.cat-cell__name {
  font-weight: 500;
  color: var(--text-primary);
}
</style>
