/** 运行环境判断 */

/** 是否运行在 Tauri 桌面端（WebView 注入了 Tauri 运行时对象） */
export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false
  return '__TAURI_INTERNALS__' in window || '__TAURI__' in window
}
