import { detect } from '@/features/transform'
import { openTools } from '@/features/actions'
import { route } from '@/features/route'
import { memo } from 'react'
import { useTextStats } from '@/hooks/useTextStats'
import { selectContent, useEditorsStore } from '@/store/editors.store'

export interface EditorFooterProps {
  id: string
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** live counts. deferred so they never compete with the keystroke. */
export const EditorFooter = memo(function EditorFooter({ id }: EditorFooterProps) {
  const content = useEditorsStore(selectContent(id))
  const suggestion = content && ((route?.[1] !== 'compare' && route?.[1]) || detect(content))
  const stats = useTextStats(content)
  return (
    <footer
      aria-live="off"
      className="flex h-9 shrink-0 items-center gap-3 overflow-x-auto border-t border-line px-3 text-[11px] whitespace-nowrap text-muted tabular-nums sm:px-4"
    >
      {suggestion && (
        <button
          className="shrink-0 rounded bg-accent-soft px-2 py-1 text-fg"
          onClick={() => {
            useEditorsStore.getState().setActive(id)
            openTools()
          }}
        >
          {suggestion}
        </button>
      )}
      <span>{plural(stats.chars, 'char')}</span>
      <span>{plural(stats.words, 'word')}</span>
      <span>{plural(stats.lines, 'line')}</span>
      <span className="hidden sm:inline">{plural(stats.sentences, 'sentence')}</span>
      {stats.readingMinutes > 0 && <span className="ml-auto">~{stats.readingMinutes} min read</span>}
    </footer>
  )
})
