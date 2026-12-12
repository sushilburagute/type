import { STORAGE_KEYS } from '@/constants/storage-keys'
import { useUiStore } from '@/store/ui.store'
import type { PersistedEditors } from '@/store/migrations'
import { createId } from '@/utils/id'

const key = STORAGE_KEYS.editors
let baseline: string | null = null
let pending = 0
let restored: PersistedEditors | undefined
let protectedData = false
const warn = (message: string) => useUiStore.getState().setStorageWarning(message)
export function protect() {
  protectedData = true
  warn('saved workspace unreadable. export your edits before reloading.')
}
export async function hydrateLarge() {
  try {
    const raw = localStorage.getItem(key)
    if (raw?.startsWith('{"vault":')) {
      const { load } = await import('./vault')
      restored = (await load(JSON.parse(raw).vault)).state
      if (localStorage.getItem(key) !== raw) protect()
    }
  } catch {
    protect()
  }
}
export function initial(raw: string | null) {
  baseline = raw
  const result = restored
  restored = undefined
  return result
}
export class Conflict extends Error {}
function check() {
  const raw = localStorage.getItem(key)
  if (protectedData || (raw !== baseline && raw !== null)) throw new Conflict()
}
export function serialize(raw: string) {
  check()
  return raw
}
export function written(raw: string) {
  const old = baseline
  baseline = raw
  if (old?.startsWith('{"vault":'))
    void import('./vault').then(({ discard }) => discard(JSON.parse(old).vault)).catch(() => {})
}
export function persistLarge(state: PersistedEditors) {
  const generation = ++pending
  const id = 'current-' + createId()
  void import('./vault')
    .then(async ({ save, discard }) => {
      if (generation !== pending) return
      await save('current', state, id)
      if (generation !== pending) {
        await discard(id)
        return
      }
      try {
        check()
      } catch (e) {
        await discard(id)
        throw e
      }
      const marker = JSON.stringify({ vault: id })
      localStorage.setItem(key, marker)
      written(marker)
      warnClear()
    })
    .catch((e) =>
      warn(
        e instanceof Conflict ? conflictMessage : 'could not save large workspace. export before leaving.',
      ),
    )
}
export const conflictMessage = 'another tab changed this workspace. save a snapshot before reloading.'
export function warnClear() {
  if (useUiStore.getState().storageWarning) useUiStore.getState().setStorageWarning(null)
}
export function invalidate() {
  pending++
}
export function observe(event: StorageEvent) {
  if (event.key === key && event.newValue !== baseline) warn(conflictMessage)
}
