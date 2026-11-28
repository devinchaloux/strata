// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { readDocument } from '@/lib/documentLoad'
import { exportFigureFiles, exportFigureSvg, exportWidgets } from '@/widgets/exportFigure'
import type { StrataDocument, TempoLayer } from '@/types/strata'

// The demo has no tempo layer, so one is added that reads its Phrases layer:
// any segmentation layer's spans give a tempo, which is all the export needs.
function withTempo(hidden = false): StrataDocument {
  const doc = readDocument(JSON.parse(readFileSync(resolve(__dirname, '../../public/demos/alive.strata'), 'utf8'))).doc
  const phrases = doc.layers.find((l) => l.label === 'Phrases')!
  const tempo: TempoLayer = {
    id: 'tempo-1',
    label: 'Tempo',
    type: 'tempo',
    visibility: true,
    displayOrder: -1,
    data: { source: { layerId: phrases.id, unit: 'bar' }, display: { show: ['marked', 'deviation'] } },
  } as TempoLayer
  return { ...doc, layers: [...doc.layers, tempo], widgets: [{ type: 'segmentation' }, { type: 'tempo', ...(hidden ? { hidden: true } : {}) }] }
}

const opts = (doc: StrataDocument) => ({ start: 0, end: doc.duration, width: 1000, includeMarkers: true, includeAxis: true })
const count = (s: string, sub: string) => s.split(sub).length - 1

describe('exportWidgets', () => {
  it('lists the widgets in on-screen order, marking the hidden ones', () => {
    expect(exportWidgets(withTempo(true))).toEqual([
      { type: 'segmentation', shown: true },
      { type: 'tempo', shown: false },
    ])
  })
})

describe('exportFigureSvg', () => {
  it('stacks the chosen widgets over one axis, in literal colours', async () => {
    const doc = withTempo()
    const svg = await exportFigureSvg(doc, opts(doc))
    expect(svg).toContain('Rotation 1') // Segments
    expect(svg).toContain(' BPM<') // Tempo's scale
    expect(svg).toContain('Segments and Tempo')
    expect(svg).not.toContain('var(--')
    expect(count(svg, '>1:00<')).toBe(1) // one shared axis
    const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml')
    expect(parsed.getElementsByTagName('parsererror')).toHaveLength(0)
  })

  it('exports tempo alone', async () => {
    const doc = withTempo()
    const svg = await exportFigureSvg(doc, { ...opts(doc), widgets: ['tempo'] })
    expect(svg).toContain(' BPM<')
    expect(svg).not.toContain('Rotation 1')
    expect(svg).toContain('<desc>Tempo,')
  })

  it('leaves out a hidden widget unless it is chosen', async () => {
    const doc = withTempo(true)
    expect(await exportFigureSvg(doc, opts(doc))).not.toContain(' BPM<')
    expect(await exportFigureSvg(doc, { ...opts(doc), widgets: ['segmentation', 'tempo'] })).toContain(' BPM<')
  })

  it('is taller with both widgets than with either one', async () => {
    const doc = withTempo()
    const h = (svg: string) => Number(/height="(\d+)"/.exec(svg)![1])
    const both = h(await exportFigureSvg(doc, opts(doc)))
    expect(both).toBeGreaterThan(h(await exportFigureSvg(doc, { ...opts(doc), widgets: ['segmentation'] })))
    expect(both).toBeGreaterThan(h(await exportFigureSvg(doc, { ...opts(doc), widgets: ['tempo'] })))
  })
})

describe('exportFigureFiles', () => {
  it('saves one figure per widget, at the same width, each with its axis', async () => {
    const doc = withTempo()
    const files = await exportFigureFiles(doc, { ...opts(doc), start: 60, end: 120 })
    expect(files.map((f) => f.type)).toEqual(['segmentation', 'tempo'])
    for (const f of files) {
      expect(f.svg).toMatch(/width="1032"/) // 1000 + 16px padding each side
      expect(f.svg).toContain('>1:00<')
    }
  })
})
