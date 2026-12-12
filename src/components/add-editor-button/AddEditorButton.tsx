import { selectEditorCount, useEditorsStore } from '@/store/editors.store'
import { useUiStore } from '@/store/ui.store'
import { MAX_EDITORS } from '@/constants/limits'
import { PlusIcon } from '@/components/ui/icons'
import { track } from '@/utils/analytics'

export function AddEditorButton() {
  const count = useEditorsStore(selectEditorCount)
  const addEditor = useEditorsStore((s) => s.addEditor)
  const requestFocus = useUiStore((s) => s.requestFocus)
  const full = count >= MAX_EDITORS

  const onClick = () => {
    const id = addEditor()
    if (id) {
      requestFocus(id)
      track('add_editor', { count: count + 1 })
    }
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={full}
      aria-label={full ? `maximum ${MAX_EDITORS} editors` : 'new editor'}
      title={full ? `maximum ${MAX_EDITORS} editors` : 'new editor (ctrl+shift+n)'}
      className="group flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 text-xs font-bold text-accent-fg shadow-sm hover:brightness-110"
    >
      <PlusIcon
        size={16}
        weight="bold"
        aria-hidden
        className="transition-transform duration-200 group-hover:rotate-90"
      />
      <span className="hidden sm:inline">new editor</span>
    </button>
  )
}
