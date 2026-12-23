import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Clock, Search, Star } from 'lucide-react'
import { categories, getToolById, tools } from '@/data/tools'
import { ToolCard } from '@/components/ToolCard'
import { getFavoriteToolIds } from '@/lib/favorites'
import { getRecentToolIds } from '@/lib/recent-tools'
import { buildToolSearchIndex, matchToolQuery } from '@/lib/tool-search'
import { modKShortcutLabel } from '@/lib/platform'
import type { ToolDefinition } from '@/types/tool'

const searchIndex = buildToolSearchIndex(tools)
const MAX_RECENT_DASHBOARD = 6

function SectionTitle({
  title,
  description,
  icon,
}: {
  title: string
  description?: string
  icon?: ReactNode
}) {
  return (
    <div className="mb-3 min-w-0">
      <div className="flex items-center gap-2">
        {icon}
        <h2 className="text-sm font-semibold tracking-tight text-[var(--text)]">{title}</h2>
      </div>
      {description && <p className="mt-1 text-xs text-[var(--text-muted)]">{description}</p>}
    </div>
  )
}

function DesktopToolGrid({
  items,
  compact,
}: {
  items: (ToolDefinition | undefined | null)[]
  compact?: boolean
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map(
        (tool) =>
          tool && <ToolCard key={tool.id} tool={tool} compact={compact} />,
      )}
    </div>
  )
}

