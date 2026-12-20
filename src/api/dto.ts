
/**
 * 请求对象
 */
export interface Message {
  role: string;
  content: string;
}

export interface ChatOptions {
  model: string;
  maxHistoryLength: number;
  chatType: string;
  temperature: number;
}

export interface ChatDTO {
  messages: Message[];
  chatOptions: ChatOptions;
  prompt: string;
}

export interface UploadFileDTO {
  files: File[];
}

export interface SelectDto {
  page: number;
  pageSize: number;
}
export interface AddDto {
  baseUrl: string;
  apiKey: string;
  describe: string;
}

export interface QueryFileDto {
  page: number;
  pageSize: number;
  fileName: string | undefined;
  /** 状态筛选：ACTIVE / EXPIRED / SUPERSEDED / ARCHIVED，空为全部 */
  docStatus?: string;
}

export interface LifecycleActionDto {
  ids: number[];
  effectiveTo?: string;
  reviewCycleDays?: number;
  owner?: string;
}

export interface DeleteFileDto {
  ids: number[];
}

export interface FileMetaUpdateDto {
  id: number;
  /** 负责人，传空串清空 */
  owner?: string;
  /** 复核周期（天），0 表示清空 */
  reviewCycleDays?: number;
  /** 生效时间，传空串清空；格式 YYYY-MM-DD HH:mm:ss */
  effectiveFrom?: string;
  /** 失效时间，传空串清空（长期有效）；格式 YYYY-MM-DD HH:mm:ss */
  effectiveTo?: string;
}

export interface DownloadFileDto {
  ids: number[];
}

export interface DrawOptions {
  model: string;
  width: number;
  height: number;
  format: string;
}

export interface DrawImageDto {
  prompt: string;
  options: DrawOptions;
}