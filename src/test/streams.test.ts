// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'
import {
  addGroup,
  addStream,
  addStreamSpan,
  defaultGuideLayer,
  findStreamSpan,
  followMoments,
  setStreamType,
  moveStreamBefore,
  moveStreamBeside,
  moveSharedEdge,
  touchingSpan,
  moveStreamToGroup,
  moveGroupBefore,
  streamGroups,
  removalCost,
  losesData,
  updateStreamSpan,
  fromStep,
  isAttached,
  labelStreamSpan,
  moments,
  moveStreamEnd,
  nearMoment,
  nextName,
  normalizeKeyframes,
  orderedStreams,
  removeGroup,
  renameStreamTerm,
  searchStreamTerms,
  setStreamsBlock,
  shade,
  stepName,
  stepsNamed,
  streamTerm,
  toStep,
  updateStream,
  valueAt,
} from '@/lib/streams'
import { readDocument } from '@/lib/documentLoad'
import { anchorSpans, segmentSpans } from '@/lib/layers'
import { finestLayer } from '@/lib/streamPaint'
import { slugsInUse } from '@/lib/slug'
import { widgetBlocks } from '@/lib/widgets'
import { setSpanCommentary, stackAt } from '@/widgets/written-analysis/commentary'
import { streamsLayout, prominencePath, depthStops } from '@/widgets/streams/theme'
import { exportFigureSvg } from '@/widgets/exportFigure'
import { handleStreamsKey } from '@/widgets/streams/keys'
import { moveStrand, withRamp } from '@/lib/streamSections'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { makeDoc, makeLayer, makeSpan } from './fixtures'
import type { StrataDocument, StreamSpan } from '@/types/strata'

// A document with Segments (phrases of 20 s) and one stream with one span.
function base(): { doc: StrataDocument; layerId: string; spanId: string } {
  const phrases = makeLayer('P', [makeSpan('p1', 0, 20), makeSpan('p2', 20, 40), makeSpan('p3', 40, 60)])
  const doc = makeDoc([{ ...phrases, label: 'Phrases' }])
  const made = addStream(doc, { type: 'riser', label: 'Riser' })
  const placed = addStreamSpan(made.doc, made.layerId, 10, 20)!
  return { doc: placed.doc, layerId: made.layerId, spanId: placed.spanId }
}

const span = (doc: StrataDocument, id: string): StreamSpan => findStreamSpan(doc, id)!.span

describe('stream names', () => {
  it('finds built-in names and the file’s own', () => {
    expect(streamTerm('synth-bass')?.label).toBe('Synth bass')
    expect(streamTerm('long-synth', [{ id: 'long-synth', label: 'Long synth', description: 'A held chord' }])?.definition).toBe('A held chord')
    expect(searchStreamTerms('ris').map((t) => t.id)).toContain('riser')
    expect(searchStreamTerms('tuba').map((t) => t.id)).toEqual(['tuba'])
  })
})

describe('steps', () => {
  it('maps 0–1 values to the nearest step, whatever the count', () => {
    expect(toStep(0.5, 3)).toBe(1)
    expect(toStep(0.5, 5)).toBe(2)
    expect(fromStep(4, 5)).toBe(1)
    expect(fromStep(1, 3)).toBe(0.5)
  })
})

