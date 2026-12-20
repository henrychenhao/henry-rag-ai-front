/**
 * 后端API地址
 */
export const enum KnowApi {
  UploadFile = "/knowledge/file/upload",
  ChunkPreview = "/knowledge/chunk/preview",
  QueryFile = "/knowledge/contents",
  DeleteFile = "/knowledge/delete",
  DownloadFile = "/knowledge/download",
  LifecycleRenew = "/knowledge/lifecycle/renew",
  LifecycleOffline = "/knowledge/lifecycle/offline",
  LifecycleNotices = "/knowledge/lifecycle/notices",
  LifecycleScan = "/knowledge/lifecycle/scan",
  RestoreFile = "/knowledge/restore",
  PurgeFile = "/knowledge/purge",
  FileVersions = "/knowledge/file/versions",
  FileDiff = "/knowledge/file/diff",
  UpdateFileMeta = "/knowledge/file/meta",
  // RAG 效果评估与线上指标
  EvalCases = "/eval/cases",
  EvalCase = "/eval/case",
  EvalRun = "/eval/run",
  EvalRuns = "/eval/runs",
  EvalOnline = "/eval/online",
}

export const enum ChatApi {
  StreamChat = "/chat/stream",
  SimpleChat = "/chat/simple",
  Models = "/chat/models",
}

export const enum RagApi {
  StreamRag = "/ai/rag",
}

export const enum OneApi {
  AddOneApi = "/one-api",
  QueryApi = "/select",
  ChangeApi = "/change/",
  QueryOneApi = "/select/",
  DeleteOneApi = "/delete/",
  DeleteApi = "/delete",
}

export const enum DrawApi {
  DrawApi = "/draw/",
}