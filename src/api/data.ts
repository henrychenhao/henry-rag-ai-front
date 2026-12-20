export interface StoreFile {
  id: number;
  url: string;
  fileName: string;
  vectorId: string[];
  /** 分片策略枚举名，历史文件可能为空 */
  chunkStrategy?: string;
  /** 分片数量，历史文件可能为空 */
  chunkCount?: number;
  /** 逻辑文档标识（同名资料共享） */
  docKey?: string;
  /** 版本号 */
  version?: number;
  /** 状态：ACTIVE 生效 / SUPERSEDED 已被新版本替代 / EXPIRED 已过期 / ARCHIVED 已归档 */
  docStatus?: string;
  /** 上一版本文件 ID */
  prevVersionId?: number;
  /** 原始文件内容 SHA-256 指纹 */
  contentHash?: string;
  /** 生效时间 */
  effectiveFrom?: Date | string;
  /** 失效时间，为空表示长期有效 */
  effectiveTo?: Date | string;
  /** 复核周期（天） */
  reviewCycleDays?: number;
  /** 资料负责人 */
  owner?: string;
  createTime: Date;
  updateTime: Date;
}

export interface LifecycleNotice {
  id: number;
  fileId: number;
  fileName: string;
  docKey?: string;
  version?: number;
  /** EXPIRING 临期 / EXPIRED 已过期 */
  noticeType: string;
  dueDate?: Date | string;
  owner?: string;
  message: string;
  /** PENDING / DONE / CLOSED */
  status: string;
  handleAction?: string;
  createTime?: Date | string;
  updateTime?: Date | string;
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

export interface VersionDiffLine {
  /** add 新增 / del 删除 / equal 未变 / gap 省略的相同内容 */
  type: "add" | "del" | "equal" | "gap" | string;
  oldLine?: number | null;
  newLine?: number | null;
  text: string;
}

export interface VersionDiffResult {
  fromId: number;
  toId: number;
  fromFileName?: string;
  toFileName?: string;
  fromVersion?: number;
  toVersion?: number;
  fromChunkCount?: number;
  toChunkCount?: number;
  added: number;
  removed: number;
  unchanged: number;
  identical: boolean;
  truncated: boolean;
  lines: VersionDiffLine[];
  message?: string | null;
}