describe('a span’s sound over time', () => {
  it('holds a value, then steps', () => {
    const s: StreamSpan = { id: 's', startTime: 0, endTime: 10, keyframes: [{ time: 0, prominence: 0, depth: 1 }, { time: 5, prominence: 1, depth: 0 }] }
    expect(valueAt(s, 4.9).prominence).toBe(0)
    expect(valueAt(s, 5).prominence).toBe(1)
  })

  it('ramps when asked', () => {
    const s: StreamSpan = { id: 's', startTime: 0, endTime: 10, keyframes: [{ time: 0, prominence: 0, depth: 0, ramp: true }, { time: 10, prominence: 1, depth: 1 }] }
    expect(valueAt(s, 5)).toEqual({ prominence: 0.5, depth: 0.5 })
  })

  it('always starts the keyframes at the span’s start', () => {
    expect(normalizeKeyframes({ startTime: 3, endTime: 9, keyframes: [{ time: 5, prominence: 1, depth: 1 }] })[0].time).toBe(3)
    expect(normalizeKeyframes({ startTime: 3, endTime: 9, keyframes: [] })).toEqual([{ time: 3, prominence: 0.5, depth: 0.5 }])
  })

  it('draws holds flat and ramps straight', () => {
    const s: StreamSpan = { id: 's', startTime: 0, endTime: 10, keyframes: [{ time: 0, prominence: 0, depth: 0 }, { time: 5, prominence: 1, depth: 1, ramp: true }, { time: 8, prominence: 0, depth: 0 }] }
    expect(prominencePath(s)).toEqual([[0, 0], [5, 0], [5, 1], [8, 0], [10, 0]])
    // The gradient as drawn when depth shows; while it is set aside, full strength end to end.
    expect(depthStops(s, true).map((x) => x.offset)).toEqual([0, 0.5, 0.5, 0.8, 1])
    const flat = depthStops(s)
    expect(flat.map((x) => x.offset)).toEqual([0, 1])
    expect(flat[0].opacity).toBe(flat[1].opacity)
  })
})

describe('moments and ends', () => {
  it('collects Segments boundaries and other streams’ ends', () => {
    const { doc, spanId } = base()
    expect(moments(doc, spanId)).toEqual([0, 20, 40, 60])
    expect(moments(doc)).toContain(10)
  })

  it('tells an attached end from a near miss', () => {
    expect(isAttached(20, [0, 20])).toBe(true)
    expect(nearMoment(19.7, [0, 20])).toBe(20)
    expect(nearMoment(19, [0, 20])).toBeNull()
    expect(nearMoment(20, [0, 20])).toBeNull()
  })

  it('moves an end within its neighbours and drops keyframes past it', () => {
    const { doc, spanId } = base()
    // A ramp from 12 to the end, whose end keyframe sits at 20.
    const withKey = { ...doc, layers: doc.layers.map((l) => (l.type === 'streams' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => withRamp(s, 12)) } } : l)) }
    const moved = moveStreamEnd(withKey, spanId, 'end', 15)
    expect(span(moved, spanId).endTime).toBe(15)
    expect(span(moved, spanId).keyframes.every((k) => k.time < 15)).toBe(true)
    expect(span(moveStreamEnd(doc, spanId, 'start', 25), spanId).startTime).toBeCloseTo(19.9)
  })

  it('starts the guides on the layer nearest phrase length', () => {
    const bars = makeLayer('B', Array.from({ length: 30 }, (_, i) => makeSpan(`b${i}`, i * 2, i * 2 + 2)))
    const sections = makeLayer('S', [makeSpan('s1', 0, 60)])
    const phrases = makeLayer('P', [makeSpan('p1', 0, 15), makeSpan('p2', 15, 30), makeSpan('p3', 30, 45), makeSpan('p4', 45, 60)])
    expect(defaultGuideLayer(makeDoc([bars, sections, phrases]))?.id).toBe('P')
  })
})

