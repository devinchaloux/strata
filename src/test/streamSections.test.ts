/**
 * A stream is made of sections (lib/streamSections.ts; docs/decisions.md,
 * "Streams Are Made of Sections"): old files cut into sections when they
 * open, ramps from a chosen point into what follows, merging, moving a
 * strand, Shift+B, and grouping streams (lib/streamGroups.ts), with the
 * three lists of names (lib/streamVocab.ts).
 */
import { describe, it, expect } from 'vitest'
import { addGroup, addStream, addStreamSpan, findStreamSpan, orderedStreams, streamGroups, streamLayers, streamTerm, valueAt } from '@/lib/streams'
import { endSectionAt, mergeSections, moveStrand, normalizeStreams, rampStart, sectionize, sectionLevel, setLevels, strandOf, syncRamps, withRamp } from '@/lib/streamSections'
import { splitStreamSpan } from '@/lib/streamPaint'
import { groupByFamily, groupStreams } from '@/lib/streamGroups'
import { findStreamTerm, searchStreamVocab, withOwnTerm } from '@/lib/streamVocab'
import { readDocument } from '@/lib/documentLoad'
import { setSpanCommentary } from '@/widgets/written-analysis/commentary'
import { makeDoc } from './fixtures'
import type { StrataDocument, StreamSpan } from '@/types/strata'

function base(): { doc: StrataDocument; layerId: string } {
  const doc = { ...makeDoc([]), duration: 60 }
  const made = addStream(doc, { type: 'strings', label: 'Strings' })
  return { doc: made.doc, layerId: made.layerId }
}
const spansOf = (doc: StrataDocument, layerId: string) => streamLayers(doc).find((l) => l.id === layerId)!.data.spans
const times = (doc: StrataDocument, layerId: string) => spansOf(doc, layerId).map((s) => [s.startTime, s.endTime])

/** Two touching sections, 0–10 at the middle and 10–20 at the top. */
function two() {
  const { doc, layerId } = base()
  const a = addStreamSpan(doc, layerId, 0, 10)!
  const b = addStreamSpan(a.doc, layerId, 10, 20)!
  const d = setLevels(b.doc, [b.spanId], 1)
  return { doc: d, layerId, a: a.spanId, b: b.spanId }
}

describe('a file from before sections', () => {
  const old: StreamSpan = {
    id: 'old',
    startTime: 0,
    endTime: 40,
    type: null,
    label: 'Arp',
    keyframes: [
      { time: 0, prominence: 0.5, depth: 0.5 },
      { time: 10, prominence: 1, depth: 0.5 },
      { time: 20, prominence: 1, depth: 0.5, ramp: true },
      { time: 30, prominence: 0, depth: 0.5 },
    ],
  }

  it('is cut into a section at each change, the first keeping the id and the words', () => {
    const pieces = sectionize(old)
    expect(pieces.map((p) => [p.startTime, p.endTime])).toEqual([[0, 10], [10, 30], [30, 40]])
    expect(pieces[0].id).toBe('old')
    expect(pieces[0].label).toBe('Arp')
    expect(pieces[1].label).toBeNull()
    expect(pieces.map((p) => sectionLevel(p))).toEqual([0.5, 1, 0])
    // The ramp starts at 20, inside the second section, and runs into the third's level.
    expect(rampStart(pieces[1])).toBe(20)
    expect(valueAt(pieces[1], 25).prominence).toBeCloseTo(0.5)
  })

  it('sounds the same after as before, everywhere', () => {
    const pieces = sectionize(old)
    for (const t of [1, 9, 11, 19, 21, 25, 29, 31, 39]) {
      const p = pieces.find((x) => x.startTime <= t && x.endTime > t)!
      expect(valueAt(p, t).prominence).toBeCloseTo(valueAt(old, t).prominence)
    }
  })

  it('opens as sections, keeping the role and dropping a pattern it can’t draw', () => {
    const { doc, layerId } = base()
    const file = {
      ...doc,
      layers: doc.layers.map((l) => (l.id === layerId && l.type === 'streams' ? { ...l, data: { ...l.data, spans: [{ ...old, role: 'melody' }] } } : l)),
      widgets: [{ type: 'segmentation' }, { type: 'streams', patterns: { pizzicato: 'dots', arco: 'zigzag' } }],
    }
    const read = readDocument(JSON.parse(JSON.stringify(file))).doc
    expect(times(read, layerId)).toEqual([[0, 10], [10, 30], [30, 40]])
    expect(spansOf(read, layerId).every((s) => s.role === 'melody')).toBe(true)
    expect(read.widgets?.find((w) => w.type === 'streams')?.patterns).toEqual({ pizzicato: 'dots' })
  })
})

