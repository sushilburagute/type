import { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { useUiStore } from '@/store/ui.store'
import { useEditorsStore, createEditorDoc } from '@/store/editors.store'
import { FontPicker } from '@/components/font-picker/FontPicker'
import { AccentPicker } from '@/components/accent-picker/AccentPicker'
import { ThemePicker } from '@/components/theme-picker/ThemePicker'
import { download, importFiles, tabs, compareClipboard, restore, type Tab } from './actions'
import { list, save, discard, type Snapshot } from './vault'
import { resetHistory } from './history'
import { route } from './route'
import Transform from './TransformPanel'
import { customize, preferences } from './preferences'
import './tools.css'

function Workspaces({ close }: { close: () => void }) {
  const [name, setName] = useState('')
  const [items, setItems] = useState<[string, Snapshot][]>([])
  const [error, setError] = useState('')
  const fail = () => setError('could not access local snapshots. export your text before leaving.')
  const refresh = () => list().then(setItems).catch(fail)
  useEffect(() => {
    void list().then(setItems).catch(fail)
  }, [])
  return (
    <>
      <p>
        Snapshots stay in this browser until you delete them. Opening one saves the current workspace first.
      </p>
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await save(name.trim(), useEditorsStore.getState())
            setName('')
            await refresh()
          } catch {
            fail()
          }
        }}
      >
        <input
          aria-label="snapshot name"
          maxLength={60}
          placeholder="workspace name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="primary" disabled={!name.trim()}>
          save snapshot
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {items.map(([key, item]) => (
        <div key={key} className="row">
          <div className="grow">
            <strong>{item.name}</strong>
            <p>
              {new Date(item.saved).toLocaleString()} · {item.state.order.length} editors
            </p>
          </div>
          <button
            onClick={async () => {
              try {
                const state = useEditorsStore.getState()
                await save('before ' + item.name, state)
                const docs = item.state.order.map((id) => createEditorDoc(item.state.editors[id]))
                const order = docs.map((doc) => doc.id)
                resetHistory()
                useEditorsStore.setState({
                  order,
                  editors: Object.fromEntries(docs.map((doc) => [doc.id, doc])),
                  activeEditorId:
                    order[item.state.order.indexOf(item.state.activeEditorId ?? '')] ?? order[0]!,
                })
                close()
              } catch {
                fail()
              }
            }}
          >
            open
          </button>
          <button
            onClick={() => {
              if (confirm('delete this snapshot?')) void discard(key).then(refresh).catch(fail)
            }}
          >
            delete
          </button>
        </div>
      ))}
      <button
        className="quiet"
        onClick={() => {
          close()
          restore()
        }}
      >
        restore recently closed editor
      </button>
    </>
  )
}
function Customize() {
  const [prefs, setPrefs] = useState(preferences)
  const change = (patch: Partial<typeof prefs>) => {
    const next = { ...prefs, ...patch }
    setPrefs(next)
    customize(next)
  }
  return (
    <>
      <ThemePicker />
      <FontPicker />
      <AccentPicker />
      <div className="row">
        {(['background', 'accent'] as const).map((key) => (
          <label key={key}>
            {key === 'background' ? 'editor background' : key}{' '}
            <input
              type="color"
              value={prefs[key] || (key === 'accent' ? '#2563eb' : '#ffffff')}
              onChange={(e) => change({ [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        font size · {prefs.size}px{' '}
        <input
          type="range"
          min="12"
          max="28"
          value={prefs.size}
          onChange={(e) => change({ size: +e.target.value })}
        />
      </label>
      <label>
        line spacing · {prefs.spacing}{' '}
        <input
          type="range"
          min="1.2"
          max="2.4"
          step=".1"
          value={prefs.spacing}
          onChange={(e) => change({ spacing: +e.target.value })}
        />
      </label>
      <label>
        <input type="checkbox" checked={prefs.sound} onChange={(e) => change({ sound: e.target.checked })} />{' '}
        subtle button sounds
      </label>
      <button onClick={() => change({ accent: '', background: '', size: 15, spacing: 1.6, sound: false })}>
        reset custom settings
      </button>
    </>
  )
}
export default function Tools({ tab }: { tab: Tab }) {
  const id = useEditorsStore((s) => s.activeEditorId)!
  const doc = useEditorsStore((s) => s.editors[id])
  const ui = useUiStore.getState()
  const close = () => {
    ui.setTool(null)
    ui.requestFocus(useEditorsStore.getState().activeEditorId)
  }
  const [ext, setExt] = useState('txt')
  return (
    <Dialog open onClose={close} label="tools" className="tools">
      <div className="row">
        <strong className="grow truncate">{doc?.title}</strong>
        <button onClick={close}>close</button>
      </div>
      <nav aria-label="tools">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => ui.setTool(t)}>
            {t}
          </button>
        ))}
      </nav>
      {doc && (tab === 'transform' || tab === 'find') && (
        <Transform
          key={tab + id}
          id={id}
          close={close}
          find={tab === 'find'}
          initial={tab === 'transform' && route?.[1] !== 'compare' ? route?.[1] : undefined}
        />
      )}
      {tab === 'files' && doc && (
        <>
          <p>Drop UTF-8 files onto the workspace or choose files to open in new editors.</p>
          <input
            type="file"
            multiple
            aria-label="open files"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              close()
              void importFiles(files)
            }}
          />
          <p>Download the current text as written. Changing the extension does not convert the content.</p>
          <div className="row">
            <select aria-label="file type" value={ext} onChange={(e) => setExt(e.target.value)}>
              {['txt', 'json', 'csv', 'md'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button
              className="primary"
              onClick={() =>
                download(doc.title.replace(/\.(txt|json|csv|md)$/i, '') + '.' + ext, doc.content)
              }
            >
              download
            </button>
          </div>
          <button
            onClick={() => {
              close()
              void compareClipboard()
            }}
          >
            compare with clipboard
          </button>
        </>
      )}
      {tab === 'workspaces' && <Workspaces close={close} />}
      {tab === 'customize' && <Customize />}
    </Dialog>
  )
}
