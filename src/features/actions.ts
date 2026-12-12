import { useEditorsStore } from '@/store/editors.store'
import { useUiStore } from '@/store/ui.store'
import { flushInput } from '@/hooks/useEditorContent'
import { reopen } from './history'

export const tabs = ['transform', 'find', 'files', 'workspaces', 'customize'] as const
export type Tab = (typeof tabs)[number]
export function openTools(tab: Tab = 'transform') {
  flushInput()
  useUiStore.getState().setTool(tab)
}
export function notify(message: string) {
  useUiStore.getState().pushToast(message)
}
export function undo(redo = false) {
  flushInput()
  const s = useEditorsStore.getState()
  return !!s.activeEditorId && s.undo(s.activeEditorId, redo)
}
export function restore() {
  const id = reopen(useEditorsStore.getState().addEditor)
  if (id) useUiStore.getState().requestFocus(id)
  else notify(id === null ? 'close an editor to make room' : 'no recently closed editors')
}
export function download(name: string, text: string, type = 'text/plain') {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([text], { type }))
  link.download = name.replace(/[\\/:*?"<>|]/g, '-')
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
export async function compareClipboard() {
  const s = useEditorsStore.getState()
  const active = s.activeEditorId
  if (!active) return
  try {
    const content = await navigator.clipboard.readText()
    if (!useEditorsStore.getState().editors[active]) return
    flushInput()
    const id = s.addEditor({ content, title: 'clipboard' })
    if (!id) return notify('close an editor to make room')
    const ui = useUiStore.getState()
    ui.setCompare(active, id)
    ui.setCompareOpen(true)
  } catch {
    notify('clipboard unavailable. paste into a second editor.')
  }
}
export async function importFiles(files: File[]) {
  for (const file of files) {
    try {
      if (file.size > 25 * 1024 * 1024) throw Error()
      const content = await file.text()
      if (content.includes('\0')) throw Error()
      const id = useEditorsStore
        .getState()
        .addEditor({ title: file.name.slice(0, 40), content: content.replace(/\r\n?/g, '\n') })
      if (!id) return notify('editor limit reached. remaining files were skipped.')
      useUiStore.getState().requestFocus(id)
    } catch {
      notify('open a UTF-8 text file up to 25 MB')
    }
  }
}
