import service from "@/http";
import { KnowApi } from "./common";

/** 评估用例 */
export interface EvalCaseVO {
  id: number;
  question: string;
  category?: string;
  expectedFiles: string[];
  expectedKeywords: string[];
  /** 多轮用例的前置对话问题（按顺序执行） */
  history?: string[];
  unanswerable: boolean;
  enabled: boolean;
  remark?: string;
  createTime?: string;
  updateTime?: string;
}

/** 新增 / 编辑评估用例请求 */
export interface EvalCasePayload {
  id?: number;
  question: string;
  category?: string;
  expectedFiles: string[];
  expectedKeywords: string[];
  /** 多轮用例的前置对话问题（按顺序在同一会话中执行） */
  history?: string[];
  unanswerable: boolean;
  enabled: boolean;
  remark?: string;
}

/** 评估运行中的单题结果 */
export interface EvalCaseResultVO {
  caseId: number;
  question: string;
  category?: string;
  unanswerable: boolean;
  expectedFiles?: string[];
  expectedKeywords?: string[];
  mode?: string;
  /** 多轮指代改写后的独立问句（未改写时为 null） */
  rewrittenQuestion?: string | null;
  sources?: string[];
  referenceCount?: number;
  recall?: number | null;
  precision?: number | null;
  keywordHitRate?: number | null;
  refusalCorrect?: boolean;
  refused?: boolean;
  groundingStatus?: string;
  groundingIssues?: number;
  /** 无依据内容问题数（数字不一致 + 语义无支撑，不含缺引用） */
  unsupportedCount?: number | null;
  /** 回答是否带有效 [n] 引用 */
  citationCovered?: boolean | null;
  latencyMs?: number;
  answerPreview?: string;
  error?: string;
}

/** 评估运行记录 */
export interface EvalRunVO {
  id: number;
  status: 'RUNNING' | 'DONE' | 'FAILED' | string;
  total?: number;
  progressCurrent?: number;
  progressTotal?: number;
  sourceRecall?: number | null;
  contextPrecision?: number | null;
  faithfulness?: number | null;
  citationCoverage?: number | null;
  refusalAccuracy?: number | null;
  keywordHitRate?: number | null;
  avgLatencyMs?: number | null;
  errorMessage?: string;
  triggerSource?: string;
  createTime?: string;
  finishTime?: string;
  results?: EvalCaseResultVO[];
}

/** 线上问答质量指标 */
export interface OnlineMetricsVO {
  days: number;
  total: number;
  answeredCount: number;
  refusedCount: number;
  uncitedCount: number;
  uncitedRate: number;
  refusalRate: number;
  groundingPassCount: number;
  groundingWarnCount: number;
  groundingWarnRate: number;
  feedbackCount: number;
  upCount: number;
  downCount: number;
  upRate: number;
  avgLatencyMs: number;
  modeCounts?: Record<string, number>;
}

export const listEvalCasesApi = async (): Promise<any> => service.get(KnowApi.EvalCases);

export const saveEvalCaseApi = async (payload: EvalCasePayload): Promise<any> =>
  service.post(KnowApi.EvalCase, payload);

export const deleteEvalCaseApi = async (id: number): Promise<any> =>
  service.delete(KnowApi.EvalCase, { params: { id } });

export const startEvalRunApi = async (): Promise<any> => service.post(KnowApi.EvalRun);

export const listEvalRunsApi = async (limit = 10): Promise<any> =>
  service.get(KnowApi.EvalRuns, { params: { limit } });

export const getEvalRunApi = async (id: number): Promise<any> =>
  service.get(KnowApi.EvalRun, { params: { id } });

export const getOnlineMetricsApi = async (days = 7): Promise<any> =>
  service.get(KnowApi.EvalOnline, { params: { days } });
