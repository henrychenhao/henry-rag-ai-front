import { KnowApi } from "./common";
import { BASE_URL } from "@/http/config";
import axios from "axios";
import { DownloadFileDto,DeleteFileDto, QueryFileDto, LifecycleActionDto, FileMetaUpdateDto } from "./dto";
import type { ChunkStrategyKey } from "@/constants/chunking";
import service from "@/http";
import handleAuthError from "@/api/authUtils";

export interface ChunkOptionsPayload {
  /** 传 "AUTO" 表示由后端智能推荐最优策略与参数 */
  strategy: ChunkStrategyKey | "AUTO";
  chunkSize?: number;
  chunkOverlap?: number;
}

type Res = any;

const fileService = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "multipart/form-data",
  },
});


// 创建请求拦截器
fileService.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token"); 
    if (token !== null) {
      config.headers.Authorization = "Bearer " + token;
    }
    return config;
  },
  (error) => {
    console.log(error);
    return Promise.reject(error);
  }
);

// 创建响应拦截器
fileService.interceptors.response.use(
  (res: any) => { 
    
    return res;
  },
  (error) => { 
    // 检查是否是401错误
    if (error.response && error.response.status === 401) {
      handleAuthError();
    }
    
    console.log(error);
    return Promise.reject(error);
  }
);

// 上传知识库接口（携带分片策略参数）
export const uploadFileApi = async (filesList: File[], options?: ChunkOptionsPayload): Promise<Res> => {
  let formData = new FormData();
  filesList.map((e) => {
    formData.append("file", e);
  });
  if (options) {
    formData.append("strategy", options.strategy);
    if (options.chunkSize !== undefined) {
      formData.append("chunkSize", String(options.chunkSize));
    }
    if (options.chunkOverlap !== undefined) {
      formData.append("chunkOverlap", String(options.chunkOverlap));
    }
  }

  return fileService.post(KnowApi.UploadFile, formData);
};

// 分片效果实时预览接口（只解析切分，不向量化、不入库）
export const previewChunksApi = async (formData: FormData): Promise<Res> => {
  return fileService.post(KnowApi.ChunkPreview, formData);
};

// 查询所有知识库接口
export const queryFileApi = async (params: QueryFileDto): Promise<Res> => {
  console.log("请求参数：", params);

  return service.get(KnowApi.QueryFile, {
    params,
  });
};

// 把 id 列表序列化为逗号分隔字符串，兼容 Spring @RequestParam List<Long>
const joinIds = (ids: number[] | number) => (Array.isArray(ids) ? ids.join(",") : ids);

// 删除指定ID列表的知识库（软删：移入回收站）
export const deleteFileApi = async (params: DeleteFileDto): Promise<Res> => {
  return service.delete(KnowApi.DeleteFile, {
    params: { ids: joinIds(params.ids) },
  });
};

// 从回收站恢复资料
export const restoreFilesApi = async (ids: number[]): Promise<Res> => {
  return service.post(KnowApi.RestoreFile, null, { params: { ids: joinIds(ids) } });
};

// 彻底删除回收站中的资料
export const purgeFilesApi = async (ids: number[]): Promise<Res> => {
  return service.delete(KnowApi.PurgeFile, { params: { ids: joinIds(ids) } });
};

// 查询同一资料的全部版本（按版本号倒序）
export const listFileVersionsApi = async (id: number): Promise<Res> => {
  return service.get(KnowApi.FileVersions, { params: { id } });
};

// 对比两个版本的正文差异
export const diffVersionsApi = async (fromId: number, toId: number): Promise<Res> => {
  return service.get(KnowApi.FileDiff, { params: { fromId, toId } });
};

// 编辑资料属性：负责人、复核周期、生效/失效时间
export const updateFileMetaApi = async (payload: FileMetaUpdateDto): Promise<Res> => {
  return service.post(KnowApi.UpdateFileMeta, payload);
};

// 下载指定ID列表的知识库
export const downloadFileApi = async (params: DownloadFileDto): Promise<Res> => {
  return service.get(KnowApi.DownloadFile, {
    params,
  });
};

// 资料续期：设置新的有效期并恢复生效
export const renewFilesApi = async (payload: LifecycleActionDto): Promise<Res> => {
  return service.post(KnowApi.LifecycleRenew, payload);
};

// 资料下线：立即停止参与检索（可续期恢复）
export const offlineFilesApi = async (payload: LifecycleActionDto): Promise<Res> => {
  return service.post(KnowApi.LifecycleOffline, payload);
};

// 查询资料生命周期提醒（默认 PENDING）
export const listLifecycleNoticesApi = async (status = "PENDING"): Promise<Res> => {
  return service.get(KnowApi.LifecycleNotices, { params: { status } });
};

// 手动触发资料生命周期扫描
export const scanLifecycleApi = async (): Promise<Res> => {
  return service.post(KnowApi.LifecycleScan);
};
