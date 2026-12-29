/**
 * Setting up streams from the sections (lib/streamPaint.ts; docs/decisions.md,
 * "Streams From the Sections"): filling and clearing stretches, setting a level
 * in one, and splitting.
 */
import { describe, it, expect } from 'vitest'
import { addStream, addStreamSpan, findStreamSpan, labelStreamSpan, normalizeKeyframes, streamLayers, valueAt } from '@/lib/streams'
import { clearStream, fillStream, splitStreamSpan, streamEnds } from '@/lib/streamPaint'
import { paintLevel, sectionLevel } from '@/lib/streamSections'
import { makeDoc, makeLayer, makeSpan } from './fixtures'
import type { StrataDocument } from '@/types/strata'

// Bars of 2 s and phrases of 8 s over 0–32, and one empty stream.
function base(): { doc: StrataDocument; layerId: string } {
  const bars = { ...makeLayer('bars', Array.from({ length: 16 }, (_, k) => makeSpan(`b${k}`, k * 2, k * 2 + 2)), 0), label: 'Bars' }
  const phrases = { ...makeLayer('phrases', [0, 8, 16, 24].map((t, k) => makeSpan(`p${k}`, t, t + 8)), 1), label: 'Phrases' }
  const doc = { ...makeDoc([bars, phrases]), duration: 32 }
  const made = addStream(doc, { type: 'pad', label: 'Pad' })
  return { doc: made.doc, layerId: made.layerId }
}
const spansOf = (doc: StrataDocument, layerId: string) =>
  streamLayers(doc)
    .find((l) => l.id === layerId)!
    .data.spans.map((s) => [s.startTime, s.endTime])

describe('stream ends', () => {
  it('leave out the span being moved', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 8, 16)!
    expect(streamEnds(made.doc).sort((a, b) => a - b)).toEqual([8, 16])
    expect(streamEnds(made.doc, made.spanId)).toEqual([])
  })
})

describe('painting spans', () => {
  it('fills a cell, and a second cell beside it joins the first', () => {
    const { doc, layerId } = base()
    const one = fillStream(doc, layerId, 8, 16)
    expect(spansOf(one, layerId)).toEqual([[8, 16]])
    const two = fillStream(one, layerId, 16, 24)
    expect(spansOf(two, layerId)).toEqual([[8, 24]])
  })

  it('continues the section it touches: its level, way of playing and role, and joins it, words and all', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 8, 16)!
    const labelled = labelStreamSpan(made.doc, made.spanId, 'Entry', new Set())
    const played = { ...labelled, layers: labelled.layers.map((l) => (l.type === 'streams' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => ({ ...s, type: 'pizzicato', keyframes: [{ time: 8, prominence: 1, depth: 1 }] })) } } : l)) }
    const next = fillStream(played, layerId, 0, 24)
    // One section now, the labelled one, reaching both ways.
    expect(spansOf(next, layerId)).toEqual([[0, 24]])
    const s = findStreamSpan(next, made.spanId)!.span
    expect([s.label, s.type, sectionLevel(s)]).toEqual(['Entry', 'pizzicato', 1])
  })

  it('clears a cell: inside goes, across the edges is cut, across all of it splits', () => {
    const { doc, layerId } = base()
    const filled = fillStream(doc, layerId, 0, 32)
    expect(spansOf(clearStream(filled, layerId, 8, 16), layerId)).toEqual([[0, 8], [16, 32]])
    expect(spansOf(clearStream(filled, layerId, 0, 8), layerId)).toEqual([[8, 32]])
    expect(spansOf(clearStream(filled, layerId, 0, 32), layerId)).toEqual([])
  })
})

