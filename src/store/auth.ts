import { ref } from 'vue'

/**
 * token 的响应式镜像。
 *
 * localStorage 本身非响应式：视图层若在渲染期依赖 token（如 BasicLayout 的
 * 全屏登录页 / 工作台外壳切换），必须经本模块读写——否则「在同一路由上写入/清除
 * token」时（登录成功 push 同路由、在个人中心页退出），route 未变化导致 computed
 * 不重算，布局卡死。请求头、路由守卫等导航期读取仍直读 localStorage，无需改动。
 */
const hasToken = ref(!!localStorage.getItem('token'))

/** 登录成功：写入 token 及用户标识，并驱动依赖视图更新 */
export function setAuth(token: string, userRole: string, userId: string) {
  localStorage.setItem('token', token)
  localStorage.setItem('userRole', userRole)
  localStorage.setItem('userId', userId)
  hasToken.value = true
}

/** 退出登录：清除本地凭证，并驱动依赖视图更新 */
export function clearAuth() {
  localStorage.removeItem('token')
  localStorage.removeItem('userRole')
  localStorage.removeItem('userName')
  localStorage.removeItem('userId')
  hasToken.value = false
}

export function useHasToken() {
  return hasToken
}
