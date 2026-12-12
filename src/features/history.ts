import type { EditorDoc } from '@/types/editor'

type Edit = { before: string; after: string }
const edits = new Map<string, { undo: Edit[]; redo: Edit[] }>()
const closed: EditorDoc[] = []
const limit = 24 * 1024 * 1024

export function remember(id: string, before: string, after: string) {
  if (before === after) return
  const stack = edits.get(id) ?? { undo: [], redo: [] }
  stack.redo = []
  stack.undo.push({ before, after })
  while (
    stack.undo.length > 1 &&
    (stack.undo.length > 30 || stack.undo.reduce((n, x) => n + x.before.length + x.after.length, 0) > limit)
  )
    stack.undo.shift()
  edits.set(id, stack)
}

export function step(id: string, current: string, redo = false) {
  const stack = edits.get(id)
  if (!stack) return
  const from = redo ? stack.redo : stack.undo
  const change = from.at(-1)
  if (!change || current !== (redo ? change.before : change.after)) return
  from.pop()
  const to = redo ? stack.undo : stack.redo
  to.push(change)
  return redo ? change.after : change.before
}

export function resetHistory() {
  edits.clear()
  closed.length = 0
}
export function forget(doc: EditorDoc) {
  edits.delete(doc.id)
  closed.push(doc)
  while (closed.length > 1 && (closed.length > 8 || closed.reduce((n, x) => n + x.content.length, 0) > limit))
    closed.shift()
}
export function reopen(add: (doc: EditorDoc) => string | null) {
  const doc = closed.at(-1)
  if (!doc) return
  const id = add(doc)
  if (id) closed.pop()
  return id
}

export function range(id: string, text: string) {
  const el = document.getElementById('input-' + id)
  if (el instanceof HTMLTextAreaElement && el.value === text && el.selectionEnd > el.selectionStart)
    return { start: el.selectionStart, end: el.selectionEnd }
  return { start: 0, end: text.length }
}

export function replaceRange(text: string, selection: { start: number; end: number }, value: string) {
  return text.slice(0, selection.start) + value + text.slice(selection.end)
}
