import { getFormat } from '@/constants/formats'
import { base64Decode } from '@/utils/text/encode'
export const recipes = [
  'json pretty',
  'json minify',
  'json validate',
  'json sort keys',
  'jwt decode',
  'base64 decode',
  'base64 encode',
  'url parse',
  'url decode',
  'url parameters',
  'sql format',
  'sql compact',
  'csv table',
  'csv to json',
  'timestamp',
  'markdown preview',
  'markdown html',
  'uuid validate',
  'dedupe lines',
  'filter logs',
  'extract matches',
  'highlight matches',
  'replace all',
] as const
export type Recipe = (typeof recipes)[number]
export const defaults = { pattern: '', replacement: '', regex: false, exact: false }
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
export function detect(text: string): Recipe | undefined {
  const s = text.slice(0, 2048).trim()
  if (/^[{[]/.test(s)) return 'json pretty'
  if (/^eyJ[\w-]+\.[\w-]+\./.test(s)) return 'jwt decode'
  if (/^https?:\/\//i.test(s)) return 'url parse'
  if (/^(select|insert|delete|update|with|create)\s/i.test(s)) return 'sql format'
  if (/^\d{10}(\d{3})?$/.test(s)) return 'timestamp'
  if (uuid.test(s.split('\n')[0]!)) return 'uuid validate'
  if (/^#{1,6} |^\x60{3}/m.test(s)) return 'markdown preview'
  if (/\b(?:ERROR|WARN|INFO|DEBUG)\b/.test(s)) return 'filter logs'
  if (/^[^\n]*,[^\n]*\n[^\n]*,/.test(s)) return 'csv table'
  if (/%[0-9A-F]{2}/i.test(s)) return 'url decode'
  if (/^[a-zA-Z0-9+/_-]{12,}={0,2}$/.test(s) && s.length % 4 === 0) return 'base64 decode'
}
export function sortedJson(input: string) {
  return JSON.stringify(
    JSON.parse(input),
    (_, v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]]),
          )
        : v,
    2,
  )
}
export type Output = {
  text: string
  count?: number
  rows?: string[][]
  html?: boolean
  readOnly?: boolean
  spans?: [number, number][]
}
function search(input: string, op: string, q: typeof defaults): Output {
  if (!q.pattern) throw Error('enter text or a pattern')
  const escaped = q.pattern.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&')
  const re = new RegExp(q.regex ? q.pattern : escaped, 'gu' + (q.exact ? '' : 'i'))
  let count = 0
  const spans: [number, number][] = []
  const matches: string[] = []
  for (const m of input.matchAll(re)) {
    count++
    if (op === 'extract matches') matches.push(m[0])
    if (spans.length < 500 && m.index < 12000) spans.push([m.index, m.index + m[0].length])
    if (count > 250000) throw Error('too many matches. narrow your search.')
  }
  if (op === 'extract matches') return { text: matches.join('\n'), count }
  if (op === 'filter logs') {
    const test = new RegExp(re.source, q.exact ? 'u' : 'iu')
    return {
      text: input
        .split('\n')
        .filter((line) => test.test(line))
        .join('\n'),
      count,
    }
  }
  if (op === 'replace all') {
    if (count * q.replacement.length > 25000000 || (/\$['\x60]/.test(q.replacement) && q.regex))
      throw Error('replacement would expand too much')
    return {
      text: q.regex ? input.replace(re, q.replacement) : input.replace(re, () => q.replacement),
      count,
    }
  }
  return { text: input, spans, count, readOnly: true }
}
export async function transform(input: string, op: string, q = defaults): Promise<Output> {
  const format = getFormat(op.replaceAll(' ', '-'))
  if (format) return { text: format.fn(input) }
  switch (op) {
    case 'json sort keys':
      return { text: sortedJson(input) }
    case 'json validate':
      JSON.parse(input)
      return { text: 'valid JSON', readOnly: true }
    case 'jwt decode': {
      const parts = input.trim().split('.')
      if (parts.length !== 3) throw Error('expected a three-part JWT')
      return {
        text: JSON.stringify(
          { header: JSON.parse(base64Decode(parts[0]!)), payload: JSON.parse(base64Decode(parts[1]!)) },
          null,
          2,
        ),
      }
    }
    case 'timestamp': {
      const n = input.trim()
      if (!/^-?\d{1,13}$/.test(n)) throw Error('enter Unix seconds or milliseconds')
      return { text: new Date(Number(n) * (n.replace('-', '').length <= 10 ? 1000 : 1)).toISOString() }
    }
    case 'uuid validate':
      return {
        text: input
          .trim()
          .split(/\r?\n/)
          .map((line) => (uuid.test(line) ? 'valid' : 'invalid') + '  ' + line)
          .join('\n'),
        readOnly: true,
      }
    case 'url parse':
    case 'url parameters': {
      const url = new URL(input)
      const parameters = Array.from(url.searchParams)
      return {
        text: JSON.stringify(
          op === 'url parse'
            ? { protocol: url.protocol, host: url.host, path: url.pathname, parameters, hash: url.hash }
            : parameters,
          null,
          2,
        ),
      }
    }
    case 'sql format':
    case 'sql compact': {
      const { format } = await import('sql-formatter')
      const text = format(input, { language: 'sql', keywordCase: 'upper' })
      if (op === 'sql format') return { text }
      if (/--|\/\*|[$\x60[\]\\]/.test(input))
        throw Error('compact supports simple ANSI queries without comments')
      return { text: text.replace(/'(?:''|[^'])*'|"(?:""|[^"])*"|\s+/g, (s) => (s.trim() ? s : ' ')).trim() }
    }
    case 'csv table':
    case 'csv to json': {
      const { default: papa } = await import('papaparse')
      const parsed = papa.parse<string[]>(input, { skipEmptyLines: true })
      if (parsed.errors.length) throw Error(parsed.errors[0]!.message)
      const [header, ...rows] = parsed.data
      if (
        !header ||
        new Set(header).size !== header.length ||
        rows.some((row) => row.length !== header.length)
      )
        throw Error('use unique headers and equal column counts')
      if (op === 'csv table')
        return { rows: parsed.data.slice(0, 101).map((row) => row.slice(0, 40)), text: input, readOnly: true }
      return {
        text: JSON.stringify(
          rows.map((row) => Object.fromEntries(header.map((h, i) => [h, row[i]]))),
          null,
          2,
        ),
      }
    }
    case 'markdown html':
    case 'markdown preview': {
      const { marked } = await import('marked')
      const renderer = new marked.Renderer()
      renderer.html = () => ''
      renderer.image = ({ text }) => text
      return {
        text: await marked.parse(input, { renderer }),
        html: true,
        readOnly: op === 'markdown preview',
      }
    }
    default:
      return search(input, op, q)
  }
}
