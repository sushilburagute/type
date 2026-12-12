import 'fake-indexeddb/auto'
import { it, expect, vi, beforeEach } from 'vitest'
import { useEditorsStore as editors, editorsStorage } from '@/store/editors.store'
import { useUiStore as ui } from '@/store/ui.store'
import { resetStores } from '@/test/render'
import { undo, restore, openTools, importFiles, compareClipboard, download } from './actions'
import { save, load, valid, list, discard } from './vault'
import { observe, hydrateLarge, initial, conflictMessage } from './persistence'
import { step, remember, forget, reopen } from './history'
import { job } from './job'
import { apply } from './format'
beforeEach(() => {
  initial(null)
  resetStores()
})
it('bounds edits, prevents stale undo, and restores closed editors', () => {
  const s = editors.getState(),
    id = s.order[0]!
  expect(undo()).toBe(false)
  expect(s.undo('missing')).toBe(false)
  expect(apply('missing', 'uppercase')).toBe(false)
  s.setContent(id, 'one')
  s.replaceContent(id, 'one')
  s.replaceContent(id, 'two')
  s.setContent(id, 'typed')
  expect(undo()).toBe(false)
  s.setContent(id, 'two')
  expect(undo()).toBe(true)
  expect(undo(true)).toBe(true)
  expect(undo(true)).toBe(false)
  for (let i = 0; i < 35; i++) remember(id, String(i), String(i + 1))
  for (let i = 35; i > 5; i--) expect(step(id, String(i))).toBe(String(i - 1))
  expect(step(id, '5')).toBeUndefined()
  restore()
  expect(ui.getState().toasts.at(-1)?.message).toContain('no recently')
  for (let i = 0; i < 10; i++) forget(editors.getState().editors[id]!)
  expect(reopen(() => null)).toBeNull()
  s.removeEditor(id)
  restore()
  expect(editors.getState().order).toHaveLength(2)
  openTools()
  expect(ui.getState().tool).toBe('transform')
  ui.getState().toggleFocus()
  expect(ui.getState().focus).toBe(true)
})
it('imports text, rejects binaries, handles clipboard failure and capacity', async () => {
  const file = new File(['a\r\nb'], 'sample.txt')
  await importFiles([file, new File(['\0'], 'binary'), { size: 3e7 } as File])
  const state = editors.getState()
  expect(state.editors[state.activeEditorId!]!.content).toBe('a\nb')
  await compareClipboard()
  expect(ui.getState().compareOpen).toBe(true)
  vi.mocked(navigator.clipboard.readText).mockRejectedValueOnce(Error())
  await compareClipboard()
  expect(ui.getState().toasts.at(-1)?.message).toContain('unavailable')
  for (let n = 0; n < 8; n++) state.addEditor()
  await compareClipboard()
  expect(ui.getState().toasts.at(-1)?.message).toContain('make room')
  await importFiles([file])
  expect(ui.getState().toasts.at(-1)?.message).toContain('limit')
  editors.setState({ activeEditorId: null })
  await compareClipboard()
  expect(undo()).toBe(false)
})
it('revokes downloads', () => {
  vi.useFakeTimers()
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  URL.createObjectURL = vi.fn(() => 'blob:test')
  URL.revokeObjectURL = vi.fn()
  download('draft.txt', 'hi')
  expect(click).toHaveBeenCalled()
  vi.advanceTimersByTime(30001)
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test')
})
it('round trips snapshots and rejects malformed records', async () => {
  const state = editors.getState()
  expect(valid()).toBe(false)
  expect(valid({ ...state, order: [] })).toBe(false)
  expect(valid({ ...state, order: ['bad'] })).toBe(false)
  expect(valid({ ...state, order: ['a', 'a'] })).toBe(false)
  await expect(save('bad', { ...state, order: [] })).rejects.toThrow()
  const key = await save('first', state)
  await save('second', state)
  expect((await list()).length).toBeGreaterThanOrEqual(2)
  expect((await load(key)).name).toBe('first')
  await discard(key)
  await expect(load(key)).rejects.toThrow()
})
it('saves large documents to IndexedDB and rehydrates the pointer', async () => {
  const s = editors.getState(),
    id = s.order[0]!
  s.setContent(id, 'a'.repeat(1100000))
  s.setContent(id, 'b'.repeat(1100000))
  await vi.waitFor(() => expect(localStorage.getItem('type:editors')).toContain('vault'))
  await hydrateLarge()
  await editors.persist.rehydrate()
  expect(editors.getState().editors[id]?.content[0]).toBe('b')
  s.setContent(id, 'small')
  editorsStorage.flush()
  expect(localStorage.getItem('type:editors')).toContain('small')
})
it('preserves a newer tab write', () => {
  observe(new StorageEvent('storage', { key: 'other' }))
  localStorage.setItem('type:editors', 'newer')
  observe(new StorageEvent('storage', { key: 'type:editors', newValue: 'newer' }))
  editorsStorage.flush()
  expect(ui.getState().storageWarning).toBe(conflictMessage)
  expect(localStorage.getItem('type:editors')).toBe('newer')
})
it.each(['success', 'error', 'abort', 'timeout', 'crash', 'already cancelled'])(
  'terminates worker after %s',
  async (mode) => {
    const controller = new AbortController()
    const worker = { postMessage: vi.fn(), terminate: vi.fn() } as unknown as Worker
    if (mode === 'already cancelled') controller.abort()
    const promise = job(worker, {}, controller.signal, 10)
    if (mode === 'success' || mode === 'error')
      worker.onmessage!(
        new MessageEvent('message', { data: mode === 'success' ? { result: 42 } : { error: 'failure' } }),
      )
    if (mode === 'abort') controller.abort()
    if (mode === 'crash') worker.onerror!(new ErrorEvent('error'))
    if (mode === 'success') expect(await promise).toBe(42)
    else await expect(promise).rejects.toThrow()
    expect(worker.terminate).toHaveBeenCalled()
  },
)
it('protects corrupted data', async () => {
  localStorage.setItem('type:editors', 'broken')
  await editors.persist.rehydrate()
  expect(ui.getState().storageWarning).toContain('unreadable')
  localStorage.setItem('type:editors', '{"vault":"missing"}')
  await hydrateLarge()
  expect(ui.getState().storageWarning).toContain('unreadable')
})
