import { useState, useMemo, useEffect } from 'react'
import { useEditorsStore } from '@/store/editors.store'
import { useSettingsStore } from '@/store/settings.store'
import { useUiStore } from '@/store/ui.store'
import { compare, filters, mergeLine, type Comparison } from '@/features/compare'
import { download } from '@/features/actions'
import { job } from '@/features/job'
import { cn } from '@/utils/cn'
import { type DiffMode } from '@/types/settings'
import { Dialog } from '@/components/ui/Dialog'
import { IconButton } from '@/components/ui/IconButton'
import { XIcon } from '@/components/ui/icons'
import { ComparePicker } from '@/components/compare/ComparePicker'
import { DiffView } from '@/components/compare/DiffView'

const MODES: { id: DiffMode; label: string }[] = [
  { id: 'split', label: 'split' },
  { id: 'unified', label: 'unified' },
]

/** The worker computes comparisons. The synchronous fallback is for environments without workers. */
export default function CompareView() {
  const order = useEditorsStore((s) => s.order)
  const activeId = useEditorsStore((s) => s.activeEditorId)
  const compareA = useUiStore((s) => s.compareA)
  const compareB = useUiStore((s) => s.compareB)
  const setCompare = useUiStore((s) => s.setCompare)
  const close = () => useUiStore.getState().setCompareOpen(false)
  const mode = useSettingsStore((s) => s.diffMode)
  const setMode = useSettingsStore((s) => s.setDiffMode)

  // defaults: a = active (or first), b = the next one that isn't a
  const aId = compareA && order.includes(compareA) ? compareA : (activeId ?? order[0] ?? '')
  const bId =
    compareB && order.includes(compareB) && compareB !== aId
      ? compareB
      : (order.find((id) => id !== aId) ?? '')

  const aText = useEditorsStore((s) => s.editors[aId]?.content ?? '')
  const bText = useEditorsStore((s) => s.editors[bId]?.content ?? '')
  const [options, setOptions] = useState(filters)
  const [cursor, setCursor] = useState(0)
  const [cancel, setCancel] = useState(false)
  const [patchError, setPatchError] = useState('')
  const params = useMemo(() => ({ a: aText, b: bText, options }), [aText, bText, options])
  const [done, setDone] = useState<{ params: typeof params; value?: Comparison; error?: string }>()
  const background = typeof Worker !== 'undefined'
  const sync = useMemo(
    () => (background ? undefined : compare(aText, bText, options)),
    [background, aText, bText, options],
  )
  useEffect(() => {
    if (!background || cancel) return
    const controller = new AbortController()
    void job<Comparison>(
      new Worker(new URL('../../features/compare.worker.ts', import.meta.url), { type: 'module' }),
      params,
      controller.signal,
      20000,
    )
      .then((value) => {
        if (!controller.signal.aborted) setDone({ params, value })
      })
      .catch((e) => {
        if (!controller.signal.aborted) setDone({ params, error: e.message })
      })
    return () => controller.abort()
  }, [params, background, cancel])
  const result = sync ?? (done?.params === params ? done.value : undefined)
  const total = result?.changes.length ?? 0
  const current = Math.min(cursor, Math.max(0, total - 1))
  const selected = result?.changes[current] ?? -1
  const move = (delta: number) => {
    if (total) setCursor((current + delta + total) % total)
  }
  const merge = (left: boolean) => {
    if (!result || selected < 0) return
    const s = useEditorsStore.getState()
    if (s.editors[aId]?.content !== aText || s.editors[bId]?.content !== bText) return
    s.replaceContent(left ? aId : bId, mergeLine(result.rows, selected, left ? aText : bText, left))
  }
  const filtered = Object.values(options).some(Boolean)
  const [patching, setPatching] = useState(false)
  const patch = async () => {
    setPatching(true)
    try {
      const content = await job<string>(
        new Worker(new URL('../../features/compare.worker.ts', import.meta.url), { type: 'module' }),
        { ...params, patch: true },
        new AbortController().signal,
      )
      download('changes.patch', content)
    } catch {
      setPatchError('could not create patch')
    } finally {
      setPatching(false)
    }
  }

  return (
    <Dialog
      open
      onClose={close}
      onKeyDown={(e) => {
        if (e.key === 'F7' || e.key === 'F8') {
          e.preventDefault()
          move(e.key === 'F7' ? -1 : 1)
        }
      }}
      label="compare editors"
      className="flex h-[90dvh] flex-col [--dialog-w:80rem]"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
        <h2 className="text-lg font-bold">compare</h2>
        <div className="min-w-0 flex-1 basis-72">
          <ComparePicker aId={aId} bId={bId} onChange={setCompare} />
        </div>
        <div
          role="radiogroup"
          aria-label="diff layout"
          className="flex h-8 items-center rounded-md bg-surface-2 p-0.5"
        >
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => setMode(m.id)}
              className={cn(
                'h-7 rounded px-2.5 text-xs font-bold transition-colors duration-150',
                mode === m.id ? 'bg-bg text-fg shadow-sm' : 'text-muted hover:text-fg',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="text-xs tabular-nums" aria-live="polite">
          <span className="font-bold">+{result?.added ?? 0}</span>{' '}
          <span className="font-bold">−{result?.removed ?? 0}</span>
        </p>
        <IconButton icon={XIcon} label="close" onClick={close} />
      </div>
      <div className="diff-actions max-h-[28dvh] shrink-0 overflow-y-auto">
        <details>
          <summary>options</summary>
          {(Object.keys(filters) as (keyof typeof filters)[]).map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={options[key]}
                onChange={() => {
                  setCursor(0)
                  setCancel(false)
                  setOptions({ ...options, [key]: !options[key] })
                }}
              />{' '}
              {key}
            </label>
          ))}
          {filtered && <p>normalized preview · merge disabled</p>}
        </details>
        <button disabled={!total} onClick={() => move(-1)}>
          previous
        </button>
        <span>
          {total ? current + 1 : 0}/{total}
        </span>
        <button disabled={!total} onClick={() => move(1)}>
          next
        </button>
        {result?.moved.length ? <span>{result.moved.length / 2} moved</span> : null}
        {!filtered && total > 0 && (
          <>
            <button onClick={() => merge(true)}>B → A</button>
            <button onClick={() => merge(false)}>A → B</button>
          </>
        )}
        <button disabled={patching} onClick={patch}>
          export patch
        </button>
        {patchError}
      </div>
      {result ? (
        <DiffView result={result} mode={mode} selected={selected} />
      ) : (
        <div className="p-4 text-sm">
          {cancel ? 'cancelled' : (done?.params === params && done.error) || 'comparing…'}{' '}
          <button onClick={() => setCancel(!cancel)}>{cancel ? 'retry' : 'cancel'}</button>
        </div>
      )}
    </Dialog>
  )
}
