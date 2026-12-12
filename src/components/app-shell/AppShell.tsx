import { openTools, importFiles, undo, notify } from '@/features/actions'
import { lazy, Suspense } from 'react'
import { useUiStore } from '@/store/ui.store'
import { TopBar } from '@/components/top-bar/TopBar'
import { Workspace } from '@/components/workspace/Workspace'
import { Footer } from '@/components/footer/Footer'
import { ToastHost } from '@/components/toast/ToastHost'

// overlays are code-split: nothing here loads until the user asks for it
const Tools = lazy(() => import('@/features/Tools'))
const CommandPalette = lazy(() => import('@/components/command-palette/CommandPalette'))
const CompareView = lazy(() => import('@/components/compare/CompareView'))
const KeyboardShortcutsSheet = lazy(() => import('@/components/shortcuts-sheet/KeyboardShortcutsSheet'))

export function AppShell() {
  const tool = useUiStore((s) => s.tool)
  const focus = useUiStore((s) => s.focus)
  const paletteOpen = useUiStore((s) => s.paletteOpen)
  const compareOpen = useUiStore((s) => s.compareOpen)
  const shortcutsOpen = useUiStore((s) => s.shortcutsOpen)

  return (
    <div
      className="flex h-dvh flex-col bg-bg text-fg"
      data-focus={focus || undefined}
      data-comparing={compareOpen || undefined}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault()
          void importFiles(Array.from(e.dataTransfer.files))
        }
      }}
    >
      {focus && (
        <button
          className="absolute top-2 right-3 z-10 rounded bg-surface-2 p-2 text-xs"
          onClick={useUiStore.getState().toggleFocus}
        >
          exit focus · esc
        </button>
      )}
      <TopBar />
      <Workspace />
      <nav
        aria-label="quick actions"
        className="flex shrink-0 justify-around border-t border-line py-2 text-xs sm:hidden"
      >
        <button onClick={() => openTools('find')}>find</button>
        <button
          onClick={() => {
            if (!undo()) notify('nothing to undo')
          }}
        >
          undo
        </button>
        <button onClick={() => useUiStore.getState().setPaletteOpen(true)}>commands</button>
        <button onClick={() => openTools('files')}>files</button>
      </nav>
      <Footer />
      <ToastHost />
      <Suspense fallback={null}>
        {tool && <Tools tab={tool} />}
        {paletteOpen && <CommandPalette />}
        {compareOpen && <CompareView />}
        {shortcutsOpen && <KeyboardShortcutsSheet />}
      </Suspense>
    </div>
  )
}
