/**
 * CSS / JS 轻量格式化与压缩（本地启发式，非完整 AST）
 */

function stripCssComments(input: string): string {
  return input.replace(/\/\*[\s\S]*?\*\//g, '')
}

const REGEX_ALLOWED_WORDS = new Set([
  'return', 'throw', 'case', 'delete', 'void', 'typeof', 'instanceof', 'in', 'of',
  'new', 'yield', 'await', 'else', 'do',
])

/** 根据已输出内容判断 `/` 是否可能开始一个正则字面量（否则是除号） */
function canStartRegex(out: string): boolean {
  const trimmed = out.replace(/\s+$/, '')
  if (!trimmed) return true
  const last = trimmed.at(-1)!
  if (/[A-Za-z0-9_$]/.test(last)) {
    const word = trimmed.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)?.[0] ?? ''
    return REGEX_ALLOWED_WORDS.has(word)
  }
  if (last === ')' || last === ']' || last === '}' || last === '"' || last === "'" || last === '`') {
    return false
  }
  return /[([{,;:=!?&|+\-*%^~<>]/.test(last)
}

/** 扫描正则字面量，返回结束位置；非法/未闭合返回 -1 */
function scanRegexLiteral(input: string, start: number): number {
  let i = start + 1
  let inClass = false
  while (i < input.length) {
    const ch = input[i]!
    if (ch === '\\') {
      i += 2
      continue
    }
    if (ch === '\n' || ch === '\r') return -1
    if (inClass) {
      if (ch === ']') inClass = false
      i++
      continue
    }
    if (ch === '[') {
      inClass = true
      i++
      continue
    }
    if (ch === '/') {
      i++
      while (i < input.length && /[a-z]/i.test(input[i]!)) i++
      return i
    }
    i++
  }
  return -1
}

function stripJsComments(input: string): string {
  let out = ''
  let i = 0
  let inSingle = false
  let inDouble = false
  let inTemplate = false
  let inLineComment = false
  let inBlockComment = false

  while (i < input.length) {
    const ch = input[i]!
    const next = input[i + 1]

    if (inLineComment) {
      if (ch === '\n') {
        inLineComment = false
        out += ch
      }
      i++
      continue
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false
        i += 2
        continue
      }
      i++
      continue
    }

    if (!inSingle && !inDouble && !inTemplate) {
      if (ch === '/' && next === '/') {
        inLineComment = true
        i += 2
        continue
      }
      if (ch === '/' && next === '*') {
        inBlockComment = true
        i += 2
        continue
      }
      if (ch === '/' && canStartRegex(out)) {
        const end = scanRegexLiteral(input, i)
        if (end > 0) {
          out += input.slice(i, end)
          i = end
          continue
        }
      }
    }

    if (ch === "'" && !inDouble && !inTemplate) {
      inSingle = !inSingle
      out += ch
      i++
      continue
    }
    if (ch === '"' && !inSingle && !inTemplate) {
      inDouble = !inDouble
      out += ch
      i++
      continue
    }
    if (ch === '`' && !inSingle && !inDouble) {
      inTemplate = !inTemplate
      out += ch
      i++
      continue
    }

    if ((inSingle || inDouble || inTemplate) && ch === '\\') {
      out += ch + (next ?? '')
      i += 2
      continue
    }

    out += ch
    i++
  }
  return out
}

/** 格式化 CSS：大括号与分号换行缩进 */
export function formatCss(input: string, indentSize = 2): string {
  const indent = ' '.repeat(indentSize)
  const src = stripCssComments(input).replace(/\s+/g, ' ').trim()
  if (!src) return ''

  let out = ''
  let depth = 0
  let i = 0
  while (i < src.length) {
    const ch = src[i]!
    if (ch === '{') {
      out = out.trimEnd() + ' {\n'
      depth++
      out += indent.repeat(depth)
      i++
      continue
    }
    if (ch === '}') {
      depth = Math.max(0, depth - 1)
      out = out.trimEnd() + '\n' + indent.repeat(depth) + '}\n' + indent.repeat(depth)
      i++
      continue
    }
    if (ch === ';') {
      out += ';\n' + indent.repeat(depth)
      i++
      continue
    }
    out += ch
    i++
  }
  return out
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l, idx, arr) => l !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n')
    .trim()
}

/** 压缩 CSS */
export function minifyCss(input: string): string {
  return stripCssComments(input)
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~+])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim()
}

