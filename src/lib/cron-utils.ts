/**
 * Cron 表达式解析与生成（标准 5 字段：分 时 日 月 周）
 * 下次执行时间通过逐分钟枚举计算，适合预览而非高精度调度
 */
const FIELD_RANGES = [
  { name: '分', min: 0, max: 59 },
  { name: '时', min: 0, max: 23 },
  { name: '日', min: 1, max: 31 },
  { name: '月', min: 1, max: 12 },
  { name: '周', min: 0, max: 7 },
]

function checkFieldValue(
  raw: string,
  min: number,
  max: number,
  name: string,
): string | null {
  if (!/^\d+$/.test(raw)) return `${name}字段格式无效: ${raw}`
  const n = parseInt(raw, 10)
  if (n < min || n > max) {
    return `${name}字段值 ${raw} 超出范围 [${min}-${max}]`
  }
  return null
}

/** 解析单字段为允许值集合；语法错误返回错误信息 */
function parseCronField(
  field: string,
  min: number,
  max: number,
  name: string,
): Set<number> | string {
  const isDow = name === '周'
  const rangeMax = isDow ? 7 : max
  const normalize = (value: number) => (isDow && value === 7 ? 0 : value)

  if (field === '?' || field === '*') {
    const values = new Set<number>()
    const end = isDow ? 6 : max
    for (let v = min; v <= end; v++) values.add(v)
    return values
  }

  if (!field) return `${name}字段格式无效: ${field}`

  const values = new Set<number>()
  for (const item of field.split(',')) {
    const match = item.match(/^(\*|\d+|\d+-\d+)(?:\/(\d+))?$/)
    if (!match) return `${name}字段格式无效: ${item}`

    const base = match[1]
    const step = match[2] === undefined ? 1 : parseInt(match[2], 10)
    if (!Number.isInteger(step) || step < 1) return `${name}字段步长无效: ${item}`

    let start: number
    let end: number

    if (base === '*') {
      start = min
      end = isDow ? 6 : max
    } else if (base.includes('-')) {
      const [aRaw, bRaw] = base.split('-')
      const errA = checkFieldValue(aRaw, min, rangeMax, name)
      if (errA) return errA
      const errB = checkFieldValue(bRaw, min, rangeMax, name)
      if (errB) return errB
      const a = parseInt(aRaw, 10)
      const b = parseInt(bRaw, 10)
      if (a > b) return `${name}字段范围无效: ${item}`
      start = a
      end = b
    } else {
      const err = checkFieldValue(base, min, rangeMax, name)
      if (err) return err
      const n = parseInt(base, 10)
      start = n
      end = n
    }

    for (let v = start; v <= end; v += step) {
      values.add(normalize(v))
    }
  }
  return values
}

function validateCronField(field: string, min: number, max: number, name: string): string | null {
  if (field === '?') {
    if (name !== '日' && name !== '周') return `${name}字段不支持 ?，仅日/周字段可用`
    return null
  }
  const parsed = parseCronField(field, min, max, name)
  return typeof parsed === 'string' ? parsed : null
}

export function validateCron(expr: string): string | null {
  const parts = expr.trim().split(/\s+/)
  if (parts.length !== 5) return 'Cron 表达式需要 5 个字段：分 时 日 月 周'
  for (let i = 0; i < 5; i++) {
    const { min, max, name } = FIELD_RANGES[i]
    const field = parts[i]
    if (!/^[\d*,/?-]+$/.test(field)) return `${name}字段格式无效: ${field}`
    const err = validateCronField(field, min, max, name)
    if (err) return err
  }
  if (parts[2] === '?' && parts[4] === '?') {
    return '日字段与周字段不能同时为 ?'
  }
  return null
}

export function describeCron(expr: string): string {
  const err = validateCron(expr)
  if (err) return err
  const [min, hour, day, month, dow] = expr.trim().split(/\s+/)
  const parts: string[] = []
  if (min === '0' && hour === '0' && day === '*' && month === '*' && dow === '*')
    return '每天 00:00 执行'
  if (min.startsWith('*/')) parts.push(`每 ${min.slice(2)} 分钟`)
  else if (min !== '*') parts.push(`第 ${min} 分钟`)
  if (hour !== '*') parts.push(`${hour} 时`)
  if (day !== '*') parts.push(`${day} 日`)
  if (month !== '*') parts.push(`${month} 月`)
  if (dow !== '*' && dow !== '?') parts.push(`周 ${dow}`)
  return parts.length ? parts.join('，') + ' 执行' : '每分钟执行'
}

export interface CronNextRunsResult {
  runs: Date[]
  incomplete: boolean
}

export function getNextCronRuns(expr: string, count = 5): CronNextRunsResult | string {
  const err = validateCron(expr)
  if (err) return err
  const parts = expr.trim().split(/\s+/)
  const fields = FIELD_RANGES.map(({ min, max, name }, i) => {
    const parsed = parseCronField(parts[i], min, max, name)
    if (typeof parsed === 'string') throw new Error(parsed)
    return parsed
  })
  const [minutes, hours, days, months, dows] = fields
  const domWildcard = parts[2] === '*' || parts[2] === '?'
  const dowWildcard = parts[4] === '*' || parts[4] === '?'

  const results: Date[] = []
  const cursor = new Date()
  cursor.setSeconds(0, 0)
  cursor.setMinutes(cursor.getMinutes() + 1)

  let guard = 0
  while (results.length < count && guard < 525600) {
    guard++
    const m = cursor.getMinutes()
    const h = cursor.getHours()
    const d = cursor.getDate()
    const mo = cursor.getMonth() + 1
    const dow = cursor.getDay()

    const domMatch = days.has(d)
    const dowMatch = dows.has(dow)
    // 日字段与周字段均指定时为 OR 语义（标准 cron）
    const dayMatch =
      domWildcard && dowWildcard
        ? true
        : domWildcard
          ? dowMatch
          : dowWildcard
            ? domMatch
            : domMatch || dowMatch

    if (minutes.has(m) && hours.has(h) && months.has(mo) && dayMatch) {
      results.push(new Date(cursor))
    }
    cursor.setMinutes(cursor.getMinutes() + 1)
  }
  return { runs: results, incomplete: results.length < count }
}

export const CRON_PRESETS = [
  { label: '每分钟', value: '* * * * *' },
  { label: '每小时', value: '0 * * * *' },
  { label: '每天 0 点', value: '0 0 * * *' },
  { label: '每天 9 点', value: '0 9 * * *' },
  { label: '每周一 9 点', value: '0 9 * * 1' },
  { label: '每月 1 日 0 点', value: '0 0 1 * *' },
]
