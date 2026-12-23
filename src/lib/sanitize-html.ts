/** Markdown / HTML 预览消毒，移除危险标签与属性 */

const BLOCKED_TAGS = new Set([
  'script',
  'iframe',
  'object',
  'embed',
  'form',
  'style',
  'meta',
  'link',
  'base',
  'svg',
  'math',
  'video',
  'audio',
  'frame',
  'frameset',
])

const UNSAFE_ATTR_PREFIXES = ['on']
const URL_ATTRS = new Set(['href', 'src', 'xlink:href', 'srcset', 'poster', 'background', 'formaction'])
/** style 内嵌 CSS 注入特征 */
const UNSAFE_STYLE_RE =
  /javascript:|vbscript:|data:|expression\s*\(|@import|behavior\s*:|-moz-binding/i

const SAFE_URL_SCHEMES = new Set(['http', 'https', 'mailto', 'tel'])

function stripControlAndWhitespace(value: string): string {
  let out = ''
  for (const ch of value) {
    const code = ch.charCodeAt(0)
    if (code <= 0x20 || (code >= 0x7f && code <= 0x9f)) continue
    out += ch
  }
  return out
}

function isUnsafeUrl(value: string): boolean {
  // 去除所有 ASCII 控制字符/空白：浏览器解析 URL 时会忽略它们（如 java\tscript:）
  const normalized = stripControlAndWhitespace(value).toLowerCase()
  const scheme = normalized.match(/^([a-z][a-z0-9+.-]*):/)?.[1]
  if (!scheme) return false
  return !SAFE_URL_SCHEMES.has(scheme)
}

function isUnsafeStyle(value: string): boolean {
  return UNSAFE_STYLE_RE.test(value)
}

function isUnsafeAttribute(name: string, value: string): boolean {
  const lowerName = name.toLowerCase()
  if (UNSAFE_ATTR_PREFIXES.some((p) => lowerName.startsWith(p))) return true
  if (lowerName === 'style') return isUnsafeStyle(value)

  if (lowerName === 'srcset') {
    return value.split(',').some((part) => {
      const url = part.trim().split(/\s+/)[0]
      return url ? isUnsafeUrl(url) : false
    })
  }

  if (URL_ATTRS.has(lowerName)) return isUnsafeUrl(value)

  return isUnsafeUrl(value)
}

export function sanitizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('*').forEach((el) => {
    if (BLOCKED_TAGS.has(el.tagName.toLowerCase())) {
      el.remove()
      return
    }
    for (const attr of [...el.attributes]) {
      if (isUnsafeAttribute(attr.name, attr.value)) {
        el.removeAttribute(attr.name)
      }
    }
  })
  return doc.body.innerHTML
}
