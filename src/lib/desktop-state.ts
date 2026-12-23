/** Windows 桌面端持久化状态（侧栏折叠、启动恢复路由） */

import { getToolById } from '@/data/tools'
import { getPersistentLastToolId } from '@/lib/last-tool'

const SIDEBAR_STORAGE_KEY = 'browser-tool-desktop-sidebar-collapsed'

export function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function writeSidebarCollapsed(collapsed: boolean) {
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? '1' : '0')
  } catch {
    // 忽略存储失败（隐私模式 / 配额）
  }
}

/** 上次打开的工具路由；无记录或工具已不存在时返回 null */
export function getDesktopRestoreRoute(): string | null {
  const id = getPersistentLastToolId()
  if (!id) return null
  const tool = getToolById(id)
  return tool ? `/tool/${tool.id}` : null
}
