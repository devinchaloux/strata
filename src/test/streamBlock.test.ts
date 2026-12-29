/**
 * What is done to boxes, or a block of time, across streams
 * (lib/streamBlock.ts; docs/decisions.md, "Drag Selects, Then You Act" and
 * "Streams Is a Chart You Fill In").
 */
import { describe, it, expect } from 'vitest'
import { addStream, blockSteps, fromStep, streamLayers } from '@/lib/streams'
import { fillStream } from '@/lib/streamPaint'
import { rampDirection, rampStart, sectionLevel } from '@/lib/streamSections'
import { clearBlock, copyBlock, edgeAfter, edgesAt, mergeInStreams, moveEdges, rampBlock, reach, sectionsCrossed, sectionsInside, setBlockLevel, splitBlock, type StreamBlock } from '@/lib/streamBlock'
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
    const d = rampBlock(d0, block(both, 8, 16), 'up')
    for (const id of both) {
      expect(read(d, id)).toEqual([[0, 8, 0], [8, 16, 0], [16, 24, 2]])
      const mid = streamLayers(d).find((l) => l.id === id)!.data.spans[1]
      expect(rampStart(mid)).toBe(8)
      expect(mid.keyframes[mid.keyframes.length - 1].prominence).toBeCloseTo(fromStep(2, 3))
    }
  })

  it('goes up or down as asked, even where what follows is as prominent', () => {
    const { doc, kick } = base()
    const b = block([kick], 8, 16)
    const held = setBlockLevel(doc, block([kick], 0, 32), 1)
    expect(rampDirection(sectionsInside(rampBlock(held, b, 'up'), b)[0])).toBe('up')
    expect(rampDirection(sectionsInside(rampBlock(held, b, 'down'), b)[0])).toBe('down')
  })

  it('goes away with null, cutting nothing', () => {
    const { doc, kick } = base()
    const b = block([kick], 8, 16)
    const ramped = rampBlock(setBlockLevel(doc, b, 1), b, 'up')
    expect(rampStart(sectionsInside(rampBlock(ramped, b, null), b)[0])).toBeNull()
    expect(read(rampBlock(ramped, block([kick], 10, 12), null), kick)).toHaveLength(1)
  })
})

describe('merging a selection', () => {
  it('merges within each stream, and leaves a stream with one section alone', () => {
    const { doc, kick, hat } = base()
    const full = fillStream(splitBlock(setBlockLevel(doc, block([kick], 0, 32), 1), block([kick], 0, 32), [8, 16]), hat, 0, 8)
    const ids = streamLayers(full).flatMap((l) => l.data.spans.map((s) => s.id))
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
  })
})

