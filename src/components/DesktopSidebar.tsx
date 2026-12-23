import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { House, Moon, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { categories, getToolById, tools } from '@/data/tools'
import type { ToolDefinition } from '@/types/tool'
import { getFavoriteToolIds } from '@/lib/favorites'
import { getRecentToolIds } from '@/lib/recent-tools'
import { openExternalUrl } from '@/lib/open-external'

const GITHUB_REPO = 'https://github.com/juhaozero/browser-tool'
const MAX_RECENT_SIDEBAR = 6

interface DesktopSidebarProps {
  collapsed: boolean
  dark: boolean
  onToggleTheme: () => void
}

const rowBase =
  'flex items-center rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]'
const rowActive = 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]'
const rowIdle = 'text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text)]'

function rowClass(active: boolean, collapsed: boolean) {
  return `${rowBase} ${active ? rowActive : rowIdle} ${
    collapsed ? 'mx-auto h-9 w-9 justify-center' : 'h-8 w-full gap-2 px-2 text-[13px]'
  }`
}

function SidebarLink({
  to,
  active,
  icon: Icon,
  label,
  collapsed,
  dotClass,
}: {
  to: string
  active: boolean
  icon?: LucideIcon
  label: string
  collapsed: boolean
  dotClass?: string
}) {
  return (
    <Link
      to={to}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      aria-current={active ? 'page' : undefined}
      className={rowClass(active, collapsed)}
    >
      {dotClass ? (
        <span className={`cat-dot ${dotClass}`} />
      ) : Icon ? (
        <Icon size={15} className="shrink-0" />
      ) : null}
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  )
}

function GitHubIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 1.338 0 2.419-.012 2.747-.012.268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  )
}

function SectionLabel({ collapsed, children }: { collapsed: boolean; children: string }) {
  if (collapsed) {
    return <div className="mx-auto mb-1.5 h-px w-7 bg-[var(--border)]" />
  }
  return (
    <div className="mb-1 px-2 text-[11px] font-medium text-[var(--text-muted)]">{children}</div>
  )
}

function ToolLink({
  tool,
  active,
  collapsed,
}: {
  tool: ToolDefinition
  active: boolean
  collapsed: boolean
}) {
  const Icon = tool.icon
  return (
    <Link
      to={`/tool/${tool.id}`}
      title={collapsed ? tool.name : undefined}
      aria-label={collapsed ? tool.name : undefined}
      aria-current={active ? 'page' : undefined}
      className={rowClass(active, collapsed)}
    >
      <Icon size={15} className="shrink-0" />
      {!collapsed && <span className="truncate">{tool.name}</span>}
    </Link>
  )
}