/** 桌面端首页：启动仪表盘（大搜索 + 收藏/最近 + 分类概览）与分类工具页 */
export default function DesktopHome() {
  const [searchParams] = useSearchParams()
  const categoryParam = searchParams.get('category')
  const activeCategory = useMemo(
    () => categories.find((cat) => cat.id === categoryParam) ?? null,
    [categoryParam],
  )

  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [favoriteIds, setFavoriteIds] = useState(() => getFavoriteToolIds())
  const [recentIds, setRecentIds] = useState(() => getRecentToolIds())

  useEffect(() => {
    const sync = () => {
      setFavoriteIds(getFavoriteToolIds())
      setRecentIds(getRecentToolIds())
    }
    window.addEventListener('browser-tool-favorites-changed', sync)
    window.addEventListener('browser-tool-recent-tools-changed', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('browser-tool-favorites-changed', sync)
      window.removeEventListener('browser-tool-recent-tools-changed', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const normalizedQuery = deferredQuery.trim().toLowerCase()
  const isSearching = normalizedQuery.length > 0
  const listPending = query.trim() !== deferredQuery.trim()

  const matchedIds = useMemo(() => {
    if (!normalizedQuery) return null
    const ids = new Set<string>()
    for (const entry of searchIndex) {
      if (matchToolQuery(entry, normalizedQuery)) ids.add(entry.tool.id)
    }
    return ids
  }, [normalizedQuery])

  const favoriteTools = useMemo(
    () => favoriteIds.map((id) => getToolById(id)).filter(Boolean),
    [favoriteIds],
  )

  const recentTools = useMemo(() => {
    const favSet = new Set(favoriteIds)
    return recentIds
      .filter((id) => !favSet.has(id))
      .map((id) => getToolById(id))
      .filter(Boolean)
      .slice(0, MAX_RECENT_DASHBOARD)
  }, [recentIds, favoriteIds])

  const categoryTools = useMemo(
    () => (activeCategory ? tools.filter((t) => t.category === activeCategory.id) : []),
    [activeCategory],
  )

  const visibleCategoryTools = useMemo(() => {
    if (!matchedIds) return categoryTools
    return categoryTools.filter((t) => matchedIds.has(t.id))
  }, [categoryTools, matchedIds])

  const searchResults = useMemo(() => {
    if (!matchedIds) return []
    return tools.filter((t) => matchedIds.has(t.id))
  }, [matchedIds])

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const tool of tools) counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1)
    return counts
  }, [])

  const searchInput = (
    <div className="group/search relative">
      <Search
        size={18}
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)] transition-colors duration-200 ease-out group-focus-within/search:text-[var(--accent)]"
      />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="搜索工具…"
        className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] py-3 pl-11 pr-4 text-sm text-[var(--text)] shadow-sm outline-none transition-all duration-200 ease-out placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_50%,transparent)]"
      />
    </div>
  )

  if (activeCategory) {
    return (
      <div className="section-enter mx-auto max-w-5xl space-y-6">
        <header className="space-y-3 border-b border-[var(--border)] pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`cat-dot cat-${activeCategory.id}`} />
            <h1 className="text-lg font-semibold tracking-tight text-[var(--text)]">
              {activeCategory.label}
            </h1>
            <span className="text-xs text-[var(--text-muted)]">
              {categoryTools.length} 个工具
            </span>
          </div>
          <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
            {activeCategory.description}
          </p>
          <div className="max-w-md">{searchInput}</div>
        </header>

        <div
          className={`transition-opacity duration-200 ease-out ${listPending ? 'opacity-70' : 'opacity-100'}`}
        >
          {visibleCategoryTools.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] py-16 text-center">
              <Search size={22} className="mb-3 text-[var(--text-muted)]" />
              <p className="font-medium text-[var(--text)]">没有找到匹配的工具</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">试试其他关键词</p>
            </div>
          ) : (
            <DesktopToolGrid items={visibleCategoryTools} />
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="section-enter mx-auto max-w-5xl space-y-8">
      <section className="mx-auto max-w-2xl pt-2 text-center">
        <h1 className="mb-2 text-2xl font-semibold tracking-tight text-[var(--text)]">
          浏览器工具箱
        </h1>
        <p className="mb-7 text-sm text-[var(--text-muted)]">
          本地优先 · 隐私安全 · 按{' '}
          <kbd className="rounded border border-[color-mix(in_srgb,var(--accent)_35%,var(--border))] bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--accent)]">
            {modKShortcutLabel()}
          </kbd>{' '}
          快速搜索
        </p>
        {searchInput}
      </section>

      {isSearching ? (
        <div
          className={`transition-opacity duration-200 ease-out ${listPending ? 'opacity-70' : 'opacity-100'}`}
        >
          {searchResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--bg-elevated)] py-16 text-center">
              <Search size={22} className="mb-3 text-[var(--text-muted)]" />
              <p className="font-medium text-[var(--text)]">没有找到匹配的工具</p>
              <p className="mt-1 text-sm text-[var(--text-muted)]">试试其他关键词</p>
            </div>
          ) : (
            <section>
              <SectionTitle title={`搜索结果（${searchResults.length}）`} />
              <DesktopToolGrid items={searchResults} />
            </section>
          )}
        </div>
      ) : (
        <>
          {favoriteTools.length > 0 && (
            <section>
              <SectionTitle
                title="收藏"
                icon={<Star size={14} className="text-[var(--accent)]" />}
              />
              <DesktopToolGrid items={favoriteTools} compact />
            </section>
          )}

          {recentTools.length > 0 && (
            <section>
              <SectionTitle
                title="最近使用"
                icon={<Clock size={14} className="text-[var(--accent)]" />}
              />
              <DesktopToolGrid items={recentTools} compact />
            </section>
          )}

          <section>
            <SectionTitle title="分类" description="按用途浏览全部工具" />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {categories.map((cat) => {
                const catTools = tools.filter((t) => t.category === cat.id).slice(0, 3)
                return (
                  <Link
                    key={cat.id}
                    to={`/?category=${cat.id}`}
                    className="group flex flex-col rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] p-4 shadow-sm transition-all duration-200 ease-out hover:border-[color-mix(in_srgb,var(--accent)_40%,var(--border))] hover:bg-[var(--bg-muted)] dark:hover:bg-slate-800"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`cat-dot cat-${cat.id}`} />
                      <h3 className="text-sm font-semibold text-[var(--text)] transition-colors duration-200 group-hover:text-[var(--accent)]">
                        {cat.label}
                      </h3>
                      <span className="ml-auto text-[11px] tabular-nums text-[var(--text-muted)]">
                        {categoryCounts.get(cat.id) ?? 0} 个工具
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                      {cat.description}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {catTools.map((tool) => (
                        <span
                          key={tool.id}
                          className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]"
                        >
                          {tool.name}
                        </span>
                      ))}
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
