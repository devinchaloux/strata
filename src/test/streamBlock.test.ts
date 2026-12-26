/**
 * What the tools do to a block of time across streams (lib/streamBlock.ts;
 * docs/decisions.md, "Drag Selects, Then You Act").
 */
import { describe, it, expect } from 'vitest'
import { addStream, blockSteps, fromStep, streamLayers } from '@/lib/streams'
import { fillStream } from '@/lib/streamPaint'
import { rampStart, sectionLevel, setLevels } from '@/lib/streamSections'
import { clearBlock, isFlatRamp, mergeInStreams, rampBlock, sectionsCrossed, sectionsInside, setBlockLevel, sharesStream, splitBlock, stretchLabel, type StreamBlock } from '@/lib/streamBlock'
import { makeDoc, makeLayer, makeSpan } from './fixtures'
import type { StrataDocument } from '@/types/strata'

// Sections of 8 s over 0–32, and two empty streams.
function base() {
  const names = ['Verse', 'Buildup', 'Drop', 'Outro']
  const form = { ...makeLayer('form', names.map((label, k) => ({ ...makeSpan(`f${k}`, k * 8, k * 8 + 8), label })), 0), label: 'Form' }
  const one = addStream({ ...makeDoc([form]), duration: 32 }, { type: 'kick', label: 'Kick' })
  const two = addStream(one.doc, { type: 'hi-hat', label: 'Hi-hat' })
  return { doc: two.doc, kick: one.layerId, hat: two.layerId }
}
const LEVELS = [0, 1, 2]
/** A stream's sections as [start, end, step]. */
const read = (doc: StrataDocument, id: string) =>
  streamLayers(doc)
    .find((l) => l.id === id)!
    .data.spans.map((s) => [s.startTime, s.endTime, LEVELS.find((i) => Math.abs(fromStep(i, blockSteps(doc).prominence) - sectionLevel(s)) < 1e-6)])
const block = (layerIds: string[], from: number, to: number): StreamBlock => ({ layerIds, from, to })

describe('a block', () => {
  it('fills blank time in every stream it covers, at the level asked for', () => {
    const { doc, kick, hat } = base()
    const d = setBlockLevel(doc, block([kick, hat], 8, 16), 2)
    expect(read(d, kick)).toEqual([[8, 16, 2]])
    expect(read(d, hat)).toEqual([[8, 16, 2]])
  })

  it('changes only the part of a longer section inside it', () => {
    const { doc, kick, hat } = base()
    const long = setBlockLevel(doc, block([kick], 0, 32), 1)
    const b = block([kick], 8, 16)
    expect(sectionsCrossed(long, b)).toHaveLength(1)
    // Nothing starts and ends inside it yet.
    expect(sectionsInside(long, b)).toHaveLength(0)
    const d = setBlockLevel(long, b, 0)
    expect(read(d, kick)).toEqual([[0, 8, 1], [8, 16, 0], [16, 32, 1]])
    expect(read(d, hat)).toEqual([])
    expect(sectionsInside(d, b)).toHaveLength(1)
  })

  it('clears to its edges, leaving the other streams alone', () => {
    const { doc, kick, hat } = base()
    const long = setBlockLevel(doc, block([kick, hat], 0, 32), 1)
    const d = clearBlock(long, block([kick], 8, 16))
    expect(read(d, kick)).toEqual([[0, 8, 1], [16, 32, 1]])
    expect(read(d, hat)).toEqual([[0, 32, 1]])
  })

  it('splits what it crosses at the times given', () => {
    const { doc, kick, hat } = base()
    const long = setBlockLevel(doc, block([kick, hat], 0, 32), 1)
    const d = splitBlock(long, block([kick, hat], 8, 24), [8, 16, 24])
    for (const id of [kick, hat]) expect(read(d, id).map((s) => s[0])).toEqual([0, 8, 16, 24])
  })
})

describe('a ramp over a block', () => {
  it('runs from the block’s start into the louder section after it, in each stream', () => {
    const { doc, kick, hat } = base()
    const both = [kick, hat]
    const d0 = setBlockLevel(setBlockLevel(doc, block(both, 0, 16), 0), block(both, 16, 24), 2)
    // The quiet section starts before the block, so it is cut at the block's edge.
    const d = rampBlock(d0, block(both, 8, 16), (s) => s.startTime)
    for (const id of both) {
      expect(read(d, id)).toEqual([[0, 8, 0], [8, 16, 0], [16, 24, 2]])
      const mid = streamLayers(d).find((l) => l.id === id)!.data.spans[1]
      expect(rampStart(mid)).toBe(8)
      expect(isFlatRamp(mid)).toBe(false)
      expect(mid.keyframes[mid.keyframes.length - 1].prominence).toBeCloseTo(fromStep(2, 3))
    }
  })

  it('is flat while what follows is as prominent, and rises once the block is quieter', () => {
    const { doc, kick } = base()
    const b = block([kick], 8, 16)
    const flat = rampBlock(setBlockLevel(doc, block([kick], 0, 32), 1), b, (s) => s.startTime)
    expect(isFlatRamp(sectionsInside(flat, b)[0])).toBe(true)
    const quieter = setBlockLevel(flat, b, 0)
    const s = sectionsInside(quieter, b)[0]
    expect(rampStart(s)).toBe(8)
    expect(isFlatRamp(s)).toBe(false)
  })

  it('leaves alone the sections `at` passes over, and takes a ramp away with null', () => {
    const { doc, kick } = base()
    const b = block([kick], 8, 16)
    const d = setBlockLevel(doc, b, 1)
    const ramped = rampBlock(d, b, (s) => s.startTime)
    expect(rampStart(sectionsInside(rampBlock(ramped, b, () => undefined), b)[0])).toBe(8)
    expect(rampStart(sectionsInside(rampBlock(ramped, b, () => null), b)[0])).toBeNull()
  })
})

describe('merging a selection', () => {
  it('merges within each stream, and leaves a stream with one section alone', () => {
    const { doc, kick, hat } = base()
    const full = fillStream(splitBlock(setBlockLevel(doc, block([kick], 0, 32), 1), block([kick], 0, 32), [8, 16]), hat, 0, 8)
    const ids = streamLayers(full).flatMap((l) => l.data.spans.map((s) => s.id))
    expect(sharesStream(full, ids)).toBe(true)
    const r = mergeInStreams(full, ids)!
    expect(r.merged).toBe(3)
    expect(r.kept).toHaveLength(1)
    expect(read(r.doc, kick)).toEqual([[0, 32, 1]])
    expect(read(r.doc, hat)).toHaveLength(1)
  })

  it('is refused when nothing touches', () => {
    const { doc, kick } = base()
    const d = setBlockLevel(setBlockLevel(doc, block([kick], 0, 8), 1), block([kick], 16, 24), 1)
    const ids = streamLayers(d).flatMap((l) => l.data.spans.map((s) => s.id))
    expect(mergeInStreams(d, ids)).toBeNull()
    expect(sharesStream(setLevels(d, ids, 1), ids.slice(0, 1))).toBe(false)
  })
})

describe('a stretch’s name', () => {
  it('is the sections it runs over, or its times', () => {
    const { doc } = base()
    expect(stretchLabel(doc, 8, 16, null)).toBe('Buildup')
    expect(stretchLabel(doc, 8, 24, null)).toBe('Buildup–Drop')
    expect(stretchLabel(doc, 9, 24, null)).toBe('0:09–0:24')
  })
})
