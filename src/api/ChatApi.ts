import service from "@/http";
import { getStreamChat } from "./StreamApi";

export const ChatApi = {
  Chat: "/chat/stream",
  RagChat: "/ai/rag",
};

/** Tool Calling 兜底路由中单次工具调用轨迹（对应后端 ToolCallTrace） */
export interface ToolCallTrace {
  name: string;
  label?: string;
  args?: string;
  success?: boolean;
  sql?: string;
  rowCount?: number;
  tables?: string[];
  retrievedCount?: number;
  sources?: string[];
  error?: string;
}

/** 分片级来源引用（对应后端 SourceReference） */
export interface SourceReference {
  /** 引用编号，对应正文中的 [n] */
  index: number;
  /** chunk：向量检索分片；structured：结构化查询表 */
  type: 'chunk' | 'structured' | string;
  fileName?: string;
  fileId?: string;
  chunkIndex?: number;
  /** 原文片段预览 */
  snippet?: string;
  /** 完整原文（截断） */
  content?: string;
  score?: number;
  table?: string;
  rowCount?: number;
}

/** 后端随 SSE meta 事件下发的路由与执行信息（对应 RagMeta） */
export interface RagRouteMeta {
  mode: string;
  modeLabel: string;
  reason?: string;
  scopeSource?: 'selected' | 'auto' | 'all' | string;
  scopeFiles?: string[];
  sources?: string[];
  /** 分片级来源引用，供 [n] 行内引用与点击溯源 */
  references?: SourceReference[];
  retrievedCount?: number;
  sql?: string;
  rowCount?: number;
  tables?: string[];
  chunkCount?: number;
  batchCount?: number;
  truncated?: boolean;
  tools?: ToolCallTrace[];
  fallbackNote?: string;
}

// 聊天消息接口
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  isTyping?: boolean;
  meta?: RagRouteMeta;
}

// 发送消息接口 (传统fetch方式)
export const sendChatMessageApi = async (message: string): Promise<Response> => {
  return fetch(`${service.defaults.baseURL}${ChatApi.Chat}?message=${encodeURIComponent(message)}`, {
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    }
  }).then(response => {
    if (response.status === 401) {
      // 处理401未授权错误
      import('@/api/authUtils').then(module => {
        module.default();
      });
    }
    return response;
  });
};

// 发送RAG消息接口
export const sendRagChatMessageApi = async (message: string, sources: string[] = []): Promise<Response> => {
  const formData = new FormData();
  formData.append('message', message);
  
  if (sources && sources.length > 0) {
    sources.forEach(source => {
      formData.append('sources', source);
    });
  }
  
  return fetch(`${service.defaults.baseURL}${ChatApi.RagChat}`, {
    method: 'POST',
    body: formData,
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('token') || ''}`
    }
  }).then(response => {
    if (response.status === 401) {
      // 处理401未授权错误
      import('@/api/authUtils').then(module => {
        module.default();
      });
    }
    return response;
  });
};

// 发送消息接口 (SSE方式)
export const sendChatMessageWithSSE = (
  message: string,
  onMessage: (event: any) => void,
  onError: (error: any) => void,
  onClose: () => void
) => {
  return getStreamChat(
    encodeURIComponent(message),
    ChatApi.Chat,
    onMessage,
    onError,
    onClose
  );
};