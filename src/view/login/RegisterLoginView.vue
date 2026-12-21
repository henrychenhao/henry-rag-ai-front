<template>
  <!-- ==================== 未登录：分栏登录页 ==================== -->
  <div class="auth" v-if="!isLoggedIn">
    <section class="auth__aside">
      <div class="auth__brand">
        <div class="brand-mark">
          <svg viewBox="0 0 24 24" fill="none">
            <path
              d="M4 6.5C4 5.12 5.12 4 6.5 4h5.2c3.9 0 7.1 3.2 7.1 7.1 0 2.2-1 4.2-2.6 5.5l2.3 3.1-3.2 1.3-1.9-2.6a7.1 7.1 0 0 1-1.7.2H6.5A2.5 2.5 0 0 1 4 16.1V6.5Z"
              fill="white" fill-opacity=".95" />
            <circle cx="10" cy="11" r="1.6" fill="#6366F1" />
            <circle cx="15" cy="11" r="1.6" fill="#8B5CF6" />
          </svg>
        </div>
        <span>Henry RAG</span>
      </div>

      <h1 class="auth__headline">把散落的文档<br />变成可对话的知识</h1>
      <p class="auth__lead">
        基于 RAG 检索增强生成，接入你的私有知识库，让每一次提问都有据可依。
      </p>

      <ul class="auth__features">
        <li>
          <span class="feature-icon"><el-icon><Search /></el-icon></span>
          <div>
            <strong>语义检索</strong>
            <p>向量化匹配，跨文档定位相关片段</p>
          </div>
        </li>
        <li>
          <span class="feature-icon"><el-icon><Collection /></el-icon></span>
          <div>
            <strong>多格式知识库</strong>
            <p>支持 PDF、Word、Markdown、Excel 等文档</p>
          </div>
        </li>
        <li>
          <span class="feature-icon"><el-icon><ChatDotRound /></el-icon></span>
          <div>
            <strong>流式问答</strong>
            <p>逐字输出回答，并标注引用来源</p>
          </div>
        </li>
      </ul>

      <p class="auth__foot">Spring AI · Milvus · 阿里云百炼 · 本地私有部署</p>
    </section>

    <section class="auth__main">
      <div class="auth-card">
        <h2 class="auth-card__title">欢迎回来</h2>
        <p class="auth-card__sub">登录后即可开始与知识库对话</p>

        <el-form
          :model="loginForm"
          ref="formRef"
          class="auth-form"
          v-loading="isLoading"
          element-loading-text="登录中..."
          @keyup.enter="handleLogin"
        >
          <el-form-item prop="userName" :rules="[{ required: true, message: '请输入用户名', trigger: 'blur' }]">
            <el-input v-model="loginForm.userName" size="large" placeholder="用户名">
              <template #prefix><el-icon><User /></el-icon></template>
            </el-input>
          </el-form-item>
          <el-form-item prop="password" :rules="[{ required: true, message: '请输入密码', trigger: 'blur' }]">
            <el-input v-model="loginForm.password" size="large" type="password" show-password placeholder="密码">
              <template #prefix><el-icon><Lock /></el-icon></template>
            </el-input>
          </el-form-item>

          <el-button type="primary" size="large" class="auth-submit" :loading="isLoading" @click="handleLogin">
            登 录
          </el-button>
        </el-form>

        <div class="auth-alt">
          还没有账号？
          <el-button link type="primary" @click="showRegisterDialog">立即注册</el-button>
        </div>
      </div>
      <p class="auth-copyright">© 2026 Henry RAG · 知识库 AI 问答系统</p>
    </section>
  </div>

  <!-- ==================== 已登录：个人中心 ==================== -->
  <div v-else class="page">
    <PageHeader eyebrow="账户" icon="User" title="个人中心" description="查看与维护你的账号信息、登录凭证。">
      <template #actions>
        <el-button @click="showPasswordDialog">修改密码</el-button>
        <el-button type="primary" @click="startEdit">编辑资料</el-button>
      </template>
    </PageHeader>

    <section class="profile-grid">
      <div class="card profile-card">
        <div class="profile-card__hero">
          <el-avatar :size="64" :src="avatarUrl" class="profile-avatar">
            {{ userInfo.userName?.charAt(0)?.toUpperCase() }}
          </el-avatar>
          <div class="profile-identity">
            <h3>{{ userInfo.name || userInfo.userName }}</h3>
            <p>@{{ userInfo.userName }} · {{ userInfo.sex || '—' }}</p>
          </div>
          <el-tag :type="userInfo.status === 1 ? 'success' : 'danger'" effect="light" round>
            {{ userInfo.status === 1 ? '账号正常' : '已禁用' }}
          </el-tag>
        </div>
        <div class="profile-meta">
          <div class="meta-item">
            <span class="meta-label">手机号</span>
            <span class="meta-value">{{ userInfo.phone || '—' }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">身份证号</span>
            <span class="meta-value text-mono">{{ userInfo.idNumber || '—' }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">注册时间</span>
            <span class="meta-value">{{ userInfo.createTime || '—' }}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">最近更新</span>
            <span class="meta-value">{{ userInfo.updateTime || '—' }}</span>
          </div>
        </div>
        <div class="profile-actions">
          <el-button text type="danger" @click="handleLogout">
            <el-icon><SwitchButton /></el-icon>退出登录
          </el-button>
        </div>
      </div>

      <div class="card profile-tips">
        <h4>安全建议</h4>
        <ul>
          <li>定期更换登录密码，避免与其他平台重复</li>
          <li>不要在公共设备上保持登录状态</li>
          <li>敏感操作请确认当前账号权限</li>
        </ul>
        <el-divider />
        <h4>当前权限</h4>
        <p class="profile-tips__role">
          <el-tag size="small" effect="plain">
            {{ roleLabel }}
          </el-tag>
          <span class="text-tertiary">{{ roleDesc }}</span>
        </p>
      </div>
    </section>

    <!-- ============ 编辑资料对话框 ============ -->
    <el-dialog align-center v-model="profileDialogVisible" title="编辑资料" width="520px" :close-on-click-modal="false">
      <el-form :model="editForm" ref="editFormRef" label-width="88px">
        <el-form-item label="用户名" prop="userName">
          <el-input v-model="editForm.userName" placeholder="请输入用户名" />
        </el-form-item>
        <el-form-item label="姓名" prop="name">
          <el-input v-model="editForm.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone">
          <el-input v-model="editForm.phone" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="性别" prop="sex">
          <el-select v-model="editForm.sex" placeholder="请选择性别">
            <el-option label="男" value="男" />
            <el-option label="女" value="女" />
          </el-select>
        </el-form-item>
        <el-form-item label="身份证号" prop="idNumber">
          <el-input v-model="editForm.idNumber" placeholder="请输入身份证号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="cancelEdit">取消</el-button>
        <el-button type="primary" @click="handleUpdate">保存</el-button>
      </template>
    </el-dialog>

    <!-- ============ 注册对话框 ============ -->
    <el-dialog align-center v-model="registerDialogVisible" title="创建账号" width="520px" :close-on-click-modal="false">
      <el-form :model="registerForm" ref="registerFormRef" label-width="88px">
        <el-form-item label="用户名" prop="userName" :rules="[{ required: true, message: '请输入用户名', trigger: 'blur' }]">
          <el-input v-model="registerForm.userName" placeholder="用于登录，建议英文或数字" />
        </el-form-item>
        <el-form-item label="密码" prop="password" :rules="[{ required: true, message: '请输入密码', trigger: 'blur' }]">
          <el-input v-model="registerForm.password" type="password" show-password placeholder="至少 5 位" />
        </el-form-item>
        <el-form-item label="姓名" prop="name" :rules="[{ required: true, message: '请输入姓名', trigger: 'blur' }]">
          <el-input v-model="registerForm.name" placeholder="请输入姓名" />
        </el-form-item>
        <el-form-item label="手机号" prop="phone" :rules="[{ required: true, message: '请输入手机号', trigger: 'blur' }]">
          <el-input v-model="registerForm.phone" placeholder="请输入手机号" />
        </el-form-item>
        <el-form-item label="性别" prop="sex">
          <el-select v-model="registerForm.sex" placeholder="请选择性别">
            <el-option label="男" value="男" />
            <el-option label="女" value="女" />
          </el-select>
        </el-form-item>
        <el-form-item label="身份证号" prop="idNumber" :rules="[{ required: true, message: '请输入身份证号', trigger: 'blur' }]">
          <el-input v-model="registerForm.idNumber" placeholder="请输入身份证号" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="registerDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleRegister">注册</el-button>
      </template>
    </el-dialog>

    <!-- ============ 修改密码对话框 ============ -->
    <el-dialog align-center v-model="passwordDialogVisible" title="修改密码" width="520px" :close-on-click-modal="false">
      <el-form ref="passwordFormRef" :model="passwordForm" :rules="passwordRules" label-width="88px">
        <el-form-item label="原密码" prop="oldPassword">
          <el-input v-model="passwordForm.oldPassword" type="password" show-password placeholder="请输入原密码" />
        </el-form-item>
        <el-form-item label="新密码" prop="newPassword">
          <el-input v-model="passwordForm.newPassword" type="password" show-password placeholder="请输入新密码" />
        </el-form-item>
        <el-form-item label="确认密码" prop="confirmPassword">
          <el-input v-model="passwordForm.confirmPassword" type="password" show-password placeholder="请再次输入新密码" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="passwordDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleUpdatePassword">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { setAuth, clearAuth } from '@/store/auth'
import { ElMessage, ElMessageBox, FormInstance, FormRules } from 'element-plus'
import router from '@/router'
import { BASE_URL } from '@/http/config'
import { updatePasswordApi } from '@/api/UserApi'
import PageHeader from '@/components/PageHeader.vue'

interface UserInfo {
  id: number;
  name: string;
  userName: string;
  password: string;
  phone: string;
  sex: string;
  idNumber: string;
  status: number;
  createTime: string;
  updateTime: string;
  createUser: string | null;
  updateUser: string | null;
}

const loginForm = ref({ userName: '', password: '' })
const formRef = ref<FormInstance>()

const registerForm = ref({
  name: '', userName: '', password: '', phone: '', sex: '男', idNumber: '', status: 1
})

const registerDialogVisible = ref(false)
const isLoggedIn = ref(false)
const userInfo = ref<UserInfo>({
  id: 0, name: '', userName: '', password: '', phone: '', sex: '', idNumber: '',
  status: 1, createTime: '', updateTime: '', createUser: null, updateUser: null
})
const profileDialogVisible = ref(false)
const avatarUrl = ref('')
const isLoading = ref(false)
const isEditing = ref(false)
const editForm = ref({ id: 0, userName: '', name: '', phone: '', sex: '', idNumber: '' })
const passwordDialogVisible = ref(false)
const passwordFormRef = ref<FormInstance>()
const passwordForm = ref({ id: 0, oldPassword: '', newPassword: '', confirmPassword: '' })

const roleLabel = computed(() => (localStorage.getItem('userRole') === 'admin' ? '管理员' : '普通用户'))
const roleDesc = computed(() =>
  localStorage.getItem('userRole') === 'admin' ? '可管理用户、日志与敏感词' : '可使用问答、绘画与个人知识库'
)

const fetchUserInfo = async () => {
  try {
    const token = localStorage.getItem('token')
    const userId = localStorage.getItem('userId')
    if (!token || !userId) return
    const response = await fetch(BASE_URL + `/user/${userId}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const data = await response.json()
    if (data.code === 0) {
      userInfo.value = data.data
      isLoggedIn.value = true
    }
  } catch (error) {
    console.error('获取用户信息失败:', error)
  }
}

const handleLogout = async () => {
  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '退出登录', {
      confirmButtonText: '退出', cancelButtonText: '取消', type: 'warning'
    })
    clearAuth()
    isLoggedIn.value = false
    userInfo.value = {
      id: 0, name: '', userName: '', password: '', phone: '', sex: '', idNumber: '',
      status: 1, createTime: '', updateTime: '', createUser: null, updateUser: null
    }
    ElMessage({ message: '已成功退出登录', type: 'success' })
  } catch { /* 用户取消 */ }
}

const handleLogin = async () => {
  if (!loginForm.value.userName || !loginForm.value.password) {
    ElMessage({ message: '请输入用户名和密码', type: 'warning' })
    return
  }
  try {
    isLoading.value = true
    const response = await fetch(
      BASE_URL + `/user/login?userName=${loginForm.value.userName}&password=${loginForm.value.password}`,
      { method: 'POST' }
    )
    const data = await response.json()
    if (data.code === 0) {
      // 顺序至关重要，禁止调换：
      // ① 先落 localStorage（路由守卫放行；此时 route.name 仍是 login，
      //    BasicLayout 依据路由条件继续渲染全屏登录页，无布局切换）
      localStorage.setItem('token', data.data.token)
      localStorage.setItem('userRole', data.data.isAdmin ? 'admin' : 'user')
      localStorage.setItem('userName', data.data.name || data.data.userName)
      localStorage.setItem('userId', data.data.id)
      ElMessage({ message: '登录成功', type: 'success' })
      // ② 路由先切换：route.name 变化驱动 BasicLayout 切到工作台外壳，
      //    RouterView 首次渲染的就是 RagChatView（唯一一次入场动画，无中断）。
      //    若先置响应式信号、再等网络后跳路由，外壳会先在旧路由上渲染登录组件，
      //    其 enter 动画被路由切换打断，out-in 过渡死锁导致内容区空白
      await router.push('/ragChat')
      // ③ 补响应式信号（幂等：isAuthPage 由 route.name 条件维持 false）
      setAuth(data.data.token, data.data.isAdmin ? 'admin' : 'user', data.data.id)
      await fetchUserInfo()
    } else {
      ElMessage({ message: data.message, type: 'error' })
    }
  } catch (error) {
    console.error('登录错误:', error)
    ElMessage({ message: '登录失败，请稍后重试', type: 'error' })
  } finally {
    isLoading.value = false
  }
}

const handleRegister = async () => {
  try {
    isLoading.value = true
    const response = await fetch(BASE_URL + '/user/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(registerForm.value),
    })
    const data = await response.json()
    if (data.code === 0) {
      ElMessage({ message: '注册成功', type: 'success' })
      registerDialogVisible.value = false
      registerForm.value = { name: '', userName: '', password: '', phone: '', sex: '男', idNumber: '', status: 1 }
    } else {
      ElMessage({ message: data.message, type: 'error' })
    }
  } catch (error) {
    console.error('注册错误:', error)
    ElMessage({ message: '注册失败，请稍后重试', type: 'error' })
  } finally {
    isLoading.value = false
  }
}

const showRegisterDialog = () => { registerDialogVisible.value = true }

const startEdit = () => {
  editForm.value = {
    id: userInfo.value.id,
    userName: userInfo.value.userName,
    name: userInfo.value.name,
    phone: userInfo.value.phone,
    sex: userInfo.value.sex,
    idNumber: userInfo.value.idNumber
  }
  profileDialogVisible.value = true
  isEditing.value = true
}

const cancelEdit = () => {
  isEditing.value = false
  profileDialogVisible.value = false
}

const handleUpdate = async () => {
  try {
    isLoading.value = true
    const token = localStorage.getItem('token')
    const response = await fetch(BASE_URL + '/user/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(editForm.value)
    })
    const data = await response.json()
    if (data.code === 0) {
      ElMessage({ message: '更新成功', type: 'success' })
      await fetchUserInfo()
      isEditing.value = false
      profileDialogVisible.value = false
    } else {
      ElMessage({ message: data.message || '更新失败', type: 'error' })
    }
  } catch (error) {
    console.error('更新用户信息失败:', error)
    ElMessage({ message: '更新失败，请稍后重试', type: 'error' })
  } finally {
    isLoading.value = false
  }
}

const passwordRules: FormRules = {
  oldPassword: [
    { required: true, message: '请输入原密码', trigger: 'blur' },
    { min: 5, max: 20, message: '密码长度在 5 到 20 个字符', trigger: 'blur' }
  ],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 5, max: 20, message: '密码长度在 5 到 20 个字符', trigger: 'blur' }
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    { min: 5, max: 20, message: '密码长度在 5 到 20 个字符', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== passwordForm.value.newPassword) {
          callback(new Error('两次输入的密码不一致'))
        } else {
          callback()
        }
      },
      trigger: 'blur'
    }
  ]
}

const showPasswordDialog = () => {
  passwordForm.value = { id: userInfo.value.id, oldPassword: '', newPassword: '', confirmPassword: '' }
  passwordDialogVisible.value = true
}

const handleUpdatePassword = async () => {
  if (!passwordFormRef.value) return
  await passwordFormRef.value.validate(async (valid: boolean) => {
    if (!valid) return
    try {
      isLoading.value = true
      const response: any = await updatePasswordApi(passwordForm.value)
      if (response.code === 0) {
        ElMessage.success('密码修改成功')
        passwordDialogVisible.value = false
        passwordForm.value = { id: userInfo.value.id, oldPassword: '', newPassword: '', confirmPassword: '' }
      } else {
        ElMessage.error(response.message || '密码修改失败')
      }
    } catch (error) {
      console.error('修改密码失败:', error)
      ElMessage.error('密码修改失败，请稍后重试')
    } finally {
      isLoading.value = false
    }
  })
}

onMounted(() => {
  const token = localStorage.getItem('token')
  if (token) fetchUserInfo()
})
</script>

<style scoped>
/* ==================== 登录分栏 ==================== */
.auth {
  display: flex;
  min-height: 100vh;
  background: var(--bg-surface);
}

.auth__aside {
  position: relative;
  flex: 1.05;
  display: flex;
  flex-direction: column;
  padding: 48px 56px;
  color: #fff;
  background: linear-gradient(150deg, #312e81 0%, #4f46e5 52%, #7c3aed 100%);
  overflow: hidden;
}
.auth__aside::before {
  content: "";
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.14) 1px, transparent 1px);
  background-size: 24px 24px;
  mask-image: linear-gradient(180deg, rgba(0, 0, 0, 0.9), transparent 78%);
  pointer-events: none;
}
.auth__aside::after {
  content: "";
  position: absolute;
  width: 520px;
  height: 520px;
  right: -180px;
  bottom: -220px;
  border-radius: 50%;
  background: radial-gradient(circle at 30% 30%, rgba(168, 85, 247, 0.55), rgba(99, 102, 241, 0) 70%);
  pointer-events: none;
}

.auth__brand {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 16px;
  font-weight: 650;
  letter-spacing: 0.01em;
}
.brand-mark {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(6px);
}
.brand-mark svg { width: 24px; height: 24px; }

.auth__headline {
  position: relative;
  margin-top: 72px;
  font-size: 40px;
  line-height: 1.28;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.auth__lead {
  position: relative;
  margin-top: 18px;
  font-size: 14.5px;
  line-height: 1.8;
  color: rgba(255, 255, 255, 0.92);
  max-width: 420px;
}

.auth__features {
  position: relative;
  list-style: none;
  margin-top: 44px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 440px;
}
.auth__features li {
  display: flex;
  align-items: flex-start;
  gap: 13px;
}
.feature-icon {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.2);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
}
.auth__features strong {
  font-size: 14px;
  font-weight: 600;
}
.auth__features p {
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.84);
  margin-top: 2px;
}
.auth__foot {
  position: relative;
  margin-top: auto;
  padding-top: 40px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.88);
  letter-spacing: 0.02em;
}

/* 右侧登录区 */
.auth__main {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 40px 28px;
  background: var(--bg-surface);
}
.auth-card {
  width: 100%;
  max-width: 380px;
}
.auth-card__title {
  font-size: 26px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
}
.auth-card__sub {
  margin-top: 8px;
  font-size: 13.5px;
  color: var(--text-secondary);
}
.auth-form {
  margin-top: 30px;
}
.auth-form :deep(.el-input__wrapper) {
  height: 44px;
  border-radius: var(--radius-md);
  box-shadow: 0 0 0 1px var(--border-base) inset;
}
.auth-form :deep(.el-form-item) {
  margin-bottom: 16px;
}
.auth-submit {
  width: 100%;
  height: 44px;
  margin-top: 6px;
  border-radius: var(--radius-md);
  font-size: 14.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  background: var(--brand-gradient);
  border: none;
  box-shadow: 0 8px 20px rgba(99, 102, 241, 0.32);
}
.auth-submit:hover {
  filter: brightness(1.05);
}
.auth-alt {
  margin-top: 22px;
  text-align: center;
  font-size: 13px;
  color: var(--text-secondary);
}
.auth-copyright {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 26px;
  text-align: center;
  font-size: 11.5px;
  color: var(--text-tertiary);
}

/* ==================== 个人中心 ==================== */
.profile-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 18px;
}
@media (max-width: 1080px) {
  .profile-grid { grid-template-columns: 1fr; }
}

.profile-card {
  overflow: hidden;
}
.profile-card__hero {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 24px 24px 20px;
  background: linear-gradient(135deg, var(--brand-50), #faf5ff);
  border-bottom: 1px solid var(--border-light);
  flex-wrap: wrap;
}
.profile-avatar {
  background: var(--brand-gradient);
  color: #fff;
  font-size: 24px;
  font-weight: 600;
}
.profile-identity h3 {
  font-size: 17px;
  font-weight: 650;
  color: var(--text-primary);
}
.profile-identity p {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--text-secondary);
}
.profile-card__hero .el-tag {
  margin-left: auto;
}
.profile-meta {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: var(--border-light);
}
.meta-item {
  background: var(--bg-surface);
  padding: 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.meta-label {
  font-size: 12px;
  color: var(--text-tertiary);
}
.meta-value {
  font-size: 13.5px;
  color: var(--text-primary);
  word-break: break-all;
}
.profile-actions {
  display: flex;
  justify-content: flex-end;
  padding: 12px 20px;
}

.profile-tips {
  padding: 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.profile-tips h4 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}
.profile-tips ul {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.profile-tips li {
  position: relative;
  padding-left: 14px;
  font-size: 12.5px;
  color: var(--text-secondary);
  line-height: 1.6;
}
.profile-tips li::before {
  content: "";
  position: absolute;
  left: 0;
  top: 8px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--brand-500);
}
.profile-tips__role {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  flex-wrap: wrap;
}
@media (max-width: 920px) {
  .auth__aside { display: none; }
}
</style>
