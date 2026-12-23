import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import {
  ChevronLeft,
  ChevronRight,
  EyeOff,
  House,
  LogOut,
  Moon,
  PanelLeft,
  Search,
  Sun,
} from 'lucide-react'
import { modKShortcutLabel } from '@/lib/platform'

interface DesktopTitlebarProps {
  collapsed: boolean
  onToggleSidebar: () => void
  canGoBack: boolean
  canGoForward: boolean
  onBack: () => void
  onForward: () => void
  title: string
  onOpenSearch: () => void
  dark: boolean
  onToggleTheme: () => void
}

const captionButtonClass =
  'flex h-8 w-11 shrink-0 items-center justify-center text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-muted)] hover:text-[var(--text)]'

const toolButtonClass =
  'flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-muted)] hover:text-[var(--text)] disabled:pointer-events-none disabled:opacity-35'

function MinimizeGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M0 5.5h10" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

function MaximizeGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <rect x="0.5" y="0.5" width="9" height="9" fill="none" stroke="currentColor" />
    </svg>
  )
}

function RestoreGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <rect x="0.5" y="2.5" width="7" height="7" fill="none" stroke="currentColor" />
      <path d="M2.5 2.5V0.5h7v7h-2" fill="none" stroke="currentColor" />
    </svg>
  )
}

function CloseGlyph() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M0.5 0.5l9 9M9.5 0.5l-9 9" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

/** 桌面端自绘标题栏：应用菜单、侧栏开关、前进后退、搜索入口、窗口按钮 */
export function DesktopTitlebar({
  collapsed,
  onToggleSidebar,
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  title,
  onOpenSearch,
  dark,
  onToggleTheme,
}: DesktopTitlebarProps) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [maximized, setMaximized] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    const timer = window.setTimeout(() => {
      document.addEventListener('pointerdown', onPointerDown)
      document.addEventListener('keydown', onKeyDown)
    }, 0)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  useEffect(() => {
    let cancelled = false
    let unlisten: (() => void) | undefined
    const win = getCurrentWindow()
    const sync = () => {
      win
        .isMaximized()
        .then((value) => {
          if (!cancelled) setMaximized(value)
        })
        .catch(() => {})
    }
    sync()
    win
      .onResized(() => sync())
      .then((fn) => {
        if (cancelled) fn()
        else unlisten = fn
      })
      .catch(() => {})
    return () => {
      cancelled = true
      unlisten?.()
    }
  }, [])

  const minimize = () => {
    void getCurrentWindow().minimize()
  }
  const toggleMaximize = () => {
    void getCurrentWindow().toggleMaximize()
  }
  const closeToTray = () => {
    void getCurrentWindow().close()
  }
  const hideToTray = () => {
    void getCurrentWindow().hide()
  }
  const quitApp = () => {
    void invoke('quit_app')
  }

  const menuItemClass =
    'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] text-[var(--text)] transition-colors hover:bg-[var(--bg-muted)]'

  return (
    <header
      data-tauri-drag-region
      className="relative z-40 flex h-8 shrink-0 select-none items-center border-b border-[var(--border)] bg-[var(--bg)] text-[12px]"
    >
      {/* 应用菜单 */}
      <div ref={menuRef} className="relative flex shrink-0 items-center">
        <button
          type="button"
          aria-label="应用菜单"
          aria-expanded={menuOpen}
          title="应用菜单"
          onClick={() => setMenuOpen((open) => !open)}
          className="flex h-8 w-10 items-center justify-center transition-colors duration-150 hover:bg-[var(--bg-muted)]"
        >
          <img
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt=""
            width={16}
            height={16}
            className="h-4 w-4"
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute left-1 top-[calc(100%-2px)] z-[120] w-48 rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-1 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                setMenuOpen(false)
                navigate('/')
              }}
            >
              <House size={14} />
              首页
            </button>
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                setMenuOpen(false)
                onToggleTheme()
              }}
            >
              {dark ? <Sun size={14} /> : <Moon size={14} />}
              切换到{dark ? '浅色' : '深色'}主题
            </button>
            <div className="my-1 h-px bg-[var(--border)]" />
            <button
              type="button"
              role="menuitem"
              className={menuItemClass}
              onClick={() => {
                setMenuOpen(false)
                hideToTray()
              }}
            >
              <EyeOff size={14} />
              隐藏到托盘
            </button>
            <button
              type="button"
              role="menuitem"
              className={`${menuItemClass} text-[var(--error)]`}
              onClick={() => {
                setMenuOpen(false)
                quitApp()
              }}
            >
              <LogOut size={14} />
              退出 Browser Tool
            </button>
          </div>
        )}
      </div>

      {/* 导航与标题 */}
      <div className="ml-1 flex min-w-0 flex-1 items-center gap-0.5">
        <button
          type="button"
          aria-label={collapsed ? '展开侧栏' : '折叠侧栏'}
          title={`${collapsed ? '展开侧栏' : '折叠侧栏'} (Ctrl+B)`}
          onClick={onToggleSidebar}
          className={toolButtonClass}
        >
          <PanelLeft size={16} />
        </button>
        <button
          type="button"
          aria-label="后退"
          title="后退 (Alt+←)"
          disabled={!canGoBack}
          onClick={onBack}
          className={toolButtonClass}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          aria-label="前进"
          title="前进 (Alt+→)"
          disabled={!canGoForward}
          onClick={onForward}
          className={toolButtonClass}
        >
          <ChevronRight size={16} />
        </button>

        <div className="mx-1.5 h-4 w-px shrink-0 bg-[var(--border)]" />

        <div
          data-tauri-drag-region
          className="flex min-w-0 items-center gap-1.5 px-1 text-[var(--text-muted)]"
        >
          <span data-tauri-drag-region className="truncate">
            Browser Tool
          </span>
          <span data-tauri-drag-region className="opacity-40">
            /
          </span>
          <span data-tauri-drag-region className="truncate font-medium text-[var(--text)]">
            {title}
          </span>
        </div>
      </div>

      {/* 搜索入口 */}
      <button
        type="button"
        onClick={onOpenSearch}
        title={`搜索工具 (${modKShortcutLabel()})`}
        className="mr-1.5 hidden h-6 shrink-0 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] px-2 text-[11px] text-[var(--text-muted)] transition-colors duration-150 hover:border-[var(--accent)] hover:text-[var(--text)] sm:inline-flex"
      >
        <Search size={12} />
        <span>搜索</span>
        <kbd className="rounded border border-[var(--border)] bg-[var(--bg-muted)] px-1 font-mono text-[10px]">
          {modKShortcutLabel()}
        </kbd>
      </button>

      {/* 窗口按钮 */}
      <div className="flex shrink-0 items-stretch">
        <button type="button" aria-label="最小化" title="最小化" onClick={minimize} className={captionButtonClass}>
          <MinimizeGlyph />
        </button>
        <button
          type="button"
          aria-label={maximized ? '还原' : '最大化'}
          title={maximized ? '还原' : '最大化'}
          onClick={toggleMaximize}
          className={captionButtonClass}
        >
          {maximized ? <RestoreGlyph /> : <MaximizeGlyph />}
        </button>
        <button
          type="button"
          aria-label="关闭到托盘"
          title="关闭到托盘"
          onClick={closeToTray}
          className={`${captionButtonClass} hover:!bg-[#c42b1c] hover:!text-white`}
        >
          <CloseGlyph />
        </button>
      </div>
    </header>
  )
}
