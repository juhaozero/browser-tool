import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useTheme } from '@/lib/utils'
import { CommandPalette } from '@/components/CommandPalette'
import { useCommandPaletteHotkey } from '@/hooks/useCommandPaletteHotkey'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'
import { DesktopTitlebar } from '@/components/DesktopTitlebar'
import { DesktopSidebar } from '@/components/DesktopSidebar'
import { categories, getToolById } from '@/data/tools'
import {
  getDesktopRestoreRoute,
  readSidebarCollapsed,
  writeSidebarCollapsed,
} from '@/lib/desktop-state'

function readHistoryIdx(): number {
  if (typeof window === 'undefined') return 0
  return (window.history.state as { idx?: number } | null)?.idx ?? 0
}

/** Windows 桌面端外壳：自绘标题栏 + 左侧栏 + 工作区 */
export function DesktopLayout() {
  const { dark, toggle } = useTheme()
  const location = useLocation()
  const navigate = useNavigate()
  const navigationType = useNavigationType()

  const [collapsed, setCollapsed] = useState(readSidebarCollapsed)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [paletteSession, setPaletteSession] = useState(0)

  // 启动恢复上次打开的工具（仅首次挂载时判断一次）
  const [bootTarget] = useState(() =>
    location.pathname === '/' && !location.search ? getDesktopRestoreRoute() : null,
  )
  const [ready, setReady] = useState(false)
  const bootHandledRef = useRef(false)

  useEffect(() => {
    if (bootHandledRef.current) return
    bootHandledRef.current = true
    if (bootTarget) navigate(bootTarget, { replace: true })
    setReady(true)
  }, [bootTarget, navigate])

  useCommandPaletteHotkey(() => {
    setPaletteSession((n) => n + 1)
    setPaletteOpen(true)
  })
  useDocumentMeta()

  const toggleSidebar = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev
      writeSidebarCollapsed(next)
      return next
    })
  }, [])

  // 前进/后退（Alt+←/→）与 Ctrl+B 折叠侧栏
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const editable =
        !!target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.shiftKey &&
        !e.altKey &&
        e.key.toLowerCase() === 'b' &&
        !editable
      ) {
        e.preventDefault()
        toggleSidebar()
        return
      }
      if (!e.altKey) return
      if (editable) return
      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        navigate(-1)
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        navigate(1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate, toggleSidebar])

  // 跟踪浏览器历史位置：POP 只回退/前进，PUSH/REPLACE 会截断前进栈
  const [historyInfo, setHistoryInfo] = useState(() => {
    const idx = readHistoryIdx()
    return { idx, max: idx, key: location.key }
  })
  if (historyInfo.key !== location.key) {
    const idx = readHistoryIdx()
    setHistoryInfo({
      idx,
      max: navigationType === 'POP' ? Math.max(historyInfo.max, idx) : idx,
      key: location.key,
    })
  }
  const canGoBack = historyInfo.idx > 0
  const canGoForward = historyInfo.idx < historyInfo.max

  const title = useMemo(() => {
    const match = location.pathname.match(/^\/tool\/([^/]+)/)
    if (match) return getToolById(match[1])?.name ?? '工具'
    if (location.pathname === '/') {
      const catId = new URLSearchParams(location.search).get('category')
      return categories.find((cat) => cat.id === catId)?.label ?? '首页'
    }
    return 'Browser Tool'
  }, [location.pathname, location.search])

  const immersive = useMemo(() => {
    const toolId = location.pathname.match(/^\/tool\/([^/]+)/)?.[1]
    return toolId ? getToolById(toolId)?.layout === 'immersive' : false
  }, [location.pathname])

  if (!ready) return null

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <DesktopTitlebar
        collapsed={collapsed}
        onToggleSidebar={toggleSidebar}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onBack={() => navigate(-1)}
        onForward={() => navigate(1)}
        title={title}
        onOpenSearch={() => {
          setPaletteSession((n) => n + 1)
          setPaletteOpen(true)
        }}
        dark={dark}
        onToggleTheme={toggle}
      />
      <div className="flex min-h-0 flex-1">
        <DesktopSidebar collapsed={collapsed} dark={dark} onToggleTheme={toggle} />
        <main
          className={
            immersive
              ? 'desktop-scroll min-w-0 flex-1 overflow-y-auto px-3 py-3'
              : 'desktop-scroll min-w-0 flex-1 overflow-y-auto px-6 py-6'
          }
        >
          <Outlet />
        </main>
      </div>
      <CommandPalette
        key={paletteSession}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
      />
    </div>
  )
}