describe('painting a level', () => {
  it('cuts a section at the stretch and sets the level there, and only there', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 32)!
    const next = paintLevel(made.doc, layerId, 8, 16, 1)
    expect(spansOf(next, layerId)).toEqual([[0, 8], [8, 16], [16, 32]])
    const levels = streamLayers(next).find((l) => l.id === layerId)!.data.spans.map((s) => sectionLevel(s))
    expect(levels).toEqual([0.5, 1, 0.5])
  })

  it('leaves one section per level, not one per cell painted', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 32)!
    // Bar by bar from 8 to 24 at the top step: one section, not eight.
    let d = made.doc
    for (let t = 8; t < 24; t += 2) d = paintLevel(d, layerId, t, t + 2, 1)
    expect(spansOf(d, layerId)).toEqual([[0, 8], [8, 24], [24, 32]])
    // Painting back the level around it joins everything into one again.
    d = paintLevel(d, layerId, 8, 24, 0.5)
    expect(spansOf(d, layerId)).toEqual([[0, 32]])
    expect(findStreamSpan(d, made.spanId)).not.toBeNull()
  })

  it('makes no sound where there is none', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 8)!
    expect(spansOf(paintLevel(made.doc, layerId, 0, 32, 1), layerId)).toEqual([[0, 8]])
  })

  it('keeps a keyframe a ramp starts from or runs to', () => {
    const ks = normalizeKeyframes({
      startTime: 0,
      endTime: 10,
      keyframes: [
        { time: 0, prominence: 0.5, depth: 0.5, ramp: true },
        { time: 4, prominence: 0.5, depth: 0.5 },
        { time: 6, prominence: 0.5, depth: 0.5, ramp: true },
        { time: 8, prominence: 1, depth: 0.5 },
      ],
    })
    expect(ks.map((k) => k.time)).toEqual([0, 4, 6, 8])
  })
})

describe('splitting', () => {
  it('cuts a span at each time inside it; the first piece keeps its id and words', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 32)!
    const labelled = labelStreamSpan(made.doc, made.spanId, 'Pad line', new Set())
    const r = splitStreamSpan(labelled, made.spanId, [8, 16, 40])
    expect(r.pieces).toBe(3)
    expect(spansOf(r.doc, layerId)).toEqual([[0, 8], [8, 16], [16, 32]])
    const spans = streamLayers(r.doc).find((l) => l.id === layerId)!.data.spans
    expect(spans[0].id).toBe(made.spanId)
    expect(spans[0].label).toBe('Pad line')
    expect(spans[1].label).toBeNull()
  })

  it('keeps how it plays in every piece, the words in the first', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 32)!
    const played = { ...made.doc, layers: made.doc.layers.map((l) => (l.type === 'streams' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => ({ ...s, type: 'arco', role: 'melody', notes: 'held' })) } } : l)) }
    const second = streamLayers(splitStreamSpan(played, made.spanId, [16]).doc).find((l) => l.id === layerId)!.data.spans[1]
    expect([second.type, second.role, second.notes]).toEqual(['arco', 'melody', undefined])
    expect(valueAt(second, 16).prominence).toBe(0.5)
  })

  it('leaves a span alone with nothing inside it to cut at', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 8)!
    expect(splitStreamSpan(made.doc, made.spanId, [8, 20]).pieces).toBe(1)
  })
})

describe('where a new Streams block goes', () => {
  it('just under Segments', async () => {
    const { widgetBlocks } = await import('@/lib/widgets')
    const { doc } = base()
    expect(widgetBlocks({ ...doc, widgets: [] }).map((w) => w.type)).toEqual(['segmentation', 'streams'])
  })
})

// snapToMoment once never snapped: it started from `t` itself, at distance 0,
// so no moment could be nearer.
describe('snapToMoment', () => {
  it('moves onto the nearest moment in reach, and leaves a time with none in reach', async () => {
    const { snapToMoment } = await import('@/lib/streams')
    expect(snapToMoment(104.3, [90, 105, 120], 3.8)).toBe(105)
    expect(snapToMoment(104.3, [104, 105], 3.8)).toBe(104)
    expect(snapToMoment(100, [90, 105], 3.8)).toBe(100)
  })
})
