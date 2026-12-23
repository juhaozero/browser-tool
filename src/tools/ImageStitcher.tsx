import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Button, Input, Select, ToolPanel, ToolSection } from '@/components/ui'
import { downloadBlob } from '@/lib/download'
import {
  computeStitchLayout,
  loadImage,
  MAX_STITCH_GAP,
  MAX_STITCH_IMAGES,
  MIN_STITCH_IMAGES,
  stitchImages,
  type StitchDirection,
} from '@/lib/image-utils'
import { parseIntInRange } from '@/lib/input-validation'

const DIRECTION_OPTIONS = [
  { value: 'horizontal', label: '横向（左右拼接）' },
  { value: 'vertical', label: '纵向（上下拼接）' },
]

const FORMAT_OPTIONS = [
  { value: 'image/png', label: 'PNG（可透明）' },
  { value: 'image/jpeg', label: 'JPEG（体积更小）' },
]

interface StitchItem {
  id: string
  file: File
  thumbUrl: string
  width: number
  height: number
}

function extFromMime(mime: string): string {
  return mime === 'image/jpeg' ? 'jpg' : 'png'
}

function newItemId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export default function ImageStitcher() {
  const [items, setItems] = useState<StitchItem[]>([])
  const [direction, setDirection] = useState<StitchDirection>('horizontal')
  const [gap, setGap] = useState('0')
  const [format, setFormat] = useState<'image/png' | 'image/jpeg'>('image/png')
  const [background, setBackground] = useState('#ffffff')
  const [transparentBg, setTransparentBg] = useState(false)
  const [preview, setPreview] = useState('')
  const [previewing, setPreviewing] = useState(false)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [outputHint, setOutputHint] = useState<{ w: number; h: number } | null>(null)

  const previewUrlRef = useRef('')
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const previewRunRef = useRef(0)
  const itemsRef = useRef(items)

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  const revokePreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = ''
    }
    setPreview('')
    setLightboxOpen(false)
  }

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current)
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.thumbUrl)
      }
    }
  }, [])

  useEffect(() => {
    if (!lightboxOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = prevOverflow
    }
  }, [lightboxOpen])

  const onFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length === 0) return

    const room = MAX_STITCH_IMAGES - items.length
    if (room <= 0) {
      setError(`最多 ${MAX_STITCH_IMAGES} 张图片`)
      return
    }

    const accepted = files.slice(0, room)
    const skipped = files.length - accepted.length
    const next: StitchItem[] = []
    const errors: string[] = []

    for (const file of accepted) {
      if (!file.type.startsWith('image/')) {
        errors.push(`${file.name}：不是图片文件`)
        continue
      }
      try {
        const img = await loadImage(file)
        next.push({
          id: newItemId(),
          file,
          thumbUrl: URL.createObjectURL(file),
          width: img.width,
          height: img.height,
        })
      } catch (err) {
        errors.push(`${file.name}：${err instanceof Error ? err.message : '加载失败'}`)
      }
    }

    if (next.length > 0) {
      setItems((prev) => {
        const remaining = MAX_STITCH_IMAGES - prev.length
        if (remaining <= 0) {
          for (const item of next) URL.revokeObjectURL(item.thumbUrl)
          return prev
        }
        for (const item of next.slice(remaining)) URL.revokeObjectURL(item.thumbUrl)
        return [...prev, ...next.slice(0, remaining)]
      })
    }

    const messages: string[] = []
    if (skipped > 0) messages.push(`已达上限，忽略 ${skipped} 张`)
    if (errors.length > 0) messages.push(errors.join('；'))
    setError(messages.join('。'))
  }

  const moveItem = (id: string, delta: -1 | 1) => {
    setItems((prev) => {
      const index = prev.findIndex((item) => item.id === id)
      if (index < 0) return prev
      const target = index + delta
      if (target < 0 || target >= prev.length) return prev
      const copy = [...prev]
      const [removed] = copy.splice(index, 1)
      copy.splice(target, 0, removed)
      return copy
    })
  }

  const removeItem = (id: string) => {
    setItems((prev) => {
      const item = prev.find((entry) => entry.id === id)
      if (item) URL.revokeObjectURL(item.thumbUrl)
      return prev.filter((entry) => entry.id !== id)
    })
    if (items.length - 1 < MIN_STITCH_IMAGES) {
      previewRunRef.current++
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current)
      revokePreview()
      setOutputHint(null)
    }
  }

  const clearItems = () => {
    setItems((prev) => {
      for (const item of prev) URL.revokeObjectURL(item.thumbUrl)
      return []
    })
    previewRunRef.current++
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current)
    revokePreview()
    setOutputHint(null)
    setError('')
  }

  const resolveBackground = useCallback((): string | 'transparent' => {
    if (format === 'image/png' && transparentBg) return 'transparent'
    return background || '#ffffff'
  }, [format, transparentBg, background])

  const parseGap = useCallback(() => parseIntInRange(gap, 0, MAX_STITCH_GAP, '间距'), [gap])

  const runStitch = useCallback(
    async (forPreview: boolean) => {
      const runId = forPreview ? previewRunRef.current : 0
      if (items.length < MIN_STITCH_IMAGES) {
        revokePreview()
        setOutputHint(null)
        if (!forPreview) setError(`请至少选择 ${MIN_STITCH_IMAGES} 张图片`)
        return null
      }

      const gapParsed = parseGap()
      if (!gapParsed.ok) {
        setError(gapParsed.error)
        revokePreview()
        setOutputHint(null)
        return null
      }

      try {
        const layout = computeStitchLayout(
          items.map((item) => ({ width: item.width, height: item.height })),
          direction,
          gapParsed.value,
        )
        setOutputHint({ w: layout.canvasWidth, h: layout.canvasHeight })
      } catch (err) {
        setError(err instanceof Error ? err.message : '布局计算失败')
        revokePreview()
        setOutputHint(null)
        return null
      }

      if (forPreview) setPreviewing(true)
      else setLoading(true)
      setError('')

      try {
        const images = await Promise.all(items.map((item) => loadImage(item.file)))
        if (forPreview && runId !== previewRunRef.current) return null
        const blob = await stitchImages(images, {
          direction,
          gap: gapParsed.value,
          background: resolveBackground(),
          mime: format,
        })
        if (forPreview && runId !== previewRunRef.current) return null

        if (forPreview) {
          if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
          const url = URL.createObjectURL(blob)
          previewUrlRef.current = url
          setPreview(url)
        }
        return blob
      } catch (err) {
        if (forPreview && runId !== previewRunRef.current) return null
        revokePreview()
        setError(err instanceof Error ? err.message : '拼接失败')
        return null
      } finally {
        if (forPreview) {
          if (runId === previewRunRef.current) setPreviewing(false)
        } else {
          setLoading(false)
        }
      }
    },
    [items, direction, parseGap, resolveBackground, format],
  )

  useEffect(() => {
    previewRunRef.current++
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current)
    if (items.length < MIN_STITCH_IMAGES) return
    previewTimerRef.current = setTimeout(() => {
      void runStitch(true)
    }, 400)
  }, [items, direction, gap, format, background, transparentBg, runStitch])

  const download = async () => {
    const blob = await runStitch(false)
    if (!blob) return
    downloadBlob(blob, `stitched.${extFromMime(format)}`)
  }

  const canStitch = items.length >= MIN_STITCH_IMAGES
  const showTransparent = format === 'image/png'

  return (
    <ToolPanel className="space-y-4">
      <p className="text-sm text-[var(--text-muted)]">
        在本地将多张图片按横向或纵向拼接，交叉轴按最小边等比缩放对齐，不上传至服务器。
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer">
          <span className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-muted)] px-3 py-2 text-sm hover:border-[var(--accent)]">
            {items.length === 0 ? '选择图片' : '追加图片'}
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={onFiles}
            disabled={items.length >= MAX_STITCH_IMAGES}
          />
        </label>
        {items.length > 0 && (
          <Button variant="ghost" onClick={clearItems}>
            清空
          </Button>
        )}
        <span className="text-sm text-[var(--text-muted)]">
          {items.length} / {MAX_STITCH_IMAGES} 张（至少 {MIN_STITCH_IMAGES} 张）
        </span>
      </div>

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item, index) => (
            <li
              key={item.id}
              className="flex items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--bg-muted)] p-2"
            >
              <img
                src={item.thumbUrl}
                alt={item.file.name}
                className="h-14 w-14 shrink-0 rounded object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--text)]">{item.file.name}</p>
                <p className="text-xs text-[var(--text-muted)]">
                  {item.width} × {item.height}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" onClick={() => moveItem(item.id, -1)} disabled={index === 0}>
                  上移
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => moveItem(item.id, 1)}
                  disabled={index === items.length - 1}
                >
                  下移
                </Button>
                <Button variant="ghost" onClick={() => removeItem(item.id)}>
                  删除
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg-muted)] p-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="text-sm text-[var(--text-muted)]">拼接方向</label>
          <Select
            value={direction}
            onChange={(v) => setDirection(v as StitchDirection)}
            options={DIRECTION_OPTIONS}
          />
        </div>

        <ToolSection label={`间距 (0–${MAX_STITCH_GAP} px)`}>
          <Input value={gap} onChange={setGap} type="number" placeholder="0" />
        </ToolSection>

        <div className="space-y-1">
          <label className="text-sm text-[var(--text-muted)]">输出格式</label>
          <Select
            value={format}
            onChange={(v) => setFormat(v as 'image/png' | 'image/jpeg')}
            options={FORMAT_OPTIONS}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm text-[var(--text-muted)]">背景色</label>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="color"
              value={background}
              onChange={(e) => setBackground(e.target.value)}
              disabled={showTransparent && transparentBg}
              className="h-9 w-12 cursor-pointer rounded border border-[var(--border)] bg-transparent disabled:cursor-not-allowed disabled:opacity-50"
              aria-label="背景色"
            />
            {showTransparent && (
              <label className="flex items-center gap-1.5 text-sm text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={transparentBg}
                  onChange={(e) => setTransparentBg(e.target.checked)}
                />
                透明背景
              </label>
            )}
            {format === 'image/jpeg' && (
              <span className="text-xs text-[var(--text-muted)]">JPEG 不支持透明</span>
            )}
          </div>
        </div>
      </div>

      {(preview || previewing || outputHint) && (
        <div className="space-y-2">
          {preview && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="group relative block max-w-full cursor-zoom-in rounded-lg border border-[var(--border)] text-left outline-none transition hover:border-[var(--accent)] focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              aria-label="点击放大预览"
            >
              <img
                src={preview}
                alt="拼接预览"
                className="max-h-64 max-w-full rounded-lg"
              />
              <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/55 px-2 py-0.5 text-xs text-white opacity-0 transition group-hover:opacity-100">
                点击放大
              </span>
            </button>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[var(--text-muted)]">
            {outputHint && (
              <span>
                输出尺寸：{outputHint.w} × {outputHint.h}
              </span>
            )}
            {previewing && <span>预览生成中...</span>}
          </div>
        </div>
      )}

      <Button variant="primary" onClick={download} disabled={!canStitch || loading}>
        {loading ? '拼接中...' : '下载拼接图'}
      </Button>

      {error && <Alert type="error">{error}</Alert>}

      {lightboxOpen && preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="拼接预览放大"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            className="absolute right-4 top-4 rounded-lg bg-white/15 px-3 py-1.5 text-sm text-white hover:bg-white/25"
            onClick={() => setLightboxOpen(false)}
          >
            关闭
          </button>
          <img
            src={preview}
            alt="拼接预览放大"
            className="max-h-[90vh] max-w-[95vw] object-contain shadow-lg"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </ToolPanel>
  ) 
}