describe('streams and spans', () => {
  it('opens a new row for an overlapping span, and reuses it next time', () => {
    const { doc, layerId } = base()
    const a = addStreamSpan(doc, layerId, 15, 30)!
    expect(a.layerId).not.toBe(layerId)
    const row = a.doc.layers.find((l) => l.id === a.layerId)!
    expect(row.label).toBe('Riser 2')
    const b = addStreamSpan(a.doc, layerId, 12, 18)!
    expect(b.layerId).not.toBe(layerId)
    expect(b.doc.layers.find((l) => l.id === b.layerId)!.label).toBe('Riser 3')
    const c = addStreamSpan(a.doc, layerId, 30, 35)!
    expect(c.layerId).toBe(layerId)
    expect(nextName('Vocal 9')).toBe('Vocal 10')
  })

  it('refuses a span too short to keep', () => {
    const { doc, layerId } = base()
    expect(addStreamSpan(doc, layerId, 30, 30.01)).toBeNull()
  })

  it('groups streams, shades them, and keeps them when a group goes', () => {
    const { doc, layerId } = base()
    const g = addGroup(doc, 'Effects', '#be123c')
    const grouped = updateStream(g.doc, layerId, { group: g.groupId })
    const second = addStream(grouped, { type: 'sweep', label: 'Sweep', group: g.groupId })
    expect(orderedStreams(second.doc).map((l) => l.label)).toEqual(['Sweep', 'Riser'])
    expect(shade('#be123c', 1)).not.toBe('#be123c')
    const rows = streamsLayout(second.doc).rows
    expect(rows[0]).toMatchObject({ kind: 'group' })
    const gone = removeGroup(second.doc, g.groupId)
    expect(orderedStreams(gone).every((l) => l.data.group === null)).toBe(true)
  })

  it('keeps the step count on the block, and the data at 0–1', () => {
    const { doc } = base()
    const five = setStreamsBlock(doc, { steps: { prominence: 5, depth: 5 } })
    expect(widgetBlocks(five).find((w) => w.type === 'streams')?.steps).toEqual({ prominence: 5, depth: 5 })
  })
})

describe('commentary and links', () => {
  it('gives a labelled stream span a slug in the one namespace, and a place in the stack', () => {
    const { doc, spanId } = base()
    const labelled = labelStreamSpan(doc, spanId, 'Into the drop', slugsInUse(doc))
    expect(span(labelled, spanId).slug).toBe('into-the-drop')
    expect(slugsInUse(labelled)).toContain('into-the-drop')
    expect(anchorSpans(labelled).some((s) => s.id === spanId)).toBe(true)
    // Not in the stack until it has commentary, or is being written about.
    expect(stackAt(labelled, 15).some((r) => r.span.id === spanId)).toBe(false)
    expect(stackAt(labelled, 15, spanId).some((r) => r.span.id === spanId)).toBe(true)
    const commented = setSpanCommentary(labelled, spanId, 'The riser climbs.', () => 'b1')
    expect(stackAt(commented, 15).find((r) => r.span.id === spanId)?.block?.text).toBe('The riser climbs.')
  })
})

describe('the file', () => {
  const schema = JSON.parse(readFileSync(resolve(__dirname, '../../schema/strata.schema.json'), 'utf8'))
  const ajv = new Ajv({ allErrors: true, strict: false })
  addFormats(ajv)
  const validate = ajv.compile(schema)

  it('is valid against the schema and reads back the same', () => {
    const { doc, spanId } = base()
    const g = addGroup(doc, 'Effects', '#be123c')
    const full = setStreamsBlock(g.doc, { steps: { prominence: 5, depth: 3 } })
    // The test's Segments layer uses short ids the schema rejects; the streams are the app's own.
    const ok = validate({ ...full, layers: full.layers.filter((l) => l.type === 'streams') })
    expect(ok ? [] : validate.errors?.map((e) => `${e.instancePath} ${e.message}`)).toEqual([])
    const back = readDocument(JSON.parse(JSON.stringify(full))).doc
    expect(span(back, spanId)).toEqual(span(full, spanId))
    expect(widgetBlocks(back).find((w) => w.type === 'streams')?.groups?.[0].label).toBe('Effects')
  })

  it('clamps values and drops a span with no usable time when reading', () => {
    const { doc, layerId } = base()
    const raw = JSON.parse(JSON.stringify(doc))
    const layer = raw.layers.find((l: { id: string }) => l.id === layerId)
    layer.data.spans[0].keyframes[0].prominence = 7
    layer.data.spans.push({ id: 'bad', startTime: 5, endTime: 2, keyframes: [] })
    const { doc: back, notices } = readDocument(raw)
    const s = (back.layers.find((l) => l.id === layerId) as { data: { spans: StreamSpan[] } }).data.spans
    expect(s).toHaveLength(1)
    expect(s[0].keyframes[0].prominence).toBe(1)
    expect(notices.join(' ')).toMatch(/no usable time/)
  })
})

