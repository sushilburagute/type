import { type KeyboardEvent, memo, useEffect, useLayoutEffect, useRef } from 'react'
import { useEditorContent } from '@/hooks/useEditorContent'
import { useEditorsStore } from '@/store/editors.store'
import { useUiStore } from '@/store/ui.store'

export interface EditorTextareaProps {
  id: string
  title: string
  /** content at mount / after a programmatic change — the dom owns it while typing */
  content: string
  /** bumped by the store on programmatic changes; triggers a dom resync */
  rev: number
  autoFocus?: boolean
  onFocus: () => void
}

/**
 * plain <textarea>: native editing, IME and selection with debounced store commits.
 * uncontrolled — see useEditorContent for the debounced store commit.
 */
export const EditorTextarea = memo(function EditorTextarea({
  id,
  title,
  content,
  rev,
  autoFocus = false,
  onFocus,
}: EditorTextareaProps) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const { onInput, flush } = useEditorContent(id)
  const focusRequestId = useUiStore((s) => s.focusRequestId)
  const requestFocus = useUiStore((s) => s.requestFocus)

  // programmatic changes (format, clear, rehydrate) land here; typing never bumps rev
  useLayoutEffect(() => {
    const el = ref.current
    if (el && el.value !== content) {
      el.value = content
      el.setSelectionRange(content.length, content.length)
    }
  }, [rev, content])

  useEffect(() => {
    if (autoFocus) ref.current?.focus()
  }, [autoFocus])

  useEffect(() => {
    if (focusRequestId === id) {
      ref.current?.focus()
      requestFocus(null)
    }
  }, [focusRequestId, id, requestFocus])

  // Chromium still traverses the native textarea's line nodes when its parent is hidden.
  // Release large documents while a modal diff owns the screen. The store has been flushed.
  const comparing = useUiStore((s) => s.compareOpen)
  useLayoutEffect(() => {
    const el = ref.current
    if (!comparing || !el || el.value.length < 100000) return
    flush()
    const { selectionStart, selectionEnd, scrollTop, scrollLeft } = el
    el.value = ''
    return () => {
      const saved = useEditorsStore.getState().editors[id]
      if (!saved) return
      el.value = saved.content
      el.setSelectionRange(selectionStart, selectionEnd)
      el.scrollTop = scrollTop
      el.scrollLeft = scrollLeft
    }
  }, [comparing, id, flush, rev])
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.currentTarget.blur()
      return
    }
    if (e.shiftKey || e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return
    e.preventDefault()
    const el = e.currentTarget
    const { selectionStart, selectionEnd } = el
    el.setRangeText('  ', selectionStart, selectionEnd, 'end')
    onInput(el.value)
  }

  return (
    <textarea
      id={'input-' + id}
      ref={ref}
      aria-label={title}
      defaultValue={content}
      autoFocus={autoFocus}
      spellCheck={false}
      autoCapitalize="off"
      autoCorrect="off"
      autoComplete="off"
      wrap="soft"
      placeholder="type or paste here…"
      onInput={(e) => onInput(e.currentTarget.value)}
      onPointerMove={(e) => {
        if (e.pointerType === 'mouse' && !e.currentTarget.value)
          e.currentTarget.parentElement?.style.setProperty(
            '--tilt',
            (e.clientX / window.innerWidth - 0.5) * 8 + 'deg',
          )
      }}
      onPointerLeave={(e) => e.currentTarget.parentElement?.style.removeProperty('--tilt')}
      onBlur={flush}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      className="font-editor block h-full w-full resize-none bg-transparent px-4 py-3 text-[15px] leading-relaxed text-fg outline-none placeholder:text-muted/60 sm:px-5"
    />
  )
})