/** 桌面端左侧栏：首页、收藏、最近使用、分类、主题与仓库入口 */
export function DesktopSidebar({ collapsed, dark, onToggleTheme }: DesktopSidebarProps) {
  const location = useLocation()
  const activeCategory = useMemo(
    () => new URLSearchParams(location.search).get('category'),
    [location.search],
  )
  const activeToolId = location.pathname.startsWith('/tool/')
    ? location.pathname.slice('/tool/'.length).split('/')[0]
    : null
  const isHome = location.pathname === '/'

  const readLists = useCallback(() => {
    const favoriteIds = getFavoriteToolIds()
    const favoriteSet = new Set(favoriteIds)
    const favoriteTools = favoriteIds
      .map((id) => getToolById(id))
      .filter((t): t is ToolDefinition => Boolean(t))
    const recentTools = getRecentToolIds()
      .filter((id) => !favoriteSet.has(id))
      .map((id) => getToolById(id))
      .filter((t): t is ToolDefinition => Boolean(t))
      .slice(0, MAX_RECENT_SIDEBAR)
    return { favoriteTools, recentTools }
  }, [])

  const [lists, setLists] = useState(readLists)

  useEffect(() => {
    const sync = () => setLists(readLists())
    window.addEventListener('browser-tool-favorites-changed', sync)
    window.addEventListener('browser-tool-recent-tools-changed', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('browser-tool-favorites-changed', sync)
      window.removeEventListener('browser-tool-recent-tools-changed', sync)
      window.removeEventListener('storage', sync)
    }
  }, [readLists])

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const tool of tools) counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1)
    return counts
  }, [])

  const toolRowLink = (tool: ToolDefinition) => (
    <ToolLink
      key={tool.id}
      tool={tool}
      active={activeToolId === tool.id}
      collapsed={collapsed}
    />
  )

  return (
    <aside
      style={{ width: collapsed ? 56 : 240 }}
      className="flex h-full shrink-0 select-none flex-col border-r border-[var(--border)] bg-[color-mix(in_srgb,var(--bg-muted)_38%,var(--bg))]"
    >
      <nav aria-label="工具导航" className="desktop-scroll min-h-0 flex-1 overflow-y-auto px-2 py-2">
        <SidebarLink
          to="/"
          active={isHome && !activeCategory}
          icon={House}
          label="首页"
          collapsed={collapsed}
        />

        {(collapsed ? lists.favoriteTools.length > 0 : true) && (
          <div className="mt-4">
            <SectionLabel collapsed={collapsed}>收藏</SectionLabel>
            {lists.favoriteTools.length > 0 ? (
              <div className="space-y-0.5">{lists.favoriteTools.map(toolRowLink)}</div>
            ) : (
              <p className="px-2 py-1 text-[11px] leading-relaxed text-[var(--text-muted)] opacity-75">
                点击工具右上角的星标即可收藏
              </p>
            )}
          </div>
        )}

        {(collapsed ? lists.recentTools.length > 0 : true) && (
          <div className="mt-4">
            <SectionLabel collapsed={collapsed}>最近使用</SectionLabel>
            {lists.recentTools.length > 0 ? (
              <div className="space-y-0.5">{lists.recentTools.map(toolRowLink)}</div>
            ) : (
              <p className="px-2 py-1 text-[11px] leading-relaxed text-[var(--text-muted)] opacity-75">
                最近打开的工具会出现在这里
              </p>
            )}
          </div>
        )}

        <div className="mt-4">
          <SectionLabel collapsed={collapsed}>分类</SectionLabel>
          <div className="space-y-0.5">
            {categories.map((cat) => {
              const active = isHome && activeCategory === cat.id
              const href = `/?category=${cat.id}`
              return collapsed ? (
                <SidebarLink
                  key={cat.id}
                  to={href}
                  active={active}
                  label={cat.label}
                  collapsed
                  dotClass={`cat-${cat.id}`}
                />
              ) : (
                <Link
                  key={cat.id}
                  to={href}
                  aria-current={active ? 'page' : undefined}
                  className={rowClass(active, false)}
                >
                  <span className={`cat-dot cat-${cat.id}`} />
                  <span className="min-w-0 flex-1 truncate">{cat.label}</span>
                  <span className="shrink-0 text-[11px] tabular-nums opacity-60">
                    {categoryCounts.get(cat.id) ?? 0}
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </nav>

      <div
        className={`shrink-0 border-t border-[var(--border)] ${
          collapsed ? 'flex flex-col items-center gap-1 p-1.5' : 'flex items-center gap-1 p-2'
        }`}
      >
        <button
          type="button"
          onClick={onToggleTheme}
          title="切换主题"
          aria-label="切换主题"
          className={`${rowBase} ${rowIdle} ${collapsed ? 'h-9 w-9 justify-center' : 'h-8 flex-1 gap-2 px-2 text-[12px]'}`}
        >
          {dark ? <Moon size={15} /> : <Sun size={15} />}
          {!collapsed && <span>{dark ? '深色主题' : '浅色主题'}</span>}
        </button>
        <a
          href={GITHUB_REPO}
          target="_blank"
          rel="noopener noreferrer"
          title="GitHub 仓库"
          aria-label="GitHub 仓库"
          onClick={(e) => {
            e.preventDefault()
            void openExternalUrl(GITHUB_REPO)
          }}
          className={`${rowBase} ${rowIdle} h-8 w-8 shrink-0 justify-center`}
        >
          <GitHubIcon size={15} />
        </a>
      </div>
    </aside>
  )
}
