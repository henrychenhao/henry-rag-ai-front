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

export interface ChunkStrategyScore {
  strategy: string;
  strategyLabel: string;
  score: number;
  recommended: boolean;
  chunkCount: number;
  avgChars: number;
  brokenCount: number;
  brokenRate: number;
  orphanCount: number;
  fragmentCount: number;
  note: string;
}

export interface ChunkRecommendation {
  strategy: string;
  strategyLabel: string;
  strategyDescription: string;
  chunkSize: number;
  chunkOverlap: number;
  sizeUnit: string;
  score: number;
  reason: string;
  highlights: string[];
  candidates: ChunkStrategyScore[];
  elapsedMs: number;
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
  /** 是否由智能推荐自动选择策略（strategy=AUTO 时） */
  auto?: boolean;
  /** 智能推荐结果，仅 AUTO 请求返回 */
  recommendation?: ChunkRecommendation | null;
  chunks: ChunkItem[];
}
