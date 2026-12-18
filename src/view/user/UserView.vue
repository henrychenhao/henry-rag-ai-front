<template>
  <div class="page">
    <PageHeader
      eyebrow="组织管理"
      icon="UserFilled"
      title="用户管理"
      description="维护账号、联系方式与启用状态。新增用户会直接开通知识库问答权限。"
    >
      <template #actions>
        <el-button @click="loadStoreFileData">
          <el-icon><Refresh /></el-icon>刷新
        </el-button>
        <el-button type="primary" @click="handleAdd">
          <el-icon><Plus /></el-icon>新增用户
        </el-button>
      </template>
    </PageHeader>

    <section class="card">
      <div class="card__head">
        <div>
          <p class="card__title">
            <el-icon :size="15"><User /></el-icon>成员列表
            <span class="count-pill">{{ total }}</span>
          </p>
          <p class="card__subtitle">共 {{ total }} 位成员，支持按姓名检索</p>
        </div>
        <div class="toolbar__right">
          <el-input
            v-model="searchName"
            placeholder="按姓名搜索"
            clearable
            class="search-input"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #prefix><el-icon><Search /></el-icon></template>
          </el-input>
          <el-button type="primary" plain @click="handleSearch">搜索</el-button>
        </div>
      </div>

      <div class="table-wrap">
        <el-table
          v-loading="isLoading"
          :data="userList"
          row-key="id"
        >
          <el-table-column label="姓名" min-width="150">
            <template #default="{ row }">
              <div class="user-cell">
                <span class="user-cell__avatar">{{ (row.name || row.userName || 'U').charAt(0) }}</span>
                <span class="user-cell__name">{{ row.name || '—' }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column label="用户名" min-width="130">
            <template #default="{ row }">
              <span class="text-muted">@{{ row.userName }}</span>
            </template>
          </el-table-column>
          <el-table-column label="手机号" width="140">
            <template #default="{ row }">
              <span class="text-mono">{{ row.phone || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="sex" label="性别" width="80" />
          <el-table-column label="身份证号" width="200">
            <template #default="{ row }">
              <span class="text-mono text-muted">{{ row.idNumber || '—' }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="row.status === 1 ? 'success' : 'danger'" effect="light">
                {{ row.status === 1 ? '启用' : '禁用' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="170">
            <template #default="{ row }">
              <span class="text-muted">{{ row.createTime || '—' }}</span>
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
              <div class="empty-state__icon"><el-icon><User /></el-icon></div>
              <p>没有匹配的成员，换个关键字试试</p>
            </div>
          </template>
        </el-table>
      </div>

      <div class="pagination">
        <el-pagination
          v-model:current-page="queryFileDto.page"
          v-model:page-size="queryFileDto.pageSize"
          :page-sizes="[10, 20, 30, 40]"
          :total="total"
          background
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </section>

    <!-- 用户信息对话框 -->
    <el-dialog align-center v-model="dialogVisible" :title="dialogTitle" width="520px" :close-on-click-modal="false">
      <el-form
        ref="userFormRef"
        :model="userForm"
        :rules="isEdit ? editRules : userRules"
        label-width="88px"
      >
        <el-form-item label="姓名" prop="name">
          <el-input v-model="userForm.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="用户名" prop="userName">
          <el-input v-model="userForm.userName" placeholder="用于登录的账号" />
        </el-form-item>
        <el-form-item label="密码" prop="password" v-if="!isEdit">
          <el-input v-model="userForm.password" type="password" show-password placeholder="至少 5 位" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone">
          <el-input v-model="userForm.phone" placeholder="11 位手机号" />
        </el-form-item>
        <el-form-item label="性别" prop="sex">
          <el-radio-group v-model="userForm.sex">
            <el-radio label="男">男</el-radio>
            <el-radio label="女">女</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="身份证号" prop="idNumber">
          <el-input v-model="userForm.idNumber" placeholder="请输入身份证号" />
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
import { queryFileApi, registerUserApi, updateUserApi } from '@/api/UserApi'
import { QueryFileDto } from "@/api/dto.ts"
import type { FormInstance, FormRules } from 'element-plus'
import PageHeader from '@/components/PageHeader.vue'

interface UserInfo {
  id: number
  name: string
  userName: string
  password: string
  phone: string
  sex: string
  idNumber: string
  status: number
  createTime: string
  updateTime: string
  createUser: string | null
  updateUser: string | null
}

const queryFileDto = ref<QueryFileDto>({ page: 1, pageSize: 10, fileName: "" })
const searchName = ref('')
const userList = ref<UserInfo[]>([])
const total = ref(0)
const isLoading = ref(false)

const dialogVisible = ref(false)
const dialogTitle = ref('新增用户')
const userFormRef = ref<FormInstance>()

const userForm = ref({
  name: '', userName: '', password: '', phone: '', sex: '男', idNumber: ''
})

const isEdit = ref(false)
const currentUserId = ref<number | null>(null)

const userRules: FormRules = {
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  userName: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  phone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' }
  ],
  sex: [{ required: true, message: '请选择性别', trigger: 'change' }],
  idNumber: [
    { required: true, message: '请输入身份证号', trigger: 'blur' },
    { pattern: /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/, message: '请输入正确的身份证号', trigger: 'blur' }
  ]
}

const editRules: FormRules = {
  name: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  userName: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  phone: [
    { required: true, message: '请输入手机号', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' }
  ],
  sex: [{ required: true, message: '请选择性别', trigger: 'change' }],
  idNumber: [
    { required: true, message: '请输入身份证号', trigger: 'blur' },
    { pattern: /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/, message: '请输入正确的身份证号', trigger: 'blur' }
  ]
}

const loadStoreFileData = () => {
  isLoading.value = true
  const params = {
    page: queryFileDto.value.page,
    pageSize: queryFileDto.value.pageSize,
    fileName: undefined,
    name: searchName.value,
  }
  queryFileApi(params)
    .then((res) => {
      if (res.code == 0) {
        total.value = res.data.total
        userList.value = res.data.records
      } else {
        ElMessage({ type: "error", message: res.message })
      }
    })
    .catch((err) => {
      ElMessage({ type: "error", message: err })
    })
    .finally(() => {
      isLoading.value = false
    })
}

const handleSearch = () => {
  queryFileDto.value.page = 1
  loadStoreFileData()
}

const handleCurrentChange = () => {
  loadStoreFileData()
}

const handleSizeChange = () => {
  queryFileDto.value.page = 1
  loadStoreFileData()
}

const handleAdd = () => {
  isEdit.value = false
  dialogTitle.value = '新增用户'
  currentUserId.value = null
  userForm.value = { name: '', userName: '', password: '', phone: '', sex: '男', idNumber: '' }
  dialogVisible.value = true
}

const handleEdit = (row: UserInfo) => {
  isEdit.value = true
  dialogTitle.value = '编辑用户'
  currentUserId.value = row.id
  userForm.value = {
    name: row.name,
    userName: row.userName,
    password: '',
    phone: row.phone,
    sex: row.sex,
    idNumber: row.idNumber
  }
  dialogVisible.value = true
}

const handleDelete = (row: UserInfo) => {
  ElMessageBox.confirm(`确定要删除用户 ${row.name} 吗？`, '删除用户', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning',
    confirmButtonClass: 'el-button--danger',
  })
    .then(() => {
      ElMessage.info('删除用户接口尚未开放')
    })
    .catch(() => {})
}

const submitForm = async () => {
  if (!userFormRef.value) return
  await userFormRef.value.validate(async (valid) => {
    if (!valid) return
    try {
      let response
      if (isEdit.value && currentUserId.value) {
        response = await updateUserApi({
          id: currentUserId.value,
          name: userForm.value.name,
          userName: userForm.value.userName,
          phone: userForm.value.phone,
          sex: userForm.value.sex,
          idNumber: userForm.value.idNumber
        })
      } else {
        response = await registerUserApi(userForm.value)
      }

      if (response.code === 0) {
        ElMessage.success(isEdit.value ? '编辑用户成功' : '添加用户成功')
        dialogVisible.value = false
        loadStoreFileData()
      } else {
        ElMessage.error(response.message || '操作失败')
      }
    } catch (error) {
      console.error('Error:', error)
      ElMessage.error('操作失败')
    }
  })
}

onMounted(() => {
  loadStoreFileData()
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
.search-input {
  width: 200px;
}
.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}
.user-cell__avatar {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--brand-50);
  color: var(--brand-700);
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--brand-100);
}
.user-cell__name {
  font-weight: 500;
  color: var(--text-primary);
}
</style>