describe('export', () => {
  it('stacks Streams with Segments, names written on the figure', async () => {
    const { doc } = base()
    const svg = await exportFigureSvg(doc, { start: 0, end: 60, width: 600, includeMarkers: false, includeAxis: true })
    // Streams sit under Segments by default ("Streams UI Pass"), so the figure stacks them that way.
    expect(svg).toContain('Segments and Streams')
    expect(svg).toContain('>Riser<')
    expect(svg).toContain('linearGradient')
    expect(svg).not.toContain('var(--')
  })
})

describe('keys while Streams is being edited', () => {
  beforeEach(() => {
    const { doc } = base()
    useDocumentStore.getState().loadDocument(doc)
  })
  const press = (key: string, extra: Partial<KeyboardEventInit> = {}) => new KeyboardEvent('keydown', { key, cancelable: true, ...extra })

  it('do nothing while Segments is the widget being edited', () => {
    useUIStore.getState().setActiveWidget('segmentation')
    expect(handleStreamsKey(press('b'), () => 30)).toBe(false)
  })

  it('B starts a span and B again ends it, in the selected stream', () => {
    const layerId = useDocumentStore.getState().document!.layers.find((l) => l.type === 'streams')!.id
    useUIStore.getState().selectStream(layerId, null)
    let t = 30
    expect(handleStreamsKey(press('b'), () => t)).toBe(true)
    t = 38
    handleStreamsKey(press('b'), () => t)
    const doc = useDocumentStore.getState().document!
    const spans = (doc.layers.find((l) => l.id === layerId) as { data: { spans: StreamSpan[] } }).data.spans
    expect(spans.map((s) => [s.startTime, s.endTime])).toEqual([[10, 20], [30, 38]])
    expect(useUIStore.getState().streamSpanId).toBe(spans[1].id)
  })

  it('1 2 3 set the selected sections’ prominence; ↑ and ↓ move between streams, not levels', () => {
    const doc = useDocumentStore.getState().document!
    const layer = doc.layers.find((l) => l.type === 'streams') as { id: string; data: { spans: StreamSpan[] } }
    const id = layer.data.spans[0].id
    useUIStore.getState().selectStream(layer.id, id)
    handleStreamsKey(press('3'), () => 10)
    expect(valueAt(span(useDocumentStore.getState().document!, id), 10).prominence).toBe(1)
    handleStreamsKey(press('ArrowUp'), () => 10)
    expect(valueAt(span(useDocumentStore.getState().document!, id), 10).prominence).toBe(1)
  })
})

describe('keys that fall through to Segments while Streams is being edited', () => {
  const press = (key: string, extra: Partial<KeyboardEventInit> = {}) => new KeyboardEvent('keydown', { key, cancelable: true, ...extra })
  beforeEach(() => {
    const { doc } = base()
    useDocumentStore.getState().loadDocument(doc)
    useUIStore.getState().clearSelection()
    useUIStore.getState().selectStream(doc.layers.find((l) => l.type === 'streams')!.id, null)
  })

  it('Q and / always; B, R, S, the arrows and Delete never', () => {
    useUIStore.getState().selectSpan('p1')
    for (const k of ['q', '/', '=', 'Enter']) expect(handleStreamsKey(press(k), () => 30)).toBe(false)
    for (const k of ['b', 'r', 's', 'ArrowLeft', 'ArrowUp', 'Delete']) expect(handleStreamsKey(press(k), () => 30)).toBe(true)
  })

  it('1 to 9 and ⌘J go to the block with the selection', () => {
    expect(handleStreamsKey(press('1'), () => 30)).toBe(true)
    useUIStore.getState().selectSpan('p1')
    expect(handleStreamsKey(press('1'), () => 30)).toBe(false)
    expect(handleStreamsKey(press('j', { metaKey: true }), () => 30)).toBe(false)
    useUIStore.getState().setStreamRange({ from: 0, to: 10, label: 'A' })
    expect(handleStreamsKey(press('1'), () => 30)).toBe(true)
  })
})

