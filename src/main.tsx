import { hydrateLarge, observe } from '@/features/persistence'
import Boundary from '@/features/Boundary'
import { setup } from '@/features/preferences'
import { importFiles } from '@/features/actions'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// only the default editor font ships in the critical path; serif/sans load on demand
import '@fontsource/geist-mono/latin-400.css'
import '@fontsource/geist-mono/latin-700.css'
import '@/styles/index.css'
import App from '@/App'
window.addEventListener('storage', observe)
if (localStorageSafe()) {
  await hydrateLarge()
  await (await import('@/store/editors.store')).useEditorsStore.persist.rehydrate()
}
function localStorageSafe() {
  try {
    return localStorage.getItem('type:editors')?.startsWith('{"vault":')
  } catch {
    return false
  }
}

setup()
if (import.meta.env.PROD && location.protocol.startsWith('http') && 'serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () => {
      void navigator.serviceWorker.register('/sw.js').catch(() => {})
    },
    { once: true },
  )
}
type LaunchWindow = Window & {
  launchQueue?: { setConsumer: (fn: (params: { files: FileSystemFileHandle[] }) => void) => void }
}
;(window as LaunchWindow).launchQueue?.setConsumer(({ files }) => {
  void Promise.all(files.map((file) => file.getFile())).then(importFiles)
})
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Boundary>
      <App />
    </Boundary>
  </StrictMode>,
)
