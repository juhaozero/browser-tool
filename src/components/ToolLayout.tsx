import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import type { ToolDefinition } from '@/types/tool'
import { getCategoryLabel } from '@/data/tools'
import { setLastToolId } from '@/lib/last-tool'
import { isFavoriteTool } from '@/lib/favorites'
import { isTauriRuntime } from '@/lib/runtime'
import { FavoriteButton } from '@/components/FavoriteButton'
import { RelatedTools } from '@/components/RelatedTools'
import { ToolSeoContent } from '@/components/ToolSeoContent'

interface ToolLayoutProps {
  tool: ToolDefinition
  children: ReactNode
  immersive?: boolean
}

function ToolChrome({
  tool,
  children,
  immersive,
}: {
  tool: ToolDefinition
  children: ReactNode
  immersive: boolean
}) {
  const Icon = tool.icon
  const [favorite, setFavorite] = useState(() => isFavoriteTool(tool.id))
  const desktop = isTauriRuntime()

  useEffect(() => {
    setLastToolId(tool.id)
  }, [tool.id])

  if (desktop) {
    if (immersive) {
      return (
        <div className="flex min-h-[calc(100dvh-3.5rem)] w-full flex-col">
          <header className="mb-3 flex shrink-0 items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
              <Icon size={15} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-semibold tracking-tight text-[var(--text)]">
                {tool.name}
              </h1>
              <p className="truncate text-xs text-[var(--text-muted)]">{tool.description}</p>
            </div>
            <FavoriteButton
              toolId={tool.id}
              favorite={favorite}
              onChange={setFavorite}
              className="shrink-0"
            />
          </header>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
          <div className="mt-4 shrink-0">
            <RelatedTools toolId={tool.id} />
          </div>
        </div>
      )
    }

    return (
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="flex items-start gap-3 border-b border-[var(--border)] pb-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Icon size={18} strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="truncate text-base font-semibold tracking-tight text-[var(--text)]">
              {tool.name}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">
              {tool.description}
            </p>
          </div>
          <FavoriteButton
            toolId={tool.id}
            favorite={favorite}
            onChange={setFavorite}
            className="shrink-0"
          />
        </header>

        {children}

        <RelatedTools toolId={tool.id} />
      </div>
    )
  }

  const crumb = (
    <div className="flex flex-wrap items-center gap-1.5 text-sm text-[var(--text-muted)]">
      <Link
        to="/"
        state={{ scrollToTool: tool.id }}
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 transition hover:bg-[var(--bg-muted)] hover:text-[var(--text)]"
      >
        <ArrowLeft size={14} />
        工具
      </Link>
      <ChevronRight size={14} className="opacity-50" />
      <Link
        to={`/?category=${tool.category}`}
        className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 transition hover:bg-[var(--bg-muted)] hover:text-[var(--text)]"
      >
        <span className={`cat-dot cat-${tool.category}`} />
        {getCategoryLabel(tool.category)}
      </Link>
      <ChevronRight size={14} className="opacity-50" />
      <span className="inline-flex min-w-0 items-center gap-1.5 px-1.5 py-1 font-medium text-[var(--text)]">
        <Icon size={15} className="shrink-0 text-[var(--accent)]" />
        <span className="truncate">{tool.name}</span>
      </span>
      <FavoriteButton toolId={tool.id} favorite={favorite} onChange={setFavorite} className="ml-auto" />
    </div>
  )

  if (immersive) {
    return (
      <div className="flex min-h-[calc(100dvh-5rem)] w-full flex-col">
        <div className="mb-3 shrink-0">{crumb}</div>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        <div className="mt-4 shrink-0 space-y-5">
          <ToolSeoContent tool={tool} />
          <RelatedTools toolId={tool.id} />
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="space-y-2 border-b border-[var(--border)] pb-4">
        {crumb}
        <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-muted)]">{tool.description}</p>
      </header>

      {children}

      <ToolSeoContent tool={tool} />
      <RelatedTools toolId={tool.id} />
    </div>
  )
}

/** 工具页通用外壳：Web 端保留面包屑与 SEO 正文，桌面端精简为标题 + 描述 + 相关工具 */
export function ToolLayout({ tool, children, immersive = false }: ToolLayoutProps) {
  return (
    <ToolChrome key={tool.id} tool={tool} immersive={immersive}>
      {children}
    </ToolChrome>
  )
}
