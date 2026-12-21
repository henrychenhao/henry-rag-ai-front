<template>
  <div class="page">
    <PageHeader eyebrow="安全" icon="Lock" title="访问控制与安全" description="角色授权、资料级权限分配与访问审计。普通用户仅能检索和查看已授权资料。">
      <template #actions>
        <el-button @click="loadAll">
          <el-icon><Refresh /></el-icon>刷新
        </el-button>
      </template>
    </PageHeader>

    <el-tabs v-model="activeTab" class="access-tabs">
      <!-- ==================== 角色与资料授权 ==================== -->
      <el-tab-pane label="角色与资料授权" name="roles">
        <div class="access-grid">
          <section class="card role-pane">
            <div class="pane-head">
              <div>
                <p class="pane-title">角色列表</p>
                <p class="pane-sub">多角色权限取并集；ADMIN 为内置超级管理员</p>
              </div>
              <el-button type="primary" size="small" @click="openRoleDialog()">
                <el-icon><Plus /></el-icon>新建角色
              </el-button>
            </div>
            <el-table :data="roles" highlight-current-row v-loading="loadingRoles" @current-change="selectRole" row-key="id">
              <el-table-column label="角色" min-width="150">
                <template #default="{ row }">
                  <div class="role-cell">
                    <span class="role-name">{{ row.name }}</span>
                    <span class="role-code">{{ row.code }}</span>
                    <el-tag v-if="row.builtIn" size="small" type="warning" effect="light">内置</el-tag>
                  </div>
                  <div class="role-desc">{{ row.description || "—" }}</div>
                </template>
              </el-table-column>
              <el-table-column label="用户" width="64" align="center">
                <template #default="{ row }">{{ row.userCount }}</template>
              </el-table-column>
              <el-table-column label="资料" width="64" align="center">
                <template #default="{ row }">{{ row.resourceCount }}</template>
              </el-table-column>
              <el-table-column label="操作" width="130" align="right">
                <template #default="{ row }">
                  <el-button link type="primary" @click="openRoleDialog(row)">编辑</el-button>
                  <el-button link type="danger" :disabled="row.builtIn" @click="removeRole(row)">删除</el-button>
                </template>
              </el-table-column>
            </el-table>
          </section>

          <section class="card grant-pane">
            <div class="pane-head">
              <div>
                <p class="pane-title">资料授权</p>
                <p class="pane-sub">
                  <template v-if="currentRole">
                    当前角色：<strong>{{ currentRole.name }}</strong>
                    <template v-if="currentRole.code === 'ADMIN'">（超级管理员默认拥有全部资料权限）</template>
                  </template>
                  <template v-else>请先在左侧选择角色</template>
                </p>
              </div>
              <el-button
                v-if="currentRole && currentRole.code !== 'ADMIN'"
                type="primary"
                size="small"
                :loading="savingGrants"
                @click="saveGrants"
              >
                <el-icon><Check /></el-icon>保存授权
              </el-button>
            </div>

            <div v-if="!currentRole" class="empty-tip">选择左侧角色后，在此勾选其可访问的资料并设置动作权限。</div>
            <div v-else-if="currentRole.code === 'ADMIN'" class="empty-tip">
              内置超级管理员无需分配资料，自动拥有全部资料的查看、检索、上传换版、删除与系统管理权限。
            </div>
            <el-table v-else :data="grantRows" v-loading="loadingGrants" max-height="520" row-key="docKey">
              <el-table-column label="资料" min-width="260">
                <template #default="{ row }">
                  <div class="file-cell">
                    <span class="file-badge">{{ (row.fileName || row.docKey).split('.').pop()?.toUpperCase()?.slice(0, 4) }}</span>
                    <div>
                      <div class="file-name">{{ row.fileName || row.docKey }}</div>
                      <div class="file-key">{{ row.docKey }}</div>
                    </div>
                  </div>
                </template>
              </el-table-column>
              <el-table-column label="资料状态" width="110" align="center">
                <template #default="{ row }">
                  <el-tag size="small" :type="statusTone(row.docStatus)" effect="light">{{ statusLabel(row.docStatus) }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column label="权限动作" width="230" align="center">
                <template #default="{ row }">
                  <el-radio-group v-model="row.permission" size="small" @change="markDirty">
                    <el-radio-button label="">无权限</el-radio-button>
                    <el-radio-button label="VIEW">可检索/查看</el-radio-button>
                    <el-radio-button label="MANAGE">可管理</el-radio-button>
                  </el-radio-group>
                </template>
              </el-table-column>
            </el-table>
          </section>
        </div>
      </el-tab-pane>

      <!-- ==================== 用户角色 ==================== -->
      <el-tab-pane label="用户角色" name="users">
        <section class="card">
          <div class="pane-head">
            <div>
              <p class="pane-title">用户角色分配</p>
              <p class="pane-sub">普通用户默认没有任何资料权限，需通过角色授权或自行上传资料获得</p>
            </div>
            <el-button size="small" @click="loadUsers">
              <el-icon><Refresh /></el-icon>刷新
            </el-button>
          </div>
          <el-table :data="users" v-loading="loadingUsers" row-key="id">
            <el-table-column label="用户" min-width="180">
              <template #default="{ row }">
                <div class="user-cell">
                  <span class="user-avatar">{{ (row.name || row.userName)?.charAt(0)?.toUpperCase() }}</span>
                  <div>
                    <div class="file-name">{{ row.name || row.userName }}</div>
                    <div class="file-key">@{{ row.userName }}</div>
                  </div>
                  <el-tag v-if="row.admin" size="small" type="warning" effect="light">超级管理员</el-tag>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="账号状态" width="100" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="row.status === 1 ? 'success' : 'danger'" effect="light">
                  {{ row.status === 1 ? "正常" : "禁用" }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="角色" min-width="300">
              <template #default="{ row }">
                <el-select
                  v-if="!row.admin"
                  v-model="row.roleIds"
                  multiple
                  collapse-tags
                  collapse-tags-tooltip
                  placeholder="未分配角色（无资料权限）"
                  size="small"
                  style="width: 100%"
                >
                  <el-option v-for="r in roles" :key="r.id" :label="r.name" :value="r.id" />
                </el-select>
                <span v-else class="text-muted">内置管理员，不可调整</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="110" align="right">
              <template #default="{ row }">
                <el-button
                  v-if="!row.admin"
                  link
                  type="primary"
                  :loading="savingUser === row.id"
                  @click="saveUserRoles(row)"
                >
                  保存
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </el-tab-pane>

      <!-- ==================== 审计日志 ==================== -->
      <el-tab-pane label="访问审计" name="audit">
        <section class="card">
          <div class="pane-head">
            <div>
              <p class="pane-title">访问审计日志</p>
              <p class="pane-sub">记录登录、问答范围、资料上传/下载/删除与越权拒绝事件</p>
            </div>
            <div class="audit-filters">
              <el-select v-model="auditQuery.action" placeholder="全部动作" clearable size="small" style="width: 160px" @change="loadAudit(1)">
                <el-option v-for="a in actionOptions" :key="a" :label="a" :value="a" />
              </el-select>
              <el-input
                v-model="auditQuery.userId"
                placeholder="用户 ID"
                clearable
                size="small"
                style="width: 130px"
                @keyup.enter="loadAudit(1)"
                @clear="loadAudit(1)"
              />
              <el-button size="small" type="primary" plain @click="loadAudit(1)">查询</el-button>
            </div>
          </div>
          <el-table :data="auditRows" v-loading="loadingAudit" row-key="id">
            <el-table-column label="时间" width="170">
              <template #default="{ row }">{{ formatTime(row.createTime) }}</template>
            </el-table-column>
            <el-table-column label="用户 ID" width="120" prop="userId" />
            <el-table-column label="动作" width="150">
              <template #default="{ row }">
                <el-tag size="small" effect="light" :type="row.result === 'DENY' ? 'danger' : 'info'">{{ row.action }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="结果" width="80" align="center">
              <template #default="{ row }">
                <el-tag size="small" :type="row.result === 'DENY' ? 'danger' : 'success'" effect="light">
                  {{ row.result === "DENY" ? "拒绝" : "允许" }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="资源" min-width="180">
              <template #default="{ row }">
                <span class="text-muted">{{ row.resourceType || "—" }}</span>
                <span class="audit-res">{{ row.resourceId || "" }}</span>
              </template>
            </el-table-column>
            <el-table-column label="详情" min-width="320" show-overflow-tooltip prop="detail" />
          </el-table>
          <div class="pagination">
            <el-pagination
              v-model:current-page="auditQuery.page"
              v-model:page-size="auditQuery.pageSize"
              :total="auditTotal"
              background
              layout="total, prev, pager, next"
              @current-change="loadAudit()"
            />
          </div>
        </section>
      </el-tab-pane>
    </el-tabs>

    <!-- 角色编辑弹窗 -->
    <el-dialog v-model="roleDialog.visible" :title="roleDialog.id ? '编辑角色' : '新建角色'" width="460px">
      <el-form :model="roleDialog" label-width="82px">
        <el-form-item label="角色编码">
          <el-input v-model="roleDialog.code" :disabled="!!roleDialog.id" placeholder="如 VIEWER（字母开头，大写）" maxlength="32" />
        </el-form-item>
        <el-form-item label="角色名称">
          <el-input v-model="roleDialog.name" placeholder="如 只读查看者" maxlength="64" />
        </el-form-item>
        <el-form-item label="角色说明">
          <el-input v-model="roleDialog.description" type="textarea" :rows="3" placeholder="角色用途说明（可选）" maxlength="200" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="roleDialog.visible = false">取消</el-button>
        <el-button type="primary" :loading="savingRole" @click="submitRole">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
  assignUserRolesApi,
  deleteRoleApi,
  listAccessDocsApi,
  listAccessUsersApi,
  listAuditLogsApi,
  listRoleResourcesApi,
  listRolesApi,
  saveRoleApi,
  saveRoleResourcesApi,
  type AccessUser,
  type DocItem,
  type RoleItem,
} from "@/api/AccessApi";

const activeTab = ref("roles");

// ===== 角色与资料授权 =====
const roles = ref<RoleItem[]>([]);
const loadingRoles = ref(false);
const currentRole = ref<RoleItem | null>(null);
const grantRows = ref<(DocItem & { permission: string })[]>([]);
const loadingGrants = ref(false);
const savingGrants = ref(false);
const grantsDirty = ref(false);

const roleDialog = reactive({ visible: false, id: undefined as number | undefined, code: "", name: "", description: "" });
const savingRole = ref(false);

const loadRoles = async () => {
  loadingRoles.value = true;
  try {
    const res = await listRolesApi();
    if (res.data?.code === 0) {
      roles.value = res.data.data || [];
      if (currentRole.value) {
        const fresh = roles.value.find((r) => r.id === currentRole.value?.id);
        if (fresh) {
          currentRole.value = fresh;
          await loadGrants(fresh);
        }
      }
    } else {
      ElMessage.error(res.data?.message || "加载角色失败");
    }
  } finally {
    loadingRoles.value = false;
  }
};

const selectRole = async (role: RoleItem | null) => {
  if (!role) return;
  if (grantsDirty.value) {
    try {
      await ElMessageBox.confirm("当前角色的资料授权尚未保存，切换后将丢失修改，确定切换？", "提示", { type: "warning" });
    } catch {
      await loadGrants(currentRole.value as RoleItem);
      return;
    }
  }
  currentRole.value = role;
  grantsDirty.value = false;
  await loadGrants(role);
};

const loadGrants = async (role: RoleItem) => {
  if (!role) return;
  loadingGrants.value = true;
  try {
    const [docsRes, grantsRes] = await Promise.all([listAccessDocsApi(), listRoleResourcesApi(role.id)]);
    const docs: DocItem[] = docsRes.data?.code === 0 ? docsRes.data.data || [] : [];
    const grants: { resourceId: string; permission: string }[] = grantsRes.data?.code === 0 ? grantsRes.data.data || [] : [];
    // 同一 doc_key 可能同时存在 VIEW 与 MANAGE，取更高权限显示
    const permissionByKey = new Map<string, string>();
    for (const g of grants) {
      const prev = permissionByKey.get(g.resourceId);
      if (g.permission === "MANAGE" || !prev) {
        permissionByKey.set(g.resourceId, g.permission);
      }
    }
    grantRows.value = docs
      .filter((d) => !d.docStatus || d.docStatus !== "DELETED")
      .map((d) => ({ ...d, permission: permissionByKey.get(d.docKey) || "" }));
    grantsDirty.value = false;
  } finally {
    loadingGrants.value = false;
  }
};

const markDirty = () => {
  grantsDirty.value = true;
};

const saveGrants = async () => {
  if (!currentRole.value) return;
  savingGrants.value = true;
  try {
    const items = grantRows.value
      .filter((r) => r.permission === "VIEW" || r.permission === "MANAGE")
      .map((r) => ({ resourceId: r.docKey, permission: r.permission as "VIEW" | "MANAGE" }));
    const res = await saveRoleResourcesApi({ roleId: currentRole.value.id, items });
    if (res.data?.code === 0) {
      ElMessage.success(`授权已保存（${res.data.data?.count ?? items.length} 条）`);
      grantsDirty.value = false;
      await loadRoles();
    } else {
      ElMessage.error(res.data?.message || "保存失败");
    }
  } finally {
    savingGrants.value = false;
  }
};

const openRoleDialog = (role?: RoleItem) => {
  roleDialog.visible = true;
  roleDialog.id = role?.id;
  roleDialog.code = role?.code || "";
  roleDialog.name = role?.name || "";
  roleDialog.description = role?.description || "";
};

const submitRole = async () => {
  if (!roleDialog.name?.trim()) {
    ElMessage.warning("请输入角色名称");
    return;
  }
  if (!roleDialog.id && !roleDialog.code?.trim()) {
    ElMessage.warning("请输入角色编码");
    return;
  }
  savingRole.value = true;
  try {
    const res = await saveRoleApi({
      id: roleDialog.id,
      code: roleDialog.id ? undefined : roleDialog.code.trim(),
      name: roleDialog.name.trim(),
      description: roleDialog.description,
    });
    if (res.data?.code === 0) {
      ElMessage.success("角色已保存");
      roleDialog.visible = false;
      await loadRoles();
    } else {
      ElMessage.error(res.data?.message || "保存失败");
    }
  } finally {
    savingRole.value = false;
  }
};

const removeRole = async (role: RoleItem) => {
  try {
    await ElMessageBox.confirm(`确定删除角色「${role.name}」？其资料授权与用户绑定将一并移除。`, "删除角色", {
      type: "warning",
      confirmButtonText: "删除",
      cancelButtonText: "取消",
    });
    const res = await deleteRoleApi(role.id);
    if (res.data?.code === 0) {
      ElMessage.success("角色已删除");
      if (currentRole.value?.id === role.id) {
        currentRole.value = null;
        grantRows.value = [];
      }
      await loadRoles();
    } else {
      ElMessage.error(res.data?.message || "删除失败");
    }
  } catch {
    /* 用户取消 */
  }
};

// ===== 用户角色 =====
const users = ref<AccessUser[]>([]);
const loadingUsers = ref(false);
const savingUser = ref<number | null>(null);

const loadUsers = async () => {
  loadingUsers.value = true;
  try {
    const res = await listAccessUsersApi();
    if (res.data?.code === 0) {
      users.value = (res.data.data || []).map((u: AccessUser) => ({ ...u, roleIds: [...(u.roleIds || [])] }));
    } else {
      ElMessage.error(res.data?.message || "加载用户失败");
    }
  } finally {
    loadingUsers.value = false;
  }
};

const saveUserRoles = async (row: AccessUser) => {
  savingUser.value = row.id;
  try {
    const res = await assignUserRolesApi({ userId: row.id, roleIds: row.roleIds || [] });
    if (res.data?.code === 0) {
      ElMessage.success(`已更新「${row.name || row.userName}」的角色`);
      await Promise.all([loadUsers(), loadRoles()]);
    } else {
      ElMessage.error(res.data?.message || "保存失败");
    }
  } finally {
    savingUser.value = null;
  }
};

// ===== 审计日志 =====
const auditQuery = reactive({ page: 1, pageSize: 20, action: "", userId: "" });
const auditRows = ref<any[]>([]);
const auditTotal = ref(0);
const loadingAudit = ref(false);
const actionOptions = [
  "LOGIN",
  "RAG_QUERY",
  "FILE_UPLOAD",
  "FILE_VERSION",
  "FILE_DOWNLOAD",
  "FILE_PREVIEW",
  "FILE_LOCATE",
  "FILE_DELETE",
  "FILE_PURGE",
  "FILE_MANAGE",
  "FILE_VIEW",
  "ROLE_CREATE",
  "ROLE_UPDATE",
  "ROLE_DELETE",
  "ROLE_GRANT",
  "USER_ROLE_ASSIGN",
];

const loadAudit = async (page?: number) => {
  if (page) auditQuery.page = page;
  loadingAudit.value = true;
  try {
    const res = await listAuditLogsApi({
      page: auditQuery.page,
      pageSize: auditQuery.pageSize,
      action: auditQuery.action || undefined,
      userId: auditQuery.userId || undefined,
    });
    if (res.data?.code === 0) {
      auditRows.value = res.data.data?.records || [];
      auditTotal.value = res.data.data?.total || 0;
    } else {
      ElMessage.error(res.data?.message || "加载审计日志失败");
    }
  } finally {
    loadingAudit.value = false;
  }
};

const formatTime = (value: string) => (value ? value.replace("T", " ").slice(0, 19) : "—");
const statusTone = (status?: string) => {
  if (!status || status === "ACTIVE") return "success";
  if (status === "DELETED") return "danger";
  return "info";
};
const statusLabel = (status?: string) => {
  switch (status) {
    case "SUPERSEDED":
      return "已替代";
    case "EXPIRED":
      return "已过期";
    case "ARCHIVED":
      return "已归档";
    case "DELETED":
      return "已删除";
    default:
      return "生效中";
  }
};

const loadAll = async () => {
  await loadRoles();
  await Promise.all([loadUsers(), loadAudit(1)]);
};

onMounted(loadAll);
</script>

<style scoped>
.access-tabs :deep(.el-tabs__header) {
  margin-bottom: 14px;
}
.access-grid {
  display: grid;
  grid-template-columns: minmax(360px, 0.9fr) minmax(0, 1.5fr);
  gap: 16px;
  align-items: start;
}
@media (max-width: 1100px) {
  .access-grid {
    grid-template-columns: 1fr;
  }
}
.card {
  padding: 16px 18px;
}
.pane-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.pane-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin: 0;
}
.pane-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-tertiary);
}
.role-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.role-name {
  font-weight: 600;
  color: var(--text-primary);
}
.role-code {
  font-size: 11px;
  color: var(--text-tertiary);
  background: var(--fill-100, #f3f4f6);
  padding: 1px 6px;
  border-radius: 4px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.role-desc {
  margin-top: 3px;
  font-size: 12px;
  color: var(--text-tertiary);
}
.file-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}
.file-badge {
  flex-shrink: 0;
  min-width: 38px;
  height: 26px;
  padding: 0 6px;
  border-radius: 6px;
  background: var(--brand-50, #eef2ff);
  color: var(--brand-600, #4f46e5);
  font-size: 10px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.file-name {
  font-size: 13px;
  color: var(--text-primary);
  line-height: 1.35;
}
.file-key {
  font-size: 11px;
  color: var(--text-tertiary);
  line-height: 1.35;
  word-break: break-all;
}
.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}
.user-avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--brand-50, #eef2ff);
  color: var(--brand-600, #4f46e5);
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  flex-shrink: 0;
}
.empty-tip {
  padding: 44px 16px;
  text-align: center;
  color: var(--text-tertiary);
  font-size: 13px;
  border: 1px dashed var(--border-base, #e5e7eb);
  border-radius: 10px;
}
.audit-filters {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.audit-res {
  margin-left: 6px;
  font-size: 12px;
  color: var(--text-secondary, #4b5563);
  word-break: break-all;
}
.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
.text-muted {
  color: var(--text-tertiary);
  font-size: 12px;
}
</style>
