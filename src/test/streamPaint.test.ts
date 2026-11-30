/**
 * Setting up streams from the sections (lib/streamPaint.ts; docs/decisions.md,
 * "Streams From the Sections"): guides from chosen layers, painting spans and
 * prominence cell by cell, and splitting.
 */
import { describe, it, expect } from 'vitest'
import { addStream, addStreamSpan, findStreamSpan, labelStreamSpan, normalizeKeyframes, streamLayers, valueAt } from '@/lib/streams'
import { cellAt, cellsBetween, clearStream, fillStream, guideLines, isCovered, setValueBetween, setValueWhole, splitStreamSpan, streamEnds, stripLayers } from '@/lib/streamPaint'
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

describe('guides', () => {
  it('come from the chosen layers, or the one nearest phrase length', () => {
    const { doc } = base()
    expect(guideLines(doc, null)).toEqual([0, 8, 16, 24, 32])
    expect(guideLines(doc, ['bars', 'phrases'])).toHaveLength(17)
    // None chosen is a choice: no guides, not the default.
    expect(guideLines(doc, [])).toEqual([])
    // A chosen layer that is gone falls back to the default.
    expect(guideLines(doc, ['gone'])).toEqual([0, 8, 16, 24, 32])
  })

  it('make cells, the track’s ends closing the first and last', () => {
    expect(cellAt([8, 16], 3, 32)).toEqual([0, 8])
    expect(cellAt([8, 16], 20, 32)).toEqual([16, 32])
    expect(cellsBetween([8, 16, 24], 20, 5, 32)).toEqual([0, 24])
  })

  it('stream ends leave out the span being moved', () => {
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
    expect(isCovered(two, layerId, 8, 24)).toBe(true)
    expect(isCovered(two, layerId, 0, 8)).toBe(false)
  })

  it('stops against a span that carries words instead of joining it', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 8, 16)!
    const labelled = labelStreamSpan(made.doc, made.spanId, 'Entry', new Set())
    const next = fillStream(labelled, layerId, 0, 24)
    expect(spansOf(next, layerId)).toEqual([[0, 8], [8, 16], [16, 24]])
    expect(findStreamSpan(next, made.spanId)?.span.label).toBe('Entry')
  })

  it('clears a cell: inside goes, across the edges is cut, across all of it splits', () => {
    const { doc, layerId } = base()
    const filled = fillStream(doc, layerId, 0, 32)
    expect(spansOf(clearStream(filled, layerId, 8, 16), layerId)).toEqual([[0, 8], [16, 32]])
    expect(spansOf(clearStream(filled, layerId, 0, 8), layerId)).toEqual([[8, 32]])
    expect(spansOf(clearStream(filled, layerId, 0, 32), layerId)).toEqual([])
  })
})

describe('painting a value', () => {
  it('sets prominence for exactly the stretch, giving back what was there after it', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 32)!
    const s = findStreamSpan(made.doc, made.spanId)!.span
    const next = setValueBetween(s, 8, 16, { prominence: 1 })
    expect(valueAt(next, 4).prominence).toBe(0.5)
    expect(valueAt(next, 12).prominence).toBe(1)
    expect(valueAt(next, 20).prominence).toBe(0.5)
  })

  it('runs to the span’s end without a keyframe past it', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 16)!
    const s = findStreamSpan(made.doc, made.spanId)!.span
    const next = setValueBetween(s, 8, 24, { prominence: 0 })
    expect(next.keyframes.map((k) => k.time)).toEqual([0, 8])
  })

  it('leaves one keyframe per change, not one per section painted', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 32)!
    let s = findStreamSpan(made.doc, made.spanId)!.span
    // Bar by bar from 8 to 24, all at the top step: one stretch, not eight.
    for (let t = 8; t < 24; t += 2) s = { ...s, keyframes: normalizeKeyframes(setValueBetween(s, t, t + 2, { prominence: 1 })) }
    expect(s.keyframes.map((k) => [k.time, k.prominence])).toEqual([[0, 0.5], [8, 1], [24, 0.5]])
    // Painting the value it already has leaves nothing behind.
    const same = normalizeKeyframes(setValueBetween(s, 2, 4, { prominence: 0.5 }))
    expect(same.map((k) => k.time)).toEqual([0, 8, 24])
  })

  it('sets the whole span at one value in one go', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 32)!
    const s = findStreamSpan(made.doc, made.spanId)!.span
    const painted = setValueBetween(setValueBetween(s, 8, 16, { prominence: 1 }), 20, 24, { prominence: 0 })
    const whole = setValueWhole(painted, { prominence: 1 })
    expect(whole.keyframes).toHaveLength(1)
    expect(valueAt(whole, 22).prominence).toBe(1)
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

  it('keeps the sound where each piece starts', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 32)!
    const shaped = { ...made.doc }
    const withValue = splitStreamSpan(
      { ...shaped, layers: shaped.layers.map((l) => (l.type === 'streams' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => setValueBetween(s, 10, 32, { prominence: 1 })) } } : l)) },
      made.spanId,
      [16],
    )
    const second = streamLayers(withValue.doc).find((l) => l.id === layerId)!.data.spans[1]
    expect(valueAt(second, 16).prominence).toBe(1)
  })

  it('leaves a span alone with nothing inside it to cut at', () => {
    const { doc, layerId } = base()
    const made = addStreamSpan(doc, layerId, 0, 8)!
    expect(splitStreamSpan(made.doc, made.spanId, [8, 20]).pieces).toBe(1)
  })
})

