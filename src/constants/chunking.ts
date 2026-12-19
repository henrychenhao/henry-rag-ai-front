/**
 * 知识库文档分片策略定义（与后端 ChunkingStrategy 对应）
 * 参数默认值参考主流知识库实践：中文文档 500~800 字 / 片，10%~15% 重叠。
 */
export type ChunkStrategyKey =
  | "RECURSIVE"
  | "PARAGRAPH"
  | "HEADING"
  | "SENTENCE"
  | "FIXED_SIZE"
  | "DEFAULT_TOKEN";

export interface ChunkStrategyDef {
  key: ChunkStrategyKey;
  label: string;
  tag?: string;
  description: string;
  icon: string;
  /** 推荐分片长度 */
  chunkSize: number;
  minSize: number;
  maxSize: number;
  step: number;
  /** 推荐重叠长度 */
  overlap: number;
  supportOverlap: boolean;
  unit: "字符" | "Token";
}

export const STRATEGY_DEFS: ChunkStrategyDef[] = [
  {
    key: "RECURSIVE",
    label: "智能递归",
    description: "按段落 → 换行 → 句子 → 标点逐级回退切分，相邻片段带重叠上下文，适合大多数中文文档。",
    icon: "MagicStick",
    chunkSize: 600,
    minSize: 100,
    maxSize: 2000,
    step: 50,
    overlap: 80,
    supportOverlap: true,
    unit: "字符",
  },
  {
    key: "PARAGRAPH",
    label: "段落语义",
    description: "按自然段落合并，保持段落完整不被拆散；适合制度、文章、报告类文档。",
    icon: "Document",
    chunkSize: 600,
    minSize: 100,
    maxSize: 2000,
    step: 50,
    overlap: 80,
    supportOverlap: true,
    unit: "字符",
  },
  {
    key: "HEADING",
    label: "标题结构",
    description: "按 Markdown 标题或「第X章 / 第X节」分段，超长章节再递归切分；适合手册、规范、教材。",
    icon: "Notebook",
    chunkSize: 800,
    minSize: 100,
    maxSize: 2000,
    step: 50,
    overlap: 0,
    supportOverlap: false,
    unit: "字符",
  },
  {
    key: "SENTENCE",
    label: "句级合并",
    description: "严格在句号、问号、感叹号、分号等边界切分并合并；适合 FAQ、条款、对话记录。",
    icon: "ChatLineSquare",
    chunkSize: 500,
    minSize: 100,
    maxSize: 2000,
    step: 50,
    overlap: 60,
    supportOverlap: true,
    unit: "字符",
  },
  {
    key: "FIXED_SIZE",
    label: "固定长度",
    description: "按固定字符数硬切并保留重叠内容；适合日志、代码片段、无结构长文本。",
    icon: "Scissor",
    chunkSize: 500,
    minSize: 100,
    maxSize: 2000,
    step: 50,
    overlap: 50,
    supportOverlap: true,
    unit: "字符",
  },
  {
    key: "DEFAULT_TOKEN",
    label: "默认 Token",
    tag: "原策略",
    description: "沿用 Spring AI 原生 TokenTextSplitter，按 Token 上限切分，与升级前行为一致。",
    icon: "Cpu",
    chunkSize: 800,
    minSize: 100,
    maxSize: 2000,
    step: 50,
    overlap: 0,
    supportOverlap: false,
    unit: "Token",
  },
];

export const DEFAULT_STRATEGY_KEY: ChunkStrategyKey = "RECURSIVE";

/** 提交给后端的智能推荐标记：由后端按文档内容评估最优策略 */
export const AUTO_STRATEGY = "AUTO";

export const getStrategyDef = (key?: string | null): ChunkStrategyDef | undefined =>
  STRATEGY_DEFS.find((item) => item.key === key);

export const strategyLabel = (key?: string | null): string =>
  getStrategyDef(key)?.label || "默认 Token";
