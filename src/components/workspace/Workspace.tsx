import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { selectOrder, useEditorsStore } from '@/store/editors.store'
import { COARSE_POINTER } from '@/hooks/useMediaQuery'
import { Editor } from '@/components/editor/Editor'

/** editors side by side on wide screens, stacked on narrow. subscribes only to the id list. */
export function Workspace() {
  const order = useEditorsStore(useShallow(selectOrder))
  // autofocus the last-active editor once, on desktop only — on touch it would pop the keyboard before the user asked
  const [autoFocusId] = useState(() => {
    if (typeof window === 'undefined' || window.matchMedia(COARSE_POINTER).matches) return undefined
    return useEditorsStore.getState().activeEditorId ?? order[0]
  })

  return (
    <div className="flex min-h-0 flex-1">
      <div
        className="grid min-h-0 min-w-0 flex-1 auto-rows-[minmax(16rem,1fr)] grid-cols-1 overflow-auto md:auto-cols-[minmax(22rem,1fr)] md:grid-flow-col md:auto-rows-auto md:grid-cols-none"
        data-testid="workspace"
      >
        {order.map((id, i) => (
          <Editor key={id} id={id} index={i} autoFocus={id === autoFocusId} />
        ))}
      </div>
    </div>
  )
}