describe('the strip’s one row', () => {
  it('is the layer cut into the most sections', () => {
    const { doc } = base()
    const [first] = doc.layers.filter((l) => l.type === 'segmentation')
    const one = { ...first, id: 'one', data: { spans: segmentSpans(first).slice(0, 1) } } as typeof first
    expect(finestLayer([one, first])?.id).toBe(first.id)
    expect(finestLayer([])).toBeUndefined()
  })
})

describe('the widget being edited', () => {
  it('becomes Streams with a stream span, and stays Streams when a Segments span is selected', () => {
    const ui = useUIStore.getState()
    ui.selectStream('row', 'span')
    ui.setStreamPendingStart(12)
    expect(useUIStore.getState().activeWidget).toBe('streams')
    useUIStore.getState().selectSpan('p1')
    // The section is let go, but the stream in hand and a section being tapped in carry on.
    expect(useUIStore.getState()).toMatchObject({ activeWidget: 'streams', streamSpanId: null, streamSpanIds: [], streamLayerId: 'row', streamLayerIds: ['row'], streamPendingStart: 12, selectedSpanIds: ['p1'] })
    // Switched on purpose, Segments takes over and lets go of the rest.
    useUIStore.getState().setActiveWidget('segmentation')
    useUIStore.getState().selectSpan('p1')
    expect(useUIStore.getState()).toMatchObject({ activeWidget: 'segmentation', streamLayerIds: [], streamPendingStart: null, selectedSpanIds: ['p1'] })
    useUIStore.getState().selectStream('row', 'span')
    expect(useUIStore.getState().selectedSpanIds).toEqual([])
  })
})

describe('attached ends follow their moment', () => {
  // Phrases 0–20–40–60; a riser 10–20 ending on the 20 s boundary, a pad 40–60 on two.
  function withPad() {
    const { doc, layerId, spanId } = base()
    const pad = addStream(doc, { type: 'pad', label: 'Pad' })
    const placed = addStreamSpan(pad.doc, pad.layerId, 40, 60)!
    return { doc: placed.doc, riser: spanId, pad: placed.spanId, riserLayer: layerId }
  }

  it('moves an end on a moved boundary, and stretches its keyframes', () => {
    const { doc, riser } = withPad()
    const keyed = { ...doc, layers: doc.layers.map((l) => (l.type === 'streams' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => (s.id === riser ? withRamp(s, 15) : s)) } } : l)) }
    const moved = { ...keyed, layers: keyed.layers.map((l) => (l.type === 'segmentation' ? { ...l, data: { spans: l.data.spans.map((s) => (s.id === 'p1' ? { ...s, endTime: 22 } : s.id === 'p2' ? { ...s, startTime: 22 } : s)) } } : l)) }
    const after = followMoments(keyed, moved)
    const s = span(after, riser)
    expect([s.startTime, s.endTime]).toEqual([10, 22])
    // A ramp from 15 to the end (20) stretches to run from 16 to 22.
    expect(s.keyframes.map((k) => k.time)).toEqual([10, 16, 22])
  })

  it('leaves an end alone when another boundary still sits at the old time, or it was left short', () => {
    const { doc, riser } = withPad()
    const second = makeLayer('Q', [makeSpan('q1', 0, 20), makeSpan('q2', 20, 60)])
    const both = { ...doc, layers: [...doc.layers, second] }
    const moved = { ...both, layers: both.layers.map((l) => (l.id === 'P' && l.type === 'segmentation' ? { ...l, data: { spans: l.data.spans.map((s) => (s.id === 'p1' ? { ...s, endTime: 22 } : s.id === 'p2' ? { ...s, startTime: 22 } : s)) } } : l)) }
    expect(span(followMoments(both, moved), riser).endTime).toBe(20)
    const short = updateStreamSpan(doc, riser, (s) => ({ ...s, endApart: true }))
    const movedShort = { ...short, layers: short.layers.map((l) => (l.type === 'segmentation' ? { ...l, data: { spans: l.data.spans.map((s) => (s.id === 'p1' ? { ...s, endTime: 22 } : s.id === 'p2' ? { ...s, startTime: 22 } : s)) } } : l)) }
    expect(span(followMoments(short, movedShort), riser).endTime).toBe(20)
  })

  it('returns the same document when no Segments layer changed', () => {
    const { doc } = withPad()
    const renamed = { ...doc, title: 'Other' }
    expect(followMoments(doc, renamed)).toBe(renamed)
  })

  it('happens on a real edit in the store, as one undo step with it', () => {
    const { doc, pad } = withPad()
    const store = useDocumentStore.getState()
    store.loadDocument(doc)
    useDocumentStore.temporal.getState().clear()
    useDocumentStore.getState().setAdjacentBoundary('P', 'p2', 'p3', 45)
    expect(span(useDocumentStore.getState().document!, pad).startTime).toBe(45)
    useDocumentStore.temporal.getState().undo()
    expect(span(useDocumentStore.getState().document!, pad).startTime).toBe(40)
  })
})

