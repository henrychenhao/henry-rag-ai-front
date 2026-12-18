import service from "@/http";

export interface ChatSessionInfo {
  id: number;
  userId: number;
  title: string;
  createTime: string;
  updateTime: string;
}

export interface ChatMessageInfo {
  id: number;
  sessionId: number;
  role: 'user' | 'assistant';
  content: string;
  createTime: string;
}

/** 创建会话，title 传首条提问内容 */
export const createSessionApi = (title: string) => {
  return service.post("/session/create", null, { params: { title } });
};

/** 当前用户会话列表，按活跃时间倒序 */
export const listSessionsApi = () => {
  return service.get("/session/list");
};

/** 会话历史消息，按时间正序 */
export const listMessagesApi = (sessionId: number) => {
  return service.get("/session/message/list", { params: { sessionId } });
};

/** 删除会话及其全部消息 */
export const deleteSessionApi = (sessionId: number) => {
  return service.delete("/session/delete", { params: { sessionId } });
};
