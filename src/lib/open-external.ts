/** 外部链接打开：Web 新标签页，Tauri 走 opener 插件调用系统浏览器 */
import { isTauriRuntime } from '@/lib/runtime'

const EXTERNAL_SCHEME_RE = /^(https?:|mailto:|tel:)/i

export function isExternalUrl(url: string): boolean {
  return EXTERNAL_SCHEME_RE.test(url.trim())
}

export async function openExternalUrl(url: string): Promise<void> {
  const target = url.trim()
  if (!isExternalUrl(target)) return
  if (isTauriRuntime()) {
    const { openUrl } = await import('@tauri-apps/plugin-opener')
    await openUrl(target)
    return
  }
  window.open(target, '_blank', 'noopener,noreferrer')
}
