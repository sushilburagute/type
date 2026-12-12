import { get, set, del, entries, createStore } from 'idb-keyval'
import type { PersistedEditors } from '@/store/migrations'
import { MAX_EDITORS } from '@/constants/limits'
import { createId } from '@/utils/id'

export type Snapshot = { name: string; saved: number; state: PersistedEditors }
const db = () => createStore('type-local', 'documents')
let store: ReturnType<typeof db> | undefined
const vault = () => (store ??= db())
export function valid(state?: Partial<PersistedEditors>): state is PersistedEditors {
  return (
    !!state &&
    Array.isArray(state.order) &&
    state.order.length > 0 &&
    state.order.length <= MAX_EDITORS &&
    new Set(state.order).size === state.order.length &&
    state.order.every((id) => {
      const doc = state.editors?.[id]
      return (
        typeof id === 'string' &&
        doc?.id === id &&
        typeof doc.title === 'string' &&
        typeof doc.content === 'string' &&
        Number.isFinite(doc.rev)
      )
    })
  )
}
export async function save(name: string, s: PersistedEditors, key = 'saved-' + createId()) {
  if (!valid(s)) throw Error('invalid workspace')
  const { editors, order, activeEditorId } = s
  await set(key, { name, saved: Date.now(), state: { editors, order, activeEditorId } }, vault())
  return key
}
export async function load(key: string) {
  const item = await get<Snapshot>(key, vault())
  if (!valid(item?.state)) throw Error('workspace unavailable')
  return item!
}
export async function list() {
  return (await entries<string, Snapshot>(vault()))
    .filter(([key, item]) => key.startsWith('saved-') && valid(item?.state))
    .sort((a, b) => b[1].saved - a[1].saved)
}
export function discard(key: string) {
  return del(key, vault())
}