describe('the section strip', () => {
  it('rows come from every named guide layer, else the coarsest named layer but bars', () => {
    const { doc } = base()
    // No layer has names yet.
    expect(stripLayers(doc, null)).toEqual([])
    const named = {
      ...doc,
      layers: doc.layers.map((l) => (l.id === 'phrases' && l.type === 'segmentation' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s, k) => ({ ...s, label: `P${k + 1}` })) } } : l)),
    }
    expect(stripLayers(named, null).map((l) => l.id)).toEqual(['phrases'])
    // Guides from the bars only: the bars have no names, so the named phrases still give the strip.
    expect(stripLayers(named, ['bars']).map((l) => l.id)).toEqual(['phrases'])
    // Two named guide layers: a row each, top to bottom.
    const both = { ...named, layers: named.layers.map((l) => (l.id === 'bars' && l.type === 'segmentation' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s, k) => ({ ...s, label: String(k + 1) })) } } : l)) }
    expect(stripLayers(both, ['bars', 'phrases']).map((l) => l.id)).toEqual(['phrases', 'bars'])
    // One stray name doesn't make a layer named.
    const stray = { ...doc, layers: doc.layers.map((l) => (l.id === 'phrases' && l.type === 'segmentation' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s, k) => ({ ...s, label: k === 0 ? 'E' : null })) } } : l)) }
    expect(stripLayers(stray, null)).toEqual([])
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

describe('the beat grid as a guide', () => {
  // 120 BPM in 4: a beat every 0.5 s, a bar every 2 s, over 0–32.
  const withGrid = () => ({ ...base().doc, beatGrid: [{ id: 'g', start: 0, bpm: 120, beatsPerBar: 4 }] })

  it('gives its bar lines, or every beat, and leaves out the default layer', async () => {
    const { GRID_BARS, GRID_BEATS } = await import('@/lib/streamPaint')
    const doc = withGrid()
    const bars = guideLines(doc, [GRID_BARS])
    expect(bars.slice(0, 3)).toEqual([0, 2, 4])
    expect(bars).not.toContain(8.5)
    expect(guideLines(doc, [GRID_BEATS]).slice(0, 3)).toEqual([0, 0.5, 1])
    // With the phrases chosen too, both sets of lines.
    expect(guideLines(doc, ['phrases', GRID_BARS])).toContain(8)
  })

  it('counts for nothing without a grid', async () => {
    const { GRID_BARS } = await import('@/lib/streamPaint')
    // No grid: falls back to the default layer, as with nothing chosen.
    expect(guideLines(base().doc, [GRID_BARS])).toEqual([0, 8, 16, 24, 32])
  })
})

describe('splitting where you click', () => {
  it('picks the guide line nearest the click, strictly inside the span', async () => {
    const { guideInside } = await import('@/lib/streamPaint')
    const span = { startTime: 8, endTime: 24 }
    expect(guideInside([8, 10, 12, 14, 24], span, 11.2)).toBe(12)
    expect(guideInside([8, 24], span, 12)).toBeNull()
  })
})
