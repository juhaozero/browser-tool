import { describe, expect, it } from 'vitest'
import { formatSql } from '@/lib/sql-format'
import { sanitizeHtml } from '@/lib/sanitize-html'
import { getNextCronRuns, validateCron } from '@/lib/cron-utils'
import { curlToGo, parseCurl } from '@/lib/curl-parser'
import { buildShieldsBadgeUrl, shieldsEncode } from '@/lib/github-badge'
import { calculateBmi } from '@/lib/body-metrics'
import { formatJs, minifyJs } from '@/lib/code-format'
import { formatMarkup } from '@/lib/markup-format'
import { getRelatedToolIds } from '@/data/related-tools'
import { parseUrl } from '@/lib/url-parse'
import { toCamelCase, toPascalCase } from '@/lib/utils'
import { dedupeLines } from '@/lib/text-dedupe'

describe('audit fixes', () => {
  it('handles backtick identifiers and LEFT OUTER JOIN in SQL formatter', () => {
    const sql = formatSql('select `id` from `users` left outer join posts on users.id = posts.user_id')
    expect(sql).toContain('`id`')
    expect(sql).toContain('`users`')
    expect(sql).toContain('LEFT OUTER JOIN')
    expect(sql).not.toContain('JOIN OUTER')
  })

  it('blocks control-character obfuscated javascript URLs', () => {
    const out = sanitizeHtml('<a href="java&#9;script:alert(1)">x</a><a href="https://example.com">ok</a>')
    expect(out.toLowerCase()).not.toContain('script:')
    expect(out).toContain('href="https://example.com"')
  })

  it('parses cron ranges, steps and rejects malformed fields', () => {
    expect(validateCron('1-2-3 * * * *')).not.toBeNull()
    expect(validateCron('1/2/3 * * * *')).not.toBeNull()
    expect(validateCron('1-5/2 * * * *')).toBeNull()

    const step = getNextCronRuns('1-5/2 * * * *', 10)
    expect(typeof step).not.toBe('string')
    if (typeof step === 'string') return
    for (const run of step.runs) {
      expect([1, 3, 5]).toContain(run.getMinutes())
    }

    const weekdays = getNextCronRuns('0 9 * * 5-7', 6)
    expect(typeof weekdays).not.toBe('string')
    if (typeof weekdays === 'string') return
    expect(new Set(weekdays.runs.map((d) => d.getDay()))).toEqual(new Set([0, 5, 6]))
  })

  it('parses attached curl quotes and omits unused Go import', () => {
    const parsed = parseCurl(`curl -H'Content-Type: application/json' -d'{"a":1}' https://example.com`)
    expect(typeof parsed).not.toBe('string')
    if (typeof parsed === 'string') return
    expect(parsed.headers['Content-Type']).toBe('application/json')
    expect(parsed.body).toBe('{"a":1}')
    expect(parsed.method).toBe('POST')

    const quoted = parseCurl(`curl -d '{"q":"a\\"b"}' https://example.com`)
    expect(typeof quoted).not.toBe('string')
    if (typeof quoted === 'string') return
    expect(quoted.body).toBe('{"q":"a\\"b"}')

    const noBody = parseCurl('curl https://example.com')
    expect(typeof noBody).not.toBe('string')
    if (typeof noBody === 'string') return
    const go = curlToGo(noBody)
    expect(go).not.toContain('"strings"')
  })

  it('encodes reserved characters in shields badge segments', () => {
    expect(shieldsEncode('C#')).toBe('C%23')
    const url = buildShieldsBadgeUrl({
      label: 'C#',
      message: 'passing',
      color: 'brightgreen',
    })
    expect(url).not.toBeNull()
    if (!url) return
    expect(url).toContain('C%23')
    expect(new URL(url).hash).toBe('')
  })

  it('classifies BMI using the displayed rounded value', () => {
    const result = calculateBmi(73.38, 175)
    expect(result.bmi).toBe(24)
    expect(result.category.id).toBe('overweight')
  })

  it('preserves regex literals and ASI semantics in JS format/minify', () => {
    const source = 'const re = /https?:\\/\\//; // tail\nfunction f(){ return\n  x }'
    const formatted = formatJs(source)
    expect(formatted).toContain('/https?:\\/\\//')
    expect(formatted).not.toContain('tail')

    const minified = minifyJs('function f(){ return\n  x }\nconst s = 1 .toString(); const t = a + +b')
    expect(minified).toContain('return\nx')
    expect(minified).toContain('1 .toString()')
    expect(minified).toContain('a+ +b')
  })

  it('preserves XML doctype and mixed content', () => {
    const xml = '<?xml version="1.0"?><!DOCTYPE note SYSTEM "Note.dtd"><note><p>Hello <b>x</b>!</p></note>'
    const out = formatMarkup('xml', xml, 2)
    expect(out).toContain('<!DOCTYPE note SYSTEM "Note.dtd">')
    expect(out).toContain('<p>Hello <b>x</b>!</p>')
  })

  it('falls back to same-category related tools at runtime', () => {
    const related = getRelatedToolIds('image-stitch')
    expect(related.length).toBeGreaterThan(0)
    expect(related).not.toContain('image-stitch')
  })

  it('prepends https for protocol-less host:port URLs', () => {
    expect(parseUrl('localhost:3000').protocol).toBe('https:')
    expect(parseUrl('localhost:3000').host).toBe('localhost:3000')
    expect(parseUrl('example.com:8080/path').protocol).toBe('https:')
    expect(parseUrl('mailto:dev@example.com').protocol).toBe('mailto:')
  })

  it('strips trailing punctuation in camel/pascal case conversion', () => {
    expect(toCamelCase('hello world!')).toBe('helloWorld')
    expect(toCamelCase('--hello world--')).toBe('helloWorld')
    expect(toPascalCase('hello world!')).toBe('HelloWorld')
  })

  it('keeps dedupe total/unique/removed consistent when ignoring empty lines', () => {
    const result = dedupeLines('a\n\n\na', { ignoreEmpty: true })
    expect(result.output).toBe('a')
    expect(result.unique).toBe(1)
    expect(result.removed).toBe(1)
    expect(result.total).toBe(result.unique + result.removed)
  })
})
