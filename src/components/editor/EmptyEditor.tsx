import { route } from '@/features/route'
import { openTools } from '@/features/actions'
import { Kbd } from '@/components/ui/Kbd'
import { GitDiffIcon } from '@/components/ui/icons'
import { flushInput } from '@/hooks/useEditorContent'
import { selectEditorCount, useEditorsStore } from '@/store/editors.store'
import { useUiStore } from '@/store/ui.store'

export function EmptyEditor({ id }: { id: string }) {
  const count = useEditorsStore(selectEditorCount)
  if (count !== 1) return null

  function tryCompare() {
    flushInput(id)
    const editors = useEditorsStore.getState()
    if (editors.order.length !== 1 || editors.editors[id]?.content !== '') return
    const second = editors.addEditor({
      title: 'revision',
      content:
        'A weekend in Kyoto\n\nFriday   Night train\nSaturday Arashiyama bamboo grove\nSunday   Tea ceremony',
    })
    if (!second) return
    editors.replaceContent(id, 'A weekend in Kyoto\n\nFriday   Night train\nSaturday Fish market')
    const ui = useUiStore.getState()
    ui.setCompare(id, second)
    ui.setCompareOpen(true)
  }

  return (
    <div className="empty-editor">
      <div className="keybed" aria-hidden="true">
        {Array.from('type', (letter) => (
          <span className="keycap" key={letter}>
            <b>{letter}</b>
          </span>
        ))}
      </div>
      <p className="text-xl font-bold tracking-tight sm:text-2xl">{route?.[0] ?? 'type or paste here'}</p>
      <p className="mt-2 text-xs text-muted sm:text-sm">format, compare, and copy text locally.</p>
      <div className="mt-6 flex items-center gap-2 text-xs">
        <button type="button" onClick={() => useUiStore.getState().setPaletteOpen(true)}>
          commands <Kbd keys="mod+k" />
        </button>
        {route && route[1] !== 'compare' ? (
          <button
            onClick={() => {
              flushInput(id)
              const s = useEditorsStore.getState()
              if (!s.editors[id]?.content) s.replaceContent(id, route![2]!)
              openTools()
            }}
          >
            try example
          </button>
        ) : (
          <button type="button" onClick={tryCompare}>
            <GitDiffIcon size={16} aria-hidden />
            try a diff
          </button>
        )}
      </div>
    </div>
  )
}