describe('moving, renaming and reordering', () => {
  it('moves a whole strand within its neighbours, its ramp along', () => {
    const { doc, layerId, spanId } = base()
    const two = addStreamSpan(doc, layerId, 30, 40)!.doc
    const keyed = updateStreamSpan(two, spanId, (s) => withRamp(s, 15))
    const moved = moveStrand(keyed, spanId, 12)
    expect([span(moved, spanId).startTime, span(moved, spanId).endTime]).toEqual([12, 22])
    expect(span(moved, spanId).keyframes.map((k) => k.time)).toEqual([12, 17, 22])
    // Stopped by the next section (30–40): a 10 s strand can start at 20 at the latest.
    expect(span(moveStrand(keyed, spanId, 25), spanId).startTime).toBe(20)
  })

  it('renames a stream with its type, unless the analyst named it', () => {
    const { doc, layerId } = base()
    expect(setStreamType(doc, layerId, 'sweep').layers.find((l) => l.id === layerId)?.label).toBe('Sweep')
    const named = updateStream(doc, layerId, { label: 'The big one' })
    expect(setStreamType(named, layerId, 'sweep').layers.find((l) => l.id === layerId)?.label).toBe('The big one')
  })

  it('reorders streams and groups, a dropped stream joining its target’s group', () => {
    const { doc, layerId } = base()
    const g = addGroup(doc, 'Drums', '#92400e')
    const kick = addStream(g.doc, { type: 'kick', label: 'Kick', group: g.groupId })
    const pad = addStream(kick.doc, { type: 'pad', label: 'Pad' })
    const moved = moveStreamBefore(pad.doc, pad.layerId, kick.layerId)
    expect(orderedStreams(moved).map((l) => [l.label, l.data.group])).toEqual([['Pad', g.groupId], ['Kick', g.groupId], ['Riser', null]])
    const joined = moveStreamToGroup(pad.doc, layerId, g.groupId)
    expect(orderedStreams(joined)[0].label).toBe('Riser')
    const g2 = addGroup(pad.doc, 'Synths', '#0f766e')
    expect(streamGroups(moveGroupBefore(g2.doc, g2.groupId, g.groupId)).map((x) => x.label)).toEqual(['Synths', 'Drums'])
  })

  it('drops below a group’s last stream into the end of that group', () => {
    const { doc } = base()
    const g = addGroup(doc, 'Drums', '#92400e')
    const kick = addStream(g.doc, { type: 'kick', label: 'Kick', group: g.groupId })
    const snare = addStream(kick.doc, { type: 'snare', label: 'Snare', group: g.groupId })
    const ordered = moveStreamBefore(snare.doc, snare.layerId, kick.layerId)
    // Riser, ungrouped, dropped under the group's last stream (Kick).
    const riser = orderedStreams(ordered).find((l) => l.label === 'Riser')!
    const moved = moveStreamBeside(ordered, riser.id, kick.layerId, 'after')
    expect(orderedStreams(moved).map((l) => [l.label, l.data.group])).toEqual([['Snare', g.groupId], ['Kick', g.groupId], ['Riser', g.groupId]])
  })
})

