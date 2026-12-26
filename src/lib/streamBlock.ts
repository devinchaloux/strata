/**
 * A block of time across one or more streams (docs/decisions.md, "Drag
 * Selects, Then You Act"): what a drag in Streams selects, blank or not, and
 * what the prominence steps, Ramp, Split, Merge and Clear do to it. A block
 * cuts across sections: an action that changes only part of a section cuts
 * it at the block's edge first.
 *
 * Everything here is pure: a document in, a document out.
 */
import { gridBars, clearStream, fillStream, splitStreamSpan, stripLayers } from '@/lib/streamPaint'
import { mergeSections, paintLevel, rampStart, sectionLevel, updateSections, withRamp } from '@/lib/streamSections'
import { blockSteps, fromStep } from '@/lib/streams'
import { segmentSpans } from '@/lib/layers'
import { formatClock } from '@/lib/youtube'
import type { StrataDocument, StreamSpan, StreamsLayer } from '@/types/strata'

export interface StreamBlock {
  layerIds: string[]
  from: number
  to: number
}

const EPS = 1e-3

const streamsIn = (doc: StrataDocument, block: StreamBlock): StreamsLayer[] =>
  doc.layers.filter((l): l is StreamsLayer => l.type === 'streams' && block.layerIds.includes(l.id))

/** The sections that sound anywhere in the block. */
export function sectionsCrossed(doc: StrataDocument, block: StreamBlock): StreamSpan[] {
  return streamsIn(doc, block).flatMap((l) => l.data.spans.filter((s) => s.startTime < block.to - 0.05 && s.endTime > block.from + 0.05))
}

/** The sections wholly inside the block, which is what the Inspector edits. */
export function sectionsInside(doc: StrataDocument, block: StreamBlock): StreamSpan[] {
  return sectionsCrossed(doc, block).filter((s) => s.startTime >= block.from - EPS && s.endTime <= block.to + EPS)
}

/** Every section the block crosses, cut at each of `times`. */
export function splitBlock(doc: StrataDocument, block: StreamBlock, times: number[]): StrataDocument {
  return sectionsCrossed(doc, block).reduce((d, s) => splitStreamSpan(d, s.id, times).doc, doc)
}

/** The block at one level: silence in it starts to sound, and what sounds takes the level. */
export function setBlockLevel(doc: StrataDocument, block: StreamBlock, step: number): StrataDocument {
  const steps = blockSteps(doc).prominence
  return block.layerIds.reduce((d, id) => paintLevel(fillStream(d, id, block.from, block.to, steps), id, block.from, block.to, fromStep(step, steps)), doc)
}

/** The block silent: sections inside it go, and those that cross its edges are cut back to them. */
export function clearBlock(doc: StrataDocument, block: StreamBlock): StrataDocument {
  return block.layerIds.reduce((d, id) => clearStream(d, id, block.from, block.to), doc)
}

/**
 * The block's sections cut at its edges, then given a ramp where `at` says:
 * a time inside the section, null for none, undefined to leave it alone.
 */
export function rampBlock(doc: StrataDocument, block: StreamBlock, at: (s: StreamSpan) => number | null | undefined): StrataDocument {
  const cut = splitBlock(doc, block, [block.from, block.to])
  return rampSections(cut, sectionsInside(cut, block).map((s) => s.id), at)
}

/** Sections given a ramp where `at` says, as in `rampBlock`. */
export function rampSections(doc: StrataDocument, ids: string[], at: (s: StreamSpan) => number | null | undefined): StrataDocument {
  return updateSections(doc, ids, (s) => {
    const t = at(s)
    return t === undefined ? s : withRamp(s, t)
  })
}

/** Whether a section has a ramp that goes nowhere yet: what follows it is at the same prominence. */
export function isFlatRamp(s: StreamSpan): boolean {
  return rampStart(s) !== null && Math.abs(s.keyframes[s.keyframes.length - 1].prominence - sectionLevel(s)) < 1e-6
}

/**
 * The given sections merged within each stream. A stream with fewer than two
 * of them is left alone, and so is one whose sections can't merge
 * (lib/streamSections.ts mergeSections). Null when no stream could.
 */
export function mergeInStreams(doc: StrataDocument, ids: string[]): { doc: StrataDocument; kept: string[]; merged: number } | null {
  let next = doc
  const kept: string[] = []
  let merged = 0
  for (const layer of doc.layers) {
    if (layer.type !== 'streams') continue
    const own = layer.data.spans.filter((s) => ids.includes(s.id)).map((s) => s.id)
    const r = own.length > 1 ? mergeSections(next, own) : null
    if (!r) continue
    next = r.doc
    kept.push(r.kept)
    merged += own.length
  }
  return kept.length ? { doc: next, kept, merged } : null
}

/** Whether two or more of the sections share a stream, so a merge is worth offering. */
export function sharesStream(doc: StrataDocument, ids: string[]): boolean {
  return doc.layers.some((l) => l.type === 'streams' && l.data.spans.filter((s) => ids.includes(s.id)).length > 1)
}

/**
 * What to call a stretch: the sections it runs over in the strip ("Buildup",
 * "Buildup–Drop"), or its bars, when it starts and ends on their edges; else
 * its times.
 */
export function stretchLabel(doc: StrataDocument, from: number, to: number, guideIds: string[] | null): string {
  const named = (cells: Array<{ from: number; to: number; text: string }>): [string, string] | null => {
    const first = cells.find((c) => Math.abs(c.from - from) < 0.02)
    const last = cells.find((c) => Math.abs(c.to - to) < 0.02)
    return first?.text && last?.text ? [first.text, last.text] : null
  }
  const join = ([a, b]: [string, string]) => (a === b ? a : `${a}–${b}`)
  // The finest layer first: its names say most exactly where the stretch is.
  const layers = stripLayers(doc, guideIds).map((l) => segmentSpans(l)).sort((a, b) => b.length - a.length)
  for (const spans of layers) {
    const hit = named(spans.map((s) => ({ from: s.startTime, to: s.endTime, text: (s.label ?? '').trim() })))
    if (hit) return join(hit)
  }
  const bars = named(gridBars(doc, guideIds).map((b) => ({ from: b.from, to: b.to, text: String(b.bar) })))
  if (bars) return `${bars[0] === bars[1] ? 'Bar' : 'Bars'} ${join(bars)}`
  return `${formatClock(from)}–${formatClock(to)}`
}
