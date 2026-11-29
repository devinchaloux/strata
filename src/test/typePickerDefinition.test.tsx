// @vitest-environment jsdom
/**
 * Adding a type of the file's own asks for a one-line definition, which is
 * saved with the term; leaving it empty adds the type without one.
 */
import { describe, it, expect, afterEach, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TypePicker } from '@/components/TypePicker'
import { useDocumentStore } from '@/store/documentStore'
import { makeDoc } from './fixtures'

afterEach(cleanup)

async function addType(name: string, definition: string) {
  const onPick = vi.fn()
  useDocumentStore.getState().loadDocument(makeDoc([]))
  render(<TypePicker kind="span" value={null} onPick={onPick} />)
  await act(async () => fireEvent.click(screen.getByRole('button', { name: /Type:/ })))
  fireEvent.change(screen.getByLabelText('Search the vocabulary'), { target: { value: name } })
  fireEvent.click(screen.getByText(`Add “${name}” as a type in this file`))
  // The definition step replaces the list; nothing is added yet.
  expect(useDocumentStore.getState().document!.vocabulary.spanTypes).toEqual([])
  fireEvent.change(screen.getByLabelText(`What does “${name}” mean?`), { target: { value: definition } })
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add type' })))
  return onPick
}

describe('adding a type of the file’s own', () => {
  it('saves the definition with the term and picks it', async () => {
    const onPick = await addType('Noise riser', '  A white-noise sweep rising into a drop.  ')
    expect(useDocumentStore.getState().document!.vocabulary.spanTypes).toEqual([
      { id: 'noise-riser', label: 'Noise riser', kind: 'span', description: 'A white-noise sweep rising into a drop.' },
    ])
    expect(onPick).toHaveBeenCalledWith('noise-riser', expect.objectContaining({ definition: 'A white-noise sweep rising into a drop.' }))
  })

  it('adds the term without a definition when the line is left empty', async () => {
    await addType('Noise riser', '   ')
    expect(useDocumentStore.getState().document!.vocabulary.spanTypes).toEqual([{ id: 'noise-riser', label: 'Noise riser', kind: 'span' }])
  })
})