describe('boxes', () => {
  const boxes = (layerIds: string[], from: number, to: number, cuts: number[] = []): StreamBlock => ({ layerIds, from, to, cuts })
  const layerOf = (doc: StrataDocument, id: string) => streamLayers(doc).find((l) => l.id === id)!

  it('keep an entrance placed just off the line when they are filled again', () => {
    const { doc, kick } = base()
    const filled = setBlockLevel(doc, boxes([kick], 8, 16), 1)
    const early = moveEdges(filled, [kick], 8, 7.88)
    expect(read(early, kick)).toEqual([[7.88, 16, 1]])
    expect(reach(layerOf(early, kick), boxes([kick], 8, 16))).toEqual([7.88, 16])
    expect(read(setBlockLevel(early, boxes([kick], 8, 16), 2), kick)).toEqual([[7.88, 16, 2]])
    // Selected without columns, the block is exactly the time asked for.
    expect(reach(layerOf(early, kick), block([kick], 8, 16))).toEqual([8, 16])
  })

  it('fill the silent ones and set the level of the others where they sound', () => {
    const { doc, kick } = base()
    const late = moveEdges(setBlockLevel(doc, boxes([kick], 8, 16), 1), [kick], 8, 10)
    // The first box is silent; the second comes in late, and stays late.
    expect(read(setBlockLevel(late, boxes([kick], 0, 16, [8]), 2), kick)).toEqual([[0, 8, 2], [10, 16, 2]])
  })

  it('fill up to a neighbour that starts early, without cutting it', () => {
    const { doc, kick } = base()
    const early = moveEdges(setBlockLevel(doc, boxes([kick], 16, 24), 1), [kick], 16, 15.9)
    expect(read(setBlockLevel(early, boxes([kick], 8, 16), 0), kick)).toEqual([[8, 15.9, 0], [15.9, 24, 1]])
  })

  it('copy to other sections with their offsets to the millisecond', () => {
    const { doc, kick, hat } = base()
    const source = moveEdges(setBlockLevel(setBlockLevel(doc, boxes([kick], 0, 8), 1), boxes([kick], 8, 16), 2), [kick], 8, 7.88)
    const copied = copyBlock(source, boxes([kick], 8, 16), [[24, 32]])
    expect(read(copied, kick)).toEqual([[0, 7.88, 1], [7.88, 16, 2], [23.88, 32, 2]])
    expect(read(copied, hat)).toEqual([])
  })

  it('copy silence too, and keep the words already written there', () => {
    const { doc, kick } = base()
    const two = setBlockLevel(setBlockLevel(doc, boxes([kick], 8, 16), 2), boxes([kick], 24, 32), 0)
    const there = streamLayers(two).find((l) => l.id === kick)!.data.spans[1]
    const named = { ...two, layers: two.layers.map((l) => (l.type === 'streams' && l.id === kick ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => (s.id === there.id ? { ...s, label: 'Last' } : s)) } } : l)) }
    const copied = copyBlock(named, boxes([kick], 8, 16), [[24, 32]])
    const last = streamLayers(copied).find((l) => l.id === kick)!.data.spans[1]
    expect([last.id, last.label]).toEqual([there.id, 'Last'])
    expect(read(copied, kick)).toEqual([[8, 16, 2], [24, 32, 2]])
    expect(read(copyBlock(named, boxes([kick], 0, 8), [[24, 32]]), kick)).toEqual([[8, 16, 2]])
  })
})

describe('an edge', () => {
  it('moves in every stream that has one there, and only there', () => {
    const { doc, kick, hat } = base()
    const d = setBlockLevel(setBlockLevel(doc, block([kick], 8, 24), 1), block([hat], 8, 16), 1)
    expect(edgesAt(d, [kick, hat], 8)).toEqual([kick, hat])
    expect(edgesAt(d, [kick, hat], 16)).toEqual([hat])
    const moved = moveEdges(d, [kick, hat], 8, 8.12)
    expect(read(moved, kick)).toEqual([[8.12, 24, 1]])
    expect(read(moved, hat)).toEqual([[8.12, 16, 1]])
    expect(edgeAfter(d, moved, kick, 8)).toBe(8.12)
  })

  it('moves for both sections that touch there, or pulls them apart', () => {
    const { doc, kick } = base()
    const d = setBlockLevel(setBlockLevel(doc, block([kick], 8, 16), 1), block([kick], 16, 24), 2)
    expect(read(moveEdges(d, [kick], 16, 17), kick)).toEqual([[8, 17, 1], [17, 24, 2]])
    expect(read(moveEdges(d, [kick], 16, 17, true), kick)).toEqual([[8, 16, 1], [17, 24, 2]])
    expect(read(moveEdges(d, [kick], 16, 15, true), kick)).toEqual([[8, 15, 1], [16, 24, 2]])
  })

  it('takes a ramp that starts there with it', () => {
    const { doc, kick } = base()
    const d = rampBlock(setBlockLevel(doc, block([kick], 8, 16), 0), block([kick], 8, 16), 'up')
    for (const t of [7.88, 8.12]) expect(rampStart(streamLayers(moveEdges(d, [kick], 8, t)).find((l) => l.id === kick)!.data.spans[0])).toBe(t)
  })
})
