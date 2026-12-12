import { useEditorsStore } from '@/store/editors.store'
import { flushInput } from '@/hooks/useEditorContent'
import { range, replaceRange } from './history'
import { notify } from './actions'
import { run } from './job'
import type { Output } from './transform'
const tasks = new Map<string, AbortController>()
export function apply(id: string, op: string) {
  flushInput(id)
  const state = useEditorsStore.getState()
  const text = state.editors[id]?.content
  if (text === undefined) return false
  const selection = range(id, text)
  tasks.get(id)?.abort()
  if (selection.end - selection.start < 64000 || typeof Worker === 'undefined')
    return state.applyFormat(id, op)
  const controller = new AbortController()
  tasks.set(id, controller)
  void run<Output>({ op, text: text.slice(selection.start, selection.end) }, controller.signal)
    .then((output) => {
      flushInput(id)
      if (useEditorsStore.getState().editors[id]?.content !== text)
        return notify('text changed. run the format again.')
      state.replaceContent(id, replaceRange(text, selection, output.text))
    })
    .catch((e) => {
      if (!controller.signal.aborted) notify(e.message)
    })
    .finally(() => {
      if (tasks.get(id) === controller) tasks.delete(id)
    })
  return true
}
