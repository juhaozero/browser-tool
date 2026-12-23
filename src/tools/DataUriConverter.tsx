import { useEffect, useRef, useState } from 'react'
import { ExampleButton } from '@/components/ExampleButton'
import { Alert, Button, ToolPanel, ToolSection, TextArea } from '@/components/ui'
import { downloadBlob } from '@/lib/download'
import { BASE64_RE, isBlank, MAX_DATA_URI_LENGTH } from '@/lib/input-validation'

const EXAMPLE_DATA_URI =
  'data:text/plain;charset=utf-8,Hello%2C%20Browser%20Tool!%20%E8%BF%99%E6%98%AF%E4%B8%80%E6%9D%A1%E7%A4%BA%E4%BE%8B%E6%96%87%E6%9C%AC%E3%80%82'

export default function DataUriConverter() {
  const [input, setInput] = useState(EXAMPLE_DATA_URI)
  const [info, setInfo] = useState<{ mime: string; size: number; filename: string } | null>(null)
  const [error, setError] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewDims, setPreviewDims] = useState<{ width: number; height: number } | null>(null)
  const [previewError, setPreviewError] = useState(false)
  const bytesRef = useRef<Uint8Array | null>(null)
  const previewUrlRef = useRef<string | null>(null)

  const clearPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current)
      previewUrlRef.current = null
    }
    setPreviewUrl('')
    setPreviewDims(null)
    setPreviewError(false)
  }

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  const updateInput = (value: string) => {
    setInput(value)
    setInfo(null)
    setError('')
    bytesRef.current = null
    clearPreview()
  }

  const parse = () => {
    setError('')
    setInfo(null)
    bytesRef.current = null
    clearPreview()
    const trimmed = input.trim()
    if (isBlank(trimmed)) {
      setError('请输入 Data URI')
      return
    }
    if (trimmed.length > MAX_DATA_URI_LENGTH) {
      setError('Data URI 过大，请控制在 10MB 以内')
      return
    }
    if (!trimmed.startsWith('data:')) {
      setError('无效的 Data URI，需以 data: 开头')
      return
    }
    try {
      const match = trimmed.match(/^data:([^,]*),(.*)$/s)
      if (!match) throw new Error('格式无效')
      const meta = match[1]
      const data = match[2]
      const metaParts = meta.split(';')
      const mime = metaParts[0]?.trim().toLowerCase() || 'application/octet-stream'
      const isBase64 = metaParts.slice(1).some((part) => part.trim().toLowerCase() === 'base64')
      let bytes: Uint8Array
      if (isBase64) {
        const cleaned = data.replace(/\s/g, '')
        if (cleaned && !BASE64_RE.test(cleaned)) throw new Error('Base64 数据格式无效')
        const binary = atob(cleaned)
        bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
      } else {
        bytes = new TextEncoder().encode(decodeURIComponent(data))
      }
      const ext = mime.split('/')[1]?.split('+')[0] || 'bin'
      setInfo({ mime, size: bytes.length, filename: `download.${ext}` })
      bytesRef.current = bytes
      if (mime.toLowerCase().startsWith('image/') && bytes.length > 0) {
        const url = URL.createObjectURL(
          new Blob([Uint8Array.from(bytes)], { type: mime }),
        )
        previewUrlRef.current = url
        setPreviewUrl(url)
      }
    } catch {
      setError('Data URI 解析失败')
    }
  }

  const download = () => {
    if (!info || !bytesRef.current) return
    downloadBlob(
      new Blob([Uint8Array.from(bytesRef.current)], { type: info.mime }),
      info.filename,
    )
  }

  return (
    <ToolPanel className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ExampleButton onClick={() => updateInput(EXAMPLE_DATA_URI)} />
        <Button variant="primary" onClick={parse}>
          解析
        </Button>
        <Button onClick={download} disabled={!info}>
          下载文件
        </Button>
      </div>

      <ToolSection label="Data URI">
        <TextArea
          value={input}
          onChange={updateInput}
          rows={6}
          placeholder="data:text/plain;charset=utf-8,Hello"
        />
      </ToolSection>

      {error && <Alert type="error">{error}</Alert>}

      {info && (
        <div className="grid gap-2 rounded-lg bg-[var(--bg-muted)] p-4 text-sm sm:grid-cols-3">
          <div><span className="text-[var(--text-muted)]">MIME：</span>{info.mime}</div>
          <div><span className="text-[var(--text-muted)]">大小：</span>{info.size} bytes</div>
          <div><span className="text-[var(--text-muted)]">文件名：</span>{info.filename}</div>
        </div>
      )}

      {previewUrl && (
        <ToolSection label="图片预览">
          <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)]">
            <div className="image-preview-bg flex min-h-44 items-center justify-center p-4">
              {previewError ? (
                <span className="text-xs text-[var(--text-muted)]">
                  图片无法预览，请检查 Data URI 内容
                </span>
              ) : (
                <img
                  src={previewUrl}
                  alt="Data URI 图片预览"
                  className="max-h-[420px] max-w-full rounded-md object-contain shadow-sm"
                  onLoad={(e) => {
                    const { naturalWidth, naturalHeight } = e.currentTarget
                    if (naturalWidth > 0 && naturalHeight > 0) {
                      setPreviewDims({ width: naturalWidth, height: naturalHeight })
                    }
                  }}
                  onError={() => setPreviewError(true)}
                />
              )}
            </div>
            {previewDims && !previewError && (
              <div className="border-t border-[var(--border)] px-3 py-2 text-xs text-[var(--text-muted)]">
                尺寸：{previewDims.width} × {previewDims.height} px
              </div>
            )}
          </div>
        </ToolSection>
      )}
    </ToolPanel>
  )
}
