import { useMemo, useRef, useState, useEffect } from 'react'
import type { DiffMode } from '@/types/settings'
import { toSplit, toUnified } from '@/utils/diff'
import { DiffLine } from './DiffLine'
import type { Comparison } from '@/features/compare'

export function DiffView({
  result,
  mode,
  selected,
}: {
  result: Comparison
  mode: DiffMode
  selected: number
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const [block, setBlock] = useState(0)
  const moved = useMemo(() => new Set(result.moved), [result])

  const indices = useMemo(
    () => (mode === 'unified' ? result.rows.flatMap((row, i) => (row.type === 'modify' ? [i, i] : [i])) : []),
    [mode, result],
  )
  const count = mode === 'split' ? result.rows.length : indices.length
  const virtual = count > 1200
  const start = virtual ? Math.min(Math.max(0, block * 32 - 32), Math.max(0, count - 160)) : 0
  const end = virtual ? Math.min(count, start + 160) : count
  // Only build display cells for the visible window. A modified row contributes two unified lines.
  const split = useMemo(
    () => (mode === 'split' ? toSplit(result.rows.slice(start, end)) : []),
    [mode, result, start, end],
  )
  const unified = useMemo(() => {
    if (mode !== 'unified') return []
    const from = indices[start] ?? 0
    const skip = start > 0 && indices[start - 1] === from ? 1 : 0
    return toUnified(result.rows.slice(from, (indices[end - 1] ?? 0) + 1)).slice(skip, skip + end - start)
  }, [indices, mode, result, start, end])
  useEffect(() => {
    const el = scroller.current
    if (!el || selected < 0) return
    const line = mode === 'split' ? selected : indices.indexOf(selected)
    if (virtual) el.scrollTop = Math.max(0, line * 24 - el.clientHeight / 2)
    else el.querySelector<HTMLElement>('[data-selected]')?.scrollIntoView?.({ block: 'nearest' })
  }, [mode, selected, indices, virtual])
  if (result.identical)
    return <p className="p-8 text-center text-sm text-muted">both editors have the same text</p>
  return (
    <div
      ref={scroller}
      className="min-h-0 flex-1 overflow-auto"
      data-testid="diff-view"
      data-mode={mode}
      onScroll={virtual ? (e) => setBlock(Math.floor(e.currentTarget.scrollTop / (24 * 32))) : undefined}
    >
      <div
        className={virtual ? 'compact-diff' : ''}
        style={{ paddingTop: start * 24, paddingBottom: (count - end) * 24 }}
      >
        {Array.from({ length: end - start }, (_, n) => {
          const i = n + start
          const index = indices[i] ?? i
          const row = split[n]
          return (
            <div
              key={i}
              data-selected={selected === index || undefined}
              title={moved.has(index) ? 'moved line' : undefined}
              className={
                'diff-row ' +
                (row ? 'grid grid-cols-2 [&>*:first-child]:border-r [&>*:first-child]:border-line ' : '') +
                (moved.has(index) ? 'border-l-4 border-accent' : '')
              }
            >
              {row ? (
                <>
                  <DiffLine line={row.left} side="left" />
                  <DiffLine line={row.right} side="right" />
                </>
              ) : (
                <DiffLine line={unified[n]} side="both" />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