describe('a shared edge', () => {
  it('moves for both spans of a stream that touch, as a Segments boundary does', () => {
    const { doc, layerId, spanId } = base()
    const a = addStreamSpan(doc, layerId, 20, 30)!
    const b = addStreamSpan(a.doc, layerId, 30, 40)!
    expect(touchingSpan(b.doc, a.spanId, 'end')?.id).toBe(b.spanId)
    expect(touchingSpan(b.doc, spanId, 'start')).toBeNull()
    const later = moveSharedEdge(b.doc, a.spanId, b.spanId, 34)
    expect([findStreamSpan(later, a.spanId)!.span.endTime, findStreamSpan(later, b.spanId)!.span.startTime]).toEqual([34, 34])
    const earlier = moveSharedEdge(b.doc, a.spanId, b.spanId, 25)
    expect([findStreamSpan(earlier, a.spanId)!.span.endTime, findStreamSpan(earlier, b.spanId)!.span.startTime]).toEqual([25, 25])
    // Never past the far end of either.
    expect(findStreamSpan(moveSharedEdge(b.doc, a.spanId, b.spanId, 99), b.spanId)!.span.startTime).toBeCloseTo(39.9)
  })
})

describe('removing', () => {
  it('counts what would go, and keeps commentary on its time', () => {
    const { doc, layerId, spanId } = base()
    const commented = setSpanCommentary(doc, spanId, 'The riser.', () => 'b1')
    const cost = removalCost(commented, [layerId])
    expect(cost).toEqual({ layers: 1, spans: 1, commentary: 1 })
    expect(losesData(cost)).toBe(true)
    expect(losesData(removalCost(commented, []))).toBe(false)
    useDocumentStore.getState().loadDocument(commented)
    useDocumentStore.getState().removeWidget('streams')
    const after = useDocumentStore.getState().document!
    expect(after.layers.some((l) => l.type === 'streams')).toBe(false)
    const blocks = after.layers.flatMap((l) => (l.type === 'written-analysis' ? l.data.blocks : []))
    expect(blocks.map((b) => [b.text, b.anchor])).toEqual([['The riser.', { start: 10, end: 20 }]])
  })
})

// Renaming the file's own term ("Renaming Your Own Stream Terms").
describe('renameStreamTerm', () => {
  function withOwn() {
    const doc = makeDoc([])
    const own = { ...doc, vocabulary: { ...doc.vocabulary, streamTypes: [{ id: 'synth-arp', label: 'Synth Arp', kind: 'span' as const }] } }
    const a = addStream(own, { type: 'synth-arp', label: 'Synth Arp' })
    const b = addStream(a.doc, { type: 'synth-arp', label: 'High arp' })
    return { doc: b.doc, followId: a.layerId, namedId: b.layerId }
  }
  const label = (doc: StrataDocument, id: string) => doc.layers.find((l) => l.id === id)?.label

  it('renames the term, keeps its id, and the streams still named after it follow', () => {
    const { doc, followId, namedId } = withOwn()
    const next = renameStreamTerm(doc, 'synth-arp', ' Synth arp ')
    expect(next.vocabulary.streamTypes).toEqual([{ id: 'synth-arp', label: 'Synth arp', kind: 'span' }])
    expect(label(next, followId)).toBe('Synth arp')
    expect(label(next, namedId)).toBe('High arp')
  })

  it('leaves built-in terms and empty names alone', () => {
    const { doc } = withOwn()
    expect(renameStreamTerm(doc, 'riser', 'Rizer')).toBe(doc)
    expect(renameStreamTerm(doc, 'synth-arp', '  ')).toBe(doc)
  })
})

describe('step names', () => {
  it('names 3 and 5 prominence steps, and numbers the rest', () => {
    expect([0, 1, 2].map((i) => stepName('prominence', i, 3))).toEqual(['Background', 'Middle', 'Foreground'])
    expect([0, 1, 2, 3, 4].map((i) => stepName('prominence', i, 5))).toEqual(['Background', 'Low', 'Middle', 'High', 'Foreground'])
    expect(stepName('prominence', 3, 7)).toBe('4 of 7')
    expect(stepsNamed('prominence', 5)).toBe(true)
    expect(stepsNamed('prominence', 7)).toBe(false)
    expect(stepsNamed('depth', 5)).toBe(false)
  })
})
