/** 记录用户最近访问的工具，用于首页返回定位 */

import { canonicalToolId } from '@/data/tool-redirects'
import { pushRecentTool } from '@/lib/recent-tools'

const STORAGE_KEY = 'browser-tool-last-tool'
/** 跨会话持久化（桌面端启动恢复上次工具） */
const PERSIST_KEY = 'browser-tool-last-tool-persisted'

function scheduleWrite(fn: () => void) {
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(fn)
    return
  }
  setTimeout(fn, 0)
}

export function setLastToolId(id: string) {
  const canonical = canonicalToolId(id)
  // 延迟写 storage，避免点击导航时同步阻塞主线程
  scheduleWrite(() => {
    sessionStorage.setItem(STORAGE_KEY, canonical)
    try {
      localStorage.setItem(PERSIST_KEY, canonical)
    } catch {
      // 忽略存储失败
    }
    pushRecentTool(canonical)
  })
}

export function getLastToolId(): string | null {
  const id = sessionStorage.getItem(STORAGE_KEY)
  return id ? canonicalToolId(id) : null
}

/** 最近一次打开的工具（跨会话，localStorage） */
export function getPersistentLastToolId(): string | null {
  try {
    const id = localStorage.getItem(PERSIST_KEY)
    return id ? canonicalToolId(id) : null
  } catch {
    return null
  }
}

/** 生成工具卡片 DOM id，与 Home 页 scrollIntoView 配合 */
export function toolCardId(toolId: string) {
  return `tool-${toolId}`
}
