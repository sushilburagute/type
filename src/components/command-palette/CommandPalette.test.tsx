import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import CommandPalette from '@/components/command-palette/CommandPalette'
import { useEditorsStore } from '@/store/editors.store'
import { useUiStore } from '@/store/ui.store'
import { renderApp, resetStores } from '@/test/render'

describe('command palette', () => {
  beforeEach(() => {
    resetStores()
    Element.prototype.scrollIntoView = vi.fn()
    useUiStore.getState().setPaletteOpen(true)
  })

  it('duplicates the active editor without changing the original', () => {
    const state = useEditorsStore.getState()
    const original = state.order[0]!
    state.replaceContent(original, 'draft')
    renderApp(<CommandPalette />)
    fireEvent.click(screen.getByText('duplicate editor'))
    const after = useEditorsStore.getState()
    expect(after.order).toHaveLength(2)
    expect(after.editors[after.order[1]!]).toMatchObject({ content: 'draft', title: 'untitled copy' })
    expect(useUiStore.getState().focusRequestId).toBe(after.order[1])
  })

  it('explains the editor limit when a copy cannot be created', () => {
    const state = useEditorsStore.getState()
    for (let i = 1; i < 8; i++) state.addEditor()
    renderApp(<CommandPalette />)
    fireEvent.click(screen.getByText('duplicate editor'))
    expect(useUiStore.getState().toasts.at(-1)?.message).toContain('make room')
    expect(useEditorsStore.getState().order).toHaveLength(8)
  })

  it.each([1, 2])('handles compare with %i open editors', (count) => {
    if (count === 2) useEditorsStore.getState().addEditor()
    renderApp(<CommandPalette />)
    fireEvent.click(screen.getByText('compare editors'))
    expect(useUiStore.getState().compareOpen).toBe(count === 2)
    if (count === 1) expect(useUiStore.getState().toasts.at(-1)?.message).toContain('second editor')
  })

  it('filters commands and runs the selected format with the keyboard', () => {
    const id = useEditorsStore.getState().order[0]!
    useEditorsStore.getState().replaceContent(id, 'mixed Case')
    renderApp(<CommandPalette />)

    const search = screen.getByRole('combobox', { name: 'search commands' })
    fireEvent.change(search, { target: { value: 'uppercase' } })

    expect(screen.getAllByRole('option')).toHaveLength(1)
    fireEvent.keyDown(search, { key: 'Enter' })

    expect(useEditorsStore.getState().editors[id]?.content).toBe('MIXED CASE')
    expect(useUiStore.getState().paletteOpen).toBe(false)
  })

  it('supports keyword search and reports an empty result', () => {
    renderApp(<CommandPalette />)
    const search = screen.getByRole('combobox', { name: 'search commands' })

    fireEvent.change(search, { target: { value: 'git' } })
    expect(screen.getByRole('option', { name: /compare editors/i })).toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'definitely missing' } })
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(screen.getByText('nothing matches')).toBeInTheDocument()
  })
})
