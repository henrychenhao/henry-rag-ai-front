import { KnowApi } from "./common";
import { BASE_URL } from "@/http/config";
import axios from "axios";
import { DownloadFileDto,DeleteFileDto, QueryFileDto, LifecycleActionDto } from "./dto";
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

// 删除指定ID列表的知识库
export const deleteFileApi = async (params: DeleteFileDto): Promise<Res> => {
  return service.delete(KnowApi.DeleteFile, {
    params,
  });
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
