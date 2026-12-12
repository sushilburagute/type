import 'fake-indexeddb/auto'
import { beforeEach, it, vi, expect } from 'vitest'
import { screen, fireEvent, waitFor, renderApp, resetStores, act } from '@/test/render'
import { useEditorsStore, editorsStorage } from '@/store/editors.store'
import { useUiStore } from '@/store/ui.store'
import Tools from './Tools'
import { AppShell } from '@/components/app-shell/AppShell'
import { setup } from './preferences'
import Transform from './TransformPanel'
import { list } from './vault'
import { handleShortcut } from '@/hooks/useKeyboardShortcuts'
import { apply } from './format'
import { DiffView } from '@/components/compare/DiffView'
import { compare, filters } from './compare'
import CompareView from '@/components/compare/CompareView'
const state = useEditorsStore.getState
const id = () => state().order[0]!
const set = (value: string) => state().replaceContent(id(), value)
const button = (text: string) => screen.getByRole('button', { name: text })
const change = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } })
beforeEach(() => {
  resetStores()
  URL.createObjectURL = vi.fn(() => 'blob:test')
  URL.revokeObjectURL = vi.fn()
})
it('previews and applies a regex replacement', async () => {
  set('cat cat')
  renderApp(<Tools tab="find" />)
  expect(await screen.findByText('enter text or a pattern')).toBeInTheDocument()
  change(screen.getByLabelText('find'), 'ca.')
  fireEvent.click(screen.getByLabelText('regex'))
  fireEvent.click(screen.getByLabelText('match case'))
  expect(await screen.findByText('2 matches')).toBeVisible()
  change(screen.getByLabelText('replace with'), 'dog')
  await screen.findByText('dog dog')
  fireEvent.click(button('copy result'))
  await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('dog dog'))
  fireEvent.click(button('apply'))
  expect(state().editors[id()]?.content).toBe('dog dog')
})
it('protects against stale previews and handles invalid data', async () => {
  set('{"a":3}')
  renderApp(<Tools tab="transform" />)
  const op = screen.getByLabelText('operation')
  expect(op).toHaveValue('json pretty')
  await waitFor(() => expect(button('apply')).toBeEnabled())
  act(() => set('different'))
  fireEvent.click(button('apply'))
  expect(state().editors[id()]?.content).toBe('different')
  change(op, 'jwt decode')
  expect(await screen.findByText(/three-part/)).toBeVisible()
})
it('shows a table, never injects active HTML and supports copying safe markup', async () => {
  set('city,visits\nKyoto,2')
  const view = renderApp(<Tools tab="transform" />)
  expect(await screen.findByText('Kyoto')).toBeVisible()
  view.unmount()
  set('# Heading\n\n<img src="https://example.org/test"><script>bad()</script>')
  renderApp(<Tools tab="transform" />)
  expect(await screen.findByRole('heading')).toHaveTextContent('Heading')
  expect(document.querySelector('.prose img,.prose script')).toBeNull()
  fireEvent.click(button('copy HTML'))
  expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('<h1>'))
})
it('supports a preconfigured route and truncated preview', async () => {
  set('item 123' + ' '.repeat(12000))
  renderApp(<Transform id={id()} initial="highlight matches" find={false} close={vi.fn()} />)
  expect(await screen.findByText('1 matches')).toBeVisible()
  expect(screen.getByText('123')).toBeVisible()
})
it('keeps a snapshot before opening another one', async () => {
  set('first')
  renderApp(<Tools tab="workspaces" />)
  change(screen.getByLabelText('snapshot name'), 'trip')
  fireEvent.click(button('save snapshot'))
  await screen.findByText('trip')
  act(() => set('second'))
  fireEvent.click(button('open'))
  await waitFor(() => expect(state().editors[id()]?.content).toBe('first'))
  expect((await list()).some(([, v]) => v.name === 'before trip')).toBe(true)
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  fireEvent.click(button('delete'))
  await waitFor(() => expect(screen.queryByText('trip')).toBeNull())
  fireEvent.click(button('restore recently closed editor'))
})
it('downloads, imports, and compares files', async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  renderApp(<Tools tab="files" />)
  change(screen.getByLabelText('file type'), 'md')
  fireEvent.click(button('download'))
  expect(click).toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('open files'), {
    target: { files: [new File(['text'], 'test.txt')] },
  })
  await waitFor(() => expect(state().order.length).toBe(2))
  fireEvent.click(button('compare with clipboard'))
  await waitFor(() => expect(useUiStore.getState().compareOpen).toBe(true))
  fireEvent.click(button('find'))
  expect(useUiStore.getState().tool).toBe('find')
  fireEvent.click(button('close'))
})
it('customizes and resets editor appearance', () => {
  setup()
  renderApp(<Tools tab="customize" />)
  change(screen.getByLabelText('editor background'), '#123456')
  expect(document.documentElement.style.getPropertyValue('--editor-bg')).toBe('#123456')
  change(screen.getByLabelText(/font size/), '18')
  change(screen.getByLabelText(/line spacing/), '2')
  fireEvent.click(screen.getByLabelText(/subtle/))
  expect(localStorage.getItem('type:appearance')).toContain('"sound":true')
  fireEvent.click(button('reset custom settings'))
  expect(document.documentElement.style.getPropertyValue('--editor-bg')).toBe('')
})
it('formats a selection, respects native undo when necessary and exits focus', () => {
  renderApp(<AppShell />)
  const el = screen.getByRole('textbox') as HTMLTextAreaElement
  fireEvent.input(el, { target: { value: 'first second' } })
  el.setSelectionRange(0, 5)
  act(() => {
    apply(id(), 'uppercase')
  })
  expect(el).toHaveValue('FIRST second')
  function key(key: string, shiftKey = false) {
    const event = new KeyboardEvent('keydown', { key, shiftKey, ctrlKey: true, cancelable: true })
    Object.defineProperty(event, 'target', { value: el })
    act(() => handleShortcut(event))
    return event.defaultPrevented
  }
  expect(key('z')).toBe(true)
  expect(el).toHaveValue('first second')
  expect(key('z', true)).toBe(true)
  expect(key('y')).toBe(false)
  act(() => useUiStore.getState().toggleFocus())
  key('Escape')
  expect(useUiStore.getState().focus).toBe(false)
  expect(key('o')).toBe(true)
  key('Escape')
  expect(key('f')).toBe(true)
  key('Escape')
  act(() => editorsStorage.flush())
})
it('switches filters, navigates and transfers a change', () => {
  set('a\nsame\nc')
  state().addEditor({ content: 'b\nsame\nd' })
  renderApp(<CompareView />)
  fireEvent.click(screen.getByText('options'))
  fireEvent.click(screen.getByLabelText('ignore case'))
  expect(screen.queryByText('A → B')).toBeNull()
  fireEvent.click(screen.getByLabelText('ignore case'))
  fireEvent.click(button('next'))
  expect(screen.getByText('2/2')).toBeVisible()
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'F7' })
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'F8' })
  fireEvent.click(button('previous'))
  fireEvent.click(button('B → A'))
  fireEvent.click(button('A → B'))
  expect(screen.getByText('both editors have the same text')).toBeVisible()
})
it('limits the number of visible rows in both layouts', () => {
  const text = 'same\n'.repeat(2000)
  const result = compare(text + 'one', text + 'two', filters)
  const view = renderApp(<DiffView result={result} mode="split" selected={2000} />)
  const scroll = screen.getByTestId('diff-view')
  fireEvent.scroll(scroll, { target: { scrollTop: 48000 } })
  expect(scroll.querySelectorAll('.diff-row')).toHaveLength(160)
  view.rerender(<DiffView result={result} mode="unified" selected={2000} />)
  expect(screen.getByText('two')).toBeVisible()
})
