// @vitest-environment jsdom
/**
 * The app's ink and typeface (lib/appearance.ts): the reader's choice, kept in
 * this browser and out of the file.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { FACES, INKS, applyAppearance, readFace, readInk } from '@/lib/appearance'
import { DocumentSettingsDialog } from '@/components/DocumentSettingsDialog'
import { TooltipProvider } from '@/components/ui/tooltip'
import { createEmptyDocument } from '@/lib/fileIO'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'

afterEach(() => {
  cleanup()
  useUIStore.getState().setInk('graphite')
  useUIStore.getState().setFace('plex')
})

describe('How Strata looks', () => {
  it('starts in graphite and IBM Plex, and ignores a value it does not know', () => {
    expect([readInk(null), readInk('mauve'), readInk('oxford')]).toEqual(['graphite', 'graphite', 'oxford'])
    expect([readFace(null), readFace('papyrus'), readFace('inter')]).toEqual(['plex', 'plex', 'inter'])
  })

  it('has a rule in index.css for every choice but the defaults', () => {
    const css = readFileSync('src/index.css', 'utf8')
    for (const { value } of INKS.slice(1)) expect(css).toContain(`[data-ink='${value}']`)
    for (const { value } of FACES.slice(1)) expect(css).toContain(`[data-face='${value}']`)
  })

  it('puts the choices on the root element', () => {
    applyAppearance('oxford', 'commissioner')
    expect(document.documentElement.dataset).toMatchObject({ ink: 'oxford', face: 'commissioner' })
  })

  it('is set in Document settings, remembered, and leaves the analysis alone', () => {
    useDocumentStore.getState().loadDocument(createEmptyDocument())
    const before = useDocumentStore.getState().document
    render(
      <TooltipProvider>
        <DocumentSettingsDialog open onOpenChange={() => {}} />
      </TooltipProvider>,
    )
    const color = within(screen.getByRole('group', { name: 'App color' }))
    fireEvent.click(color.getByRole('button', { name: 'Oxford blue' }))
    expect(color.getByRole('button', { name: 'Oxford blue' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(within(screen.getByRole('group', { name: 'App font' })).getByRole('button', { name: 'Inter' }))
    expect([useUIStore.getState().ink, useUIStore.getState().face]).toEqual(['oxford', 'inter'])
    expect([localStorage.getItem('strata:ink'), localStorage.getItem('strata:face')]).toEqual(['oxford', 'inter'])
    expect(useDocumentStore.getState().document).toBe(before)
  })
})
