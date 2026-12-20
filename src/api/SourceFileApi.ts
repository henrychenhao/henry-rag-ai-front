import service from "@/http";

/** 原文件定位结果（对应后端 SourceLocateVO） */
export interface SourceLocateResult {
  fileId?: number | string;
  fileName?: string;
  ext?: string;
  /** pdf / image / text / other */
  fileType?: "pdf" | "image" | "text" | "other" | string;
  previewable?: boolean;
  located?: boolean;
  /** PDF 命中的页码（从 1 开始） */
  page?: number | null;
  totalPages?: number | null;
  /** 文本类：高亮区间 [start, end)，相对于返回的 text */
  start?: number | null;
  end?: number | null;
  totalChars?: number;
  text?: string | null;
  truncated?: boolean;
  message?: string | null;
}

/** 在原文件中定位分片位置：PDF 返回页码，文本类返回原文与高亮区间 */
export const locateSourceApi = (payload: {
  fileId: string | number;
  chunkIndex?: number;
  needle?: string;
}): Promise<any> => {
  return service.post("/knowledge/source/locate", payload) as any;
};

/** 拉取原文件内容：preview 用于内嵌查看，download 用于下载保存 */
export const fetchSourceBlobApi = (
  id: string | number,
  mode: "preview" | "download"
): Promise<Blob> => {
  return service.get(`/knowledge/source/${mode}`, {
    params: { id },
    responseType: "blob",
  }) as unknown as Promise<Blob>;
};
