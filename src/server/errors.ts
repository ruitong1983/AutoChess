/**
 * 自走棋扑克模式 — 服务端错误响应工具
 */

/** 生产环境隐藏内部错误细节，避免泄露文件路径/数据库结构 */
export function serverErrorMessage(e: unknown): string {
  if (process.env.NODE_ENV === 'production') {
    return '服务器内部错误';
  }
  return e instanceof Error ? e.message : String(e);
}
