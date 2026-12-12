import { Component, type ReactNode } from 'react'
import { useEditorsStore } from '@/store/editors.store'
import { download } from './actions'
export default class Boundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto max-w-xl p-10">
        <h1 className="text-xl font-bold">type could not display this workspace</h1>
        <p className="my-4">Save a local copy of the open editors before reloading.</p>
        <button
          className="mr-4 underline"
          onClick={() => download('recovery.json', JSON.stringify(useEditorsStore.getState().editors))}
        >
          download recovery file
        </button>
        <button className="underline" onClick={() => location.reload()}>
          reload
        </button>
      </main>
    )
  }
}
