import service from "@/http";

type Res = any;

export interface RoleItem {
  id: number;
  code: string;
  name: string;
  description?: string;
  builtIn: boolean;
  userCount: number;
  resourceCount: number;
}

export interface DocItem {
  id?: number;
  fileName?: string;
  docKey: string;
  version?: number;
  docStatus?: string;
  uploaderId?: number;
  permission?: string;
}

export interface AccessMe {
  userId: number;
  userName: string;
  name: string;
  admin: boolean;
  roles: { id: number; code: string; name: string }[];
  docKeys: string[] | null;
  docs: DocItem[];
}

export interface RoleResourceItem {
  resourceId: string;
  permission: "VIEW" | "MANAGE";
}

export interface AccessUser {
  id: number;
  userName: string;
  name: string;
  status: number;
  admin: boolean;
  roleIds: number[];
  roleNames: string[];
}

const ACCESS = "/access";

export const getMyAccessApi = async (): Promise<Res> => service.get(`${ACCESS}/me`);

// ===== 管理员接口 =====
export const listRolesApi = async (): Promise<Res> => service.get(`${ACCESS}/roles`);
export const saveRoleApi = async (data: { id?: number; code?: string; name: string; description?: string }): Promise<Res> =>
  service.post(`${ACCESS}/role`, data);
export const deleteRoleApi = async (id: number): Promise<Res> => service.delete(`${ACCESS}/role`, { params: { id } });
export const listRoleResourcesApi = async (roleId: number): Promise<Res> =>
  service.get(`${ACCESS}/role/resources`, { params: { roleId } });
export const saveRoleResourcesApi = async (payload: { roleId: number; items: RoleResourceItem[] }): Promise<Res> =>
  service.post(`${ACCESS}/role/resources`, payload);
export const listAccessDocsApi = async (): Promise<Res> => service.get(`${ACCESS}/docs`);
export const listAccessUsersApi = async (): Promise<Res> => service.get(`${ACCESS}/users`);
export const assignUserRolesApi = async (payload: { userId: number; roleIds: number[] }): Promise<Res> =>
  service.post(`${ACCESS}/user/roles`, payload);
export const listAuditLogsApi = async (params: {
  page: number;
  pageSize: number;
  action?: string;
  userId?: number | string;
}): Promise<Res> => service.get(`${ACCESS}/audit`, { params });
