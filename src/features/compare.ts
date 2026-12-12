import { computeDiff, splitLines } from '@/utils/diff'
import { sortedJson } from './transform'
import type { DiffResult, DiffRow } from '@/types/diff'
export const filters = {
  'ignore spaces': false,
  'ignore case': false,
  'skip blanks': false,
  'sort JSON keys': false,
}
type Filters = typeof filters
function normalize(input: string, options: Filters) {
  let text = options['sort JSON keys'] ? sortedJson(input) : input
  if (options['ignore case']) text = text.toLowerCase()
  if (options['ignore spaces'])
    text = text
      .split('\n')
      .map((s) => s.trim().replace(/\s+/g, ' '))
      .join('\n')
  if (options['skip blanks'])
    text = text
      .split('\n')
      .filter((line) => line.trim())
      .join('\n')
  return text
}
export function compare(a: string, b: string, options: Filters) {
  const result = computeDiff(normalize(a, options), normalize(b, options))
  const removed = new Map<string, number[]>()
  const changes: number[] = []
  const moved: number[] = []
  result.rows.forEach((r, i) => {
    if (r.type !== 'equal') changes.push(i)
    if (r.type === 'remove' && r.left.text.trim()) {
      const indices = removed.get(r.left.text) ?? []
      indices.push(i)
      removed.set(r.left.text, indices)
    }
  })
  result.rows.forEach((r, i) => {
    if (r.type === 'add') {
      const j = removed.get(r.right.text)?.pop()
      if (j !== undefined) moved.push(i, j)
    }
  })
  return { ...result, changes, moved }
}
export type Comparison = DiffResult & { changes: number[]; moved: number[] }
export function mergeLine(rows: DiffRow[], index: number, target: string, toLeft: boolean) {
  const row = rows[index]!
  const side = toLeft ? 'left' : 'right'
  const source = toLeft
    ? 'right' in row
      ? row.right.text
      : undefined
    : 'left' in row
      ? row.left.text
      : undefined
  const lines = splitLines(target)
  const position = rows.slice(0, index).reduce((n, r) => n + Number(side in r), 0)
  lines.splice(position, Number(side in row), ...(source === undefined ? [] : [source]))
  return lines.join('\n') + (lines.length && target.endsWith('\n') ? '\n' : '')
}