describe('ramps', () => {
  it('run from the chosen point into the next section’s level, or to silence at the end', () => {
    const { doc, layerId, a, b } = two()
    const ramped = normalizeStreams({ ...doc, layers: doc.layers.map((l) => (l.type === 'streams' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => (s.id === a ? withRamp(s, 5) : s)) } } : l)) })
    const s = findStreamSpan(ramped, a)!.span
    expect(rampStart(s)).toBe(5)
    expect(valueAt(s, 3).prominence).toBe(0.5)
    expect(valueAt(s, 7.5).prominence).toBeCloseTo(0.75)
    // The next section's level changes: the ramp follows it.
    const lower = setLevels(ramped, [b], 0)
    expect(valueAt(findStreamSpan(lower, a)!.span, 7.5).prominence).toBeCloseTo(0.25)
    // The last section of a strand fades out.
    const fade = syncRamps(spansOf(lower, layerId).map((x) => (x.id === b ? withRamp(x, 10) : x)))
    expect(valueAt(fade.find((x) => x.id === b)!, 20).prominence).toBe(0)
  })

  it('stay inside their section', () => {
    const { doc, a } = two()
    const s = withRamp(findStreamSpan(doc, a)!.span, 99)
    expect(rampStart(s)!).toBeLessThan(10)
  })
})

describe('merging', () => {
  it('joins touching sections into the first, with its id', () => {
    const { doc, layerId, a, b } = two()
    const r = mergeSections(doc, [b, a])!
    expect(r.kept).toBe(a)
    expect(times(r.doc, layerId)).toEqual([[0, 20]])
  })

  it('moves the one piece of commentary onto the merged section, and refuses two', () => {
    const { doc, a, b } = two()
    const one = setSpanCommentary(doc, b, 'The strings swell.', () => 'c1')
    const r = mergeSections(one, [a, b])!
    const block = r.doc.layers.flatMap((l) => (l.type === 'written-analysis' ? l.data.blocks : []))[0]
    expect('spanId' in block.anchor && block.anchor.spanId).toBe(a)
    const both = setSpanCommentary(one, a, 'Quiet first.', () => 'c2')
    expect(mergeSections(both, [a, b])).toBeNull()
  })

  it('refuses sections that don’t touch', () => {
    const { doc, layerId } = base()
    const a = addStreamSpan(doc, layerId, 0, 10)!
    const b = addStreamSpan(a.doc, layerId, 12, 20)!
    expect(mergeSections(b.doc, [a.spanId, b.spanId])).toBeNull()
  })
})

