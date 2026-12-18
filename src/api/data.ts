export interface StoreFile {
  id: number;
  url: string;
  fileName: string;
  vectorId: string[];
  /** 分片策略枚举名，历史文件可能为空 */
  chunkStrategy?: string;
  /** 分片数量，历史文件可能为空 */
  chunkCount?: number;
  createTime: Date;
  updateTime: Date;
}

export interface ChunkItem {
  index: number;
  content: string;
  charCount: number;
}

export interface ChunkPreview {
  strategy: string;
  strategyLabel: string;
  strategyDescription: string;
  chunkSize: number;
  chunkOverlap: number;
  sizeUnit: string;
  totalChars: number;
  chunkCount: number;
  returnedCount: number;
  truncated: boolean;
  avgChars: number;
  minChars: number;
  maxChars: number;
  elapsedMs: number;
  chunks: ChunkItem[];
}