/** 格式化 JS：按括号/花括号启发式缩进 */
export function formatJs(input: string, indentSize = 2): string {
  const indent = ' '.repeat(indentSize)
  const src = stripJsComments(input)
  if (!src.trim()) return ''

  let out = ''
  let depth = 0
  let i = 0
  let inSingle = false
  let inDouble = false
  let inTemplate = false

  const newline = () => {
    out = out.trimEnd() + '\n' + indent.repeat(Math.max(0, depth))
  }

  while (i < src.length) {
    const ch = src[i]!
    const next = src[i + 1]

    if ((inSingle || inDouble || inTemplate) && ch === '\\') {
      out += ch + (next ?? '')
      i += 2
      continue
    }
    if (ch === "'" && !inDouble && !inTemplate) {
      inSingle = !inSingle
      out += ch
      i++
      continue
    }
    if (ch === '"' && !inSingle && !inTemplate) {
      inDouble = !inDouble
      out += ch
      i++
      continue
    }
    if (ch === '`' && !inSingle && !inDouble) {
      inTemplate = !inTemplate
      out += ch
      i++
      continue
    }
    if (inSingle || inDouble || inTemplate) {
      out += ch
      i++
      continue
    }

    if (ch === '/' && canStartRegex(out)) {
      const end = scanRegexLiteral(src, i)
      if (end > 0) {
        out += src.slice(i, end)
        i = end
        continue
      }
    }

    if (ch === '{') {
      out += ' {'
      depth++
      newline()
      i++
      continue
    }
    if (ch === '}') {
      depth = Math.max(0, depth - 1)
      newline()
      out = out.trimEnd()
      // 回退到正确缩进行
      const lines = out.split('\n')
      lines[lines.length - 1] = indent.repeat(depth) + '}'
      out = lines.join('\n')
      if (next === ';' || next === ',') {
        out += next
        i += 2
        newline()
        continue
      }
      newline()
      i++
      continue
    }
    if (ch === ';') {
      out += ';'
      newline()
      i++
      continue
    }
    if (ch === '\n' || ch === '\r') {
      const word = out.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)?.[0] ?? ''
      if (['return', 'throw', 'break', 'continue', 'yield'].includes(word)) newline()
      i++
      continue
    }
    if (/\s/.test(ch)) {
      if (!out.endsWith(' ') && !out.endsWith('\n') && out !== '') out += ' '
      i++
      continue
    }
    out += ch
    i++
  }

  return out
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l, idx, arr) => !(l === '' && arr[idx - 1] === ''))
    .join('\n')
    .trim()
}

const RESTRICTED_NEWLINE_WORDS = new Set(['return', 'throw', 'break', 'continue', 'yield'])

function needsSpaceBetween(prev: string, next: string): boolean {
  if (!prev) return false
  if (/[A-Za-z0-9_$]/.test(prev) && /[A-Za-z0-9_$]/.test(next)) return true
  // 1 .toString() 不能压成 1.toString()
  if (/[0-9]/.test(prev) && next === '.') return true
  if ((prev === '+' && next === '+') || (prev === '-' && next === '-')) return true
  if (prev === '/' && (next === '/' || next === '*')) return true
  if (prev === '?' && next === '.') return true
  return false
}

/** 压缩 JS（去注释与多余空白，保留字符串、正则与 ASI 语义） */
export function minifyJs(input: string): string {
  const src = stripJsComments(input)
  let out = ''
  let i = 0
  let inSingle = false
  let inDouble = false
  let inTemplate = false

  while (i < src.length) {
    const ch = src[i]!
    const next = src[i + 1]

    if ((inSingle || inDouble || inTemplate) && ch === '\\') {
      out += ch + (next ?? '')
      i += 2
      continue
    }
    if (ch === "'" && !inDouble && !inTemplate) {
      inSingle = !inSingle
      out += ch
      i++
      continue
    }
    if (ch === '"' && !inSingle && !inTemplate) {
      inDouble = !inDouble
      out += ch
      i++
      continue
    }
    if (ch === '`' && !inSingle && !inDouble) {
      inTemplate = !inTemplate
      out += ch
      i++
      continue
    }
    if (inSingle || inDouble || inTemplate) {
      out += ch
      i++
      continue
    }

    if (ch === '/' && canStartRegex(out)) {
      const end = scanRegexLiteral(src, i)
      if (end > 0) {
        out += src.slice(i, end)
        i = end
        continue
      }
    }

    if (/\s/.test(ch)) {
      let hasNewline = false
      while (i < src.length && /\s/.test(src[i]!)) {
        if (src[i] === '\n' || src[i] === '\r') hasNewline = true
        i++
      }
      if (i >= src.length) break
      const nextCh = src[i]!
      const prev = out.at(-1) ?? ''
      const word = out.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)?.[0] ?? ''
      if (hasNewline && RESTRICTED_NEWLINE_WORDS.has(word)) {
        out += '\n'
      } else if (needsSpaceBetween(prev, nextCh)) {
        out += ' '
      }
      continue
    }
    out += ch
    i++
  }
  return out.trim()
}