describe('strands', () => {
  it('move whole, clear of the stream’s other sections', () => {
    const { doc, layerId, a, b } = two()
    const other = addStreamSpan(doc, layerId, 30, 40)!
    expect(strandOf(other.doc, b).map((s) => s.id)).toEqual([a, b])
    const moved = moveStrand(other.doc, b, 15)
    expect(times(moved, layerId)).toEqual([[5, 15], [15, 25], [30, 40]])
    // Stops against the next section.
    expect(times(moveStrand(other.doc, a, 25), layerId)).toEqual([[10, 20], [20, 30], [30, 40]])
  })

  it('Shift+B ends the section under the playhead there', () => {
    const { doc, layerId, a } = two()
    expect(times(endSectionAt(doc, layerId, 4)!, layerId)).toEqual([[0, 4], [10, 20]])
    expect(findStreamSpan(endSectionAt(doc, layerId, 4)!, a)).not.toBeNull()
    expect(endSectionAt(doc, layerId, 25)).toBeNull()
  })

  it('a split keeps how the stream plays in both pieces', () => {
    const { doc, layerId, a } = two()
    const played = { ...doc, layers: doc.layers.map((l) => (l.type === 'streams' ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => (s.id === a ? { ...s, type: 'pizzicato' } : s)) } } : l)) }
    const r = splitStreamSpan(played, a, [5])
    expect(spansOf(r.doc, layerId).filter((s) => s.startTime < 10).map((s) => s.type)).toEqual(['pizzicato', 'pizzicato'])
  })
})

describe('groups', () => {
  it('⌘G groups the selected streams together, named after their family when they share one', () => {
    let doc = base().doc
    const pad = addStream(doc, { type: 'pad', label: 'Synth pad' })
    const arp = addStream(pad.doc, { type: 'arpeggio', label: 'Synth arpeggio' })
    doc = arp.doc
    const before = orderedStreams(doc).filter((l) => l.id === pad.layerId || l.id === arp.layerId).map((l) => l.label)
    const r = groupStreams(doc, [pad.layerId, arp.layerId], () => '#0e7490')
    expect(streamGroups(r.doc).map((g) => g.label)).toEqual(['Synths'])
    // Together, in the order they had.
    expect(orderedStreams(r.doc).filter((l) => l.data.group === r.groupId).map((l) => l.label)).toEqual(before)
    // Mixed families: a numbered name.
    const mixed = groupStreams(doc, [pad.layerId, orderedStreams(doc).find((l) => l.label === 'Strings')!.id], () => '#000000')
    expect(streamGroups(mixed.doc)[0].label).toBe('Group 1')
  })

  it('Group by family puts every stream with a family in its group, leaving grouped ones be', () => {
    const { doc } = base()
    const kept = addGroup(doc, 'Mine', '#123456')
    const kick = addStream(kept.doc, { type: 'kick', label: 'Kick', group: kept.groupId })
    const snare = addStream(kick.doc, { type: 'snare', label: 'Snare' })
    const r = groupByFamily(snare.doc)
    expect(r.moved).toBe(2)
    expect(streamGroups(r.doc).map((g) => g.label).sort()).toEqual(['Drums', 'Mine', 'Strings'])
    expect(orderedStreams(r.doc).find((l) => l.label === 'Kick')!.data.group).toBe(kept.groupId)
  })
})

describe('names', () => {
  it('renamed terms keep their ids, and retired ones still name old files', () => {
    expect(streamTerm('arpeggio')?.label).toBe('Synth arpeggio')
    expect(streamTerm('pad')?.label).toBe('Synth pad')
    expect(streamTerm('pizzicato-strings')?.label).toBe('Pizzicato strings')
    // …but the menus no longer offer them.
    expect(searchStreamVocab('instrument', 'pizz').map((t) => t.id)).toEqual([])
    expect(searchStreamVocab('playing', 'pizz').map((t) => t.id)).toEqual(['pizzicato'])
  })

  it('ways of playing and roles have their own lists, and a file its own names in each', () => {
    expect(findStreamTerm('role', 'countermelody')?.label).toBe('Countermelody')
    expect(findStreamTerm('playing', 'open')?.family).toBe('Drums')
    const { doc } = base()
    const own = withOwnTerm(doc, 'role', { id: 'anthem-line', label: 'Anthem line', kind: 'span' })
    expect(findStreamTerm('role', 'anthem-line', own.vocabulary.streamRoles)?.label).toBe('Anthem line')
    expect(withOwnTerm(own, 'role', { id: 'anthem-line', label: 'Again', kind: 'span' })).toBe(own)
  })
})
