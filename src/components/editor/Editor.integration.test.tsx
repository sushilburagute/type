import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Editor } from '@/components/editor/Editor'
import { AppShell } from '@/components/app-shell/AppShell'
import { ToastHost } from '@/components/toast/ToastHost'
import { INPUT_DEBOUNCE_MS } from '@/constants/limits'
import { useUiStore } from '@/store/ui.store'
import { editorsStorage, useEditorsStore } from '@/store/editors.store'
import { renderApp, resetStores } from '@/test/render'

describe('editor interactions', () => {
  beforeEach(() => resetStores())

  it('keeps typing in the textarea until the debounce commits it and refreshes stats', () => {
    vi.useFakeTimers()
    const id = useEditorsStore.getState().order[0]!
    renderApp(<Editor id={id} index={0} />)

    fireEvent.input(screen.getByRole('textbox', { name: 'untitled' }), {
      target: { value: 'hello world\nagain' },
    })

    expect(useEditorsStore.getState().editors[id]?.content).toBe('')
    expect(screen.getByText('0 chars')).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(INPUT_DEBOUNCE_MS))

    expect(useEditorsStore.getState().editors[id]?.content).toBe('hello world\nagain')
    expect(screen.getByText('17 chars')).toBeInTheDocument()
    expect(screen.getByText('3 words')).toBeInTheDocument()
    expect(screen.getByText('2 lines')).toBeInTheDocument()
  })

  it('restores the selection and latest large draft after comparison', () => {
    const id = useEditorsStore.getState().order[0]!
    const original = 'x'.repeat(100001)
    useEditorsStore.getState().replaceContent(id, original)
    renderApp(<Editor id={id} index={0} />)
    const input = screen.getByRole('textbox') as HTMLTextAreaElement
    input.setSelectionRange(2, 7)
    act(() => useUiStore.getState().setCompareOpen(true))
    expect(input).toHaveValue('')
    expect(useEditorsStore.getState().editors[id]?.content).toBe(original)
    act(() => useEditorsStore.getState().replaceContent(id, original + ' merged'))
    act(() => useUiStore.getState().setCompareOpen(false))
    expect(input).toHaveValue(original + ' merged')
    expect([input.selectionStart, input.selectionEnd]).toEqual([2, 7])
  })

  it('protects pending input from the sample action', () => {
    const id = useEditorsStore.getState().order[0]!
    renderApp(<Editor id={id} index={0} />)
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'private draft' } })
    fireEvent.click(screen.getByText('try a diff'))
    expect(useEditorsStore.getState().editors[id]?.content).toBe('private draft')
    expect(useEditorsStore.getState().order).toEqual([id])
  })

  it('selects the original and revision for the sample diff', () => {
    const id = useEditorsStore.getState().order[0]!
    renderApp(<Editor id={id} index={0} />)
    fireEvent.click(screen.getByText('try a diff'))
    expect(useUiStore.getState()).toMatchObject({
      compareOpen: true,
      compareA: id,
      compareB: useEditorsStore.getState().order[1],
    })
    expect(useEditorsStore.getState().editors[id]?.content).toContain('Fish market')
  })

  it('keeps shift-tab available for navigation and tab for indentation', () => {
    const id = useEditorsStore.getState().order[0]!
    renderApp(<Editor id={id} index={0} />)
    const input = screen.getByRole('textbox')
    expect(fireEvent.keyDown(input, { key: 'Tab', shiftKey: true })).toBe(true)
    expect(fireEvent.keyDown(input, { key: 'Tab' })).toBe(false)
    expect(input).toHaveValue('  ')
  })

  it.each([
    ['QuotaExceededError', 'storage full'],
    ['SecurityError', 'storage unavailable'],
  ])('recovers from %s', (name, message) => {
    renderApp(<AppShell />)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new DOMException('blocked', name)
    })
    act(() => editorsStorage.flush())
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    act(() => {
      useEditorsStore.getState().replaceContent(useEditorsStore.getState().order[0]!, 'saved')
      editorsStorage.flush()
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('adds, focuses, and closes editor columns', () => {
    renderApp(<AppShell />)

    fireEvent.click(screen.getByRole('button', { name: 'new editor' }))

    expect(screen.getAllByRole('region', { name: /editor \d:/ })).toHaveLength(2)
    expect(screen.getAllByRole('textbox', { name: 'untitled' })[1]).toHaveFocus()

    fireEvent.click(screen.getAllByRole('button', { name: 'close editor' })[1]!)

    expect(screen.getAllByRole('region', { name: /editor \d:/ })).toHaveLength(1)
    expect(useEditorsStore.getState().order).toHaveLength(1)
  })

  it('applies a format, copies the result, and announces success', async () => {
    const id = useEditorsStore.getState().order[0]!
    useEditorsStore.getState().replaceContent(id, 'make me loud')
    const originalHidePopover = HTMLElement.prototype.hidePopover
    HTMLElement.prototype.hidePopover = vi.fn()

    renderApp(
      <>
        <Editor id={id} index={0} />
        <ToastHost />
      </>,
    )

    fireEvent.click(screen.getByText('uppercase').closest('button')!)
    expect(screen.getByRole('textbox', { name: 'untitled' })).toHaveValue('MAKE ME LOUD')

    fireEvent.click(screen.getByRole('button', { name: 'copy' }))

    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith('MAKE ME LOUD'))
    expect(await screen.findByRole('status')).toHaveTextContent('copied')

    HTMLElement.prototype.hidePopover = originalHidePopover
  })
})
