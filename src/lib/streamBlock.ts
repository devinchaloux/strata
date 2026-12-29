/**
 * A block of time across one or more streams (docs/decisions.md, "Drag
 * Selects, Then You Act"): the boxes of the Streams chart a click or a drag
 * selects, blank or not, and what a prominence, a ramp, Split, Merge, Clear
 * and Copy do to them. A block cuts across sections: an action that changes
 * only part of a section cuts it at the block's edge first.
 *
 * A box keeps its own timing ("Streams Is a Chart You Fill In"): where a
 * stream comes in just off the column's line, 120 ms before the bar, the box
 * starts there and not on the line, so filling or copying it again never
 * straightens an edge the analyst placed.
 *
 * Everything here is pure: a document in, a document out.
 */
import { clearStream, fillStream, splitStreamSpan } from '@/lib/streamPaint'
import { mergeSections, paintLevel, rampRuns, syncRamps, type RampDirection, type Stretch } from '@/lib/streamSections'
import { blockSteps, fromStep, moveSharedEdge, moveStreamEnd, normalizeKeyframes, streamLayers } from '@/lib/streams'
import type { StrataDocument, StreamSpan, StreamsLayer } from '@/types/strata'

export interface StreamBlock {
  layerIds: string[]
  from: number
  to: number
  /** The column edges inside it, when it was selected by columns: each box between them fills as one. Absent for a stretch selected freely. */
  cuts?: number[]
}

const EPS = 1e-3
/** Times are kept to the millisecond. */
const ms = (t: number): number => Math.round(t * 1000) / 1000

const streamsIn = (doc: StrataDocument, block: StreamBlock): StreamsLayer[] =>
  doc.layers.filter((l): l is StreamsLayer => l.type === 'streams' && block.layerIds.includes(l.id))

// ── The boxes ──

/** The block's boxes: its columns, or all of it when it was selected freely. */
export function boxesOf(block: StreamBlock): Array<[number, number]> {
  const edges = [block.from, ...(block.cuts ?? []), block.to]
  return edges.slice(1).map((t, i) => [edges[i], t])
}

/** How far off a column's line an edge can sit and still be that box's own: under a third of the narrowest box, and a second at most. */
export function slack(block: StreamBlock): number {
  if (!block.cuts) return 0
  return Math.min(1, 0.3 * Math.min(...boxesOf(block).map(([a, b]) => b - a)))
}

/**
 * Where the block starts and ends in one stream: on its lines, or at the
 * stream's own edge just off them. An edge where the stream comes in counts
 * first for the block's start, and one where it goes out for its end.
 */
export function reach(layer: StreamsLayer, block: StreamBlock, within = slack(block)): [number, number] {
  if (!within) return [block.from, block.to]
  const nearest = (times: number[], t: number) => {
    const best = times.reduce<number | null>((a, x) => (a === null || Math.abs(x - t) < Math.abs(a - t) ? x : a), null)
    return best !== null && Math.abs(best - t) < within ? best : null
  }
  const starts = layer.data.spans.map((s) => s.startTime)
  const ends = layer.data.spans.map((s) => s.endTime)
  return [nearest(starts, block.from) ?? nearest(ends, block.from) ?? block.from, nearest(ends, block.to) ?? nearest(starts, block.to) ?? block.to]
}

const crossed = (layer: StreamsLayer, [a, b]: [number, number]) => layer.data.spans.filter((s) => s.startTime < b - 0.05 && s.endTime > a + 0.05)

/** The sections that sound anywhere in the block, stream by stream. */
export function sectionsCrossed(doc: StrataDocument, block: StreamBlock): StreamSpan[] {
  return streamsIn(doc, block).flatMap((l) => crossed(l, reach(l, block)).sort((a, b) => a.startTime - b.startTime))
}

/** The sections wholly inside the block. */
export function sectionsInside(doc: StrataDocument, block: StreamBlock): StreamSpan[] {
  return streamsIn(doc, block).flatMap((l) => {
    const [a, b] = reach(l, block)
    return crossed(l, [a, b]).filter((s) => s.startTime >= a - EPS && s.endTime <= b + EPS)
  })
}

/** The sections the block crosses cut at its edges, so an action on the ones inside changes nothing outside it. */
export function cutToBlock(doc: StrataDocument, block: StreamBlock): StrataDocument {
  return streamsIn(doc, block).reduce((d, l) => {
    const at = reach(l, block)
    return crossed(l, at).reduce((d2, s) => splitStreamSpan(d2, s.id, at).doc, d)
  }, doc)
}

// ── What can be done to them ──

/** Every section the block crosses, cut at each of `times`. */
export function splitBlock(doc: StrataDocument, block: StreamBlock, times: number[]): StrataDocument {
  return sectionsCrossed(doc, block).reduce((d, s) => splitStreamSpan(d, s.id, times).doc, doc)
}

/**
 * The block at one level. A box that sounds takes the level where it sounds,
 * so a late entrance stays late; a silent box starts to sound. A stretch
 * selected freely is one box whose silences fill too, since the analyst said
 * exactly where.
 */
export function setBlockLevel(doc: StrataDocument, block: StreamBlock, step: number): StrataDocument {
  const steps = blockSteps(doc).prominence
  const level = fromStep(step, steps)
  const within = slack(block)
  let next = doc
  for (const layer of streamsIn(doc, block)) {
    // Worked out before anything changes, since filling one box can move where the next one starts.
    const plan = boxesOf(block).map(([from, to]) => {
      const at = reach(layer, { layerIds: [layer.id], from, to }, within)
      const sounds = crossed(layer, at)
      if (block.cuts && sounds.length) return { at, fill: false }
      if (!block.cuts) return { at: [from, to] as [number, number], fill: true }
      // Silent: from where the last sound ends to where the next begins, within the box.
      const before = layer.data.spans.filter((s) => s.startTime < from + EPS && s.endTime > from).map((s) => s.endTime)
      const after = layer.data.spans.filter((s) => s.endTime > to - EPS && s.startTime < to).map((s) => s.startTime)
      return { at: [Math.max(from, ...before), Math.min(to, ...after)] as [number, number], fill: true }
    })
    for (const { at, fill } of plan) {
      if (fill) next = fillStream(next, layer.id, at[0], at[1], steps)
      next = paintLevel(next, layer.id, at[0], at[1], level)
    }
  }
  return next
}

/** The block silent: sections inside it go, and those that cross its edges are cut back to them. */
export function clearBlock(doc: StrataDocument, block: StreamBlock): StrataDocument {
  return streamsIn(doc, block).reduce((d, l) => clearStream(d, l.id, ...reach(l, block)), doc)
}

/** The block's sections cut at its edges, then ramped up or down as one, or held (null), in each stream (lib/streamSections.ts rampRuns). */
export function rampBlock(doc: StrataDocument, block: StreamBlock, way: RampDirection | null, from?: (run: Stretch) => number): StrataDocument {
  // Taking a ramp away cuts nothing.
  if (way === null) return rampRuns(doc, sectionsCrossed(doc, block).map((s) => s.id), null)
  const cut = cutToBlock(doc, block)
  return rampRuns(cut, sectionsInside(cut, block).map((s) => s.id), way, from)
}

/**
 * What the block sounds like, copied to other stretches of time in the same
 * streams (every Drop like this one). Times near the block's start or end
 * keep their distance from it, to the millisecond, so an entrance 120 ms
 * early is 120 ms early in each copy; what lies between is stretched to fit.
 * Words stay where they were written: a copy takes the level, ramp, way of
 * playing and role, and a stretch that already has as many sections keeps
 * its own labels, notes and commentary.
 */
export function copyBlock(doc: StrataDocument, block: StreamBlock, targets: Array<[number, number]>): StrataDocument {
  const within = slack(block)
  const layers = doc.layers.map((l) => {
    if (l.type !== 'streams' || !block.layerIds.includes(l.id)) return l
    const [a, b] = reach(l, block)
    const cut = cutToBlock(doc, { ...block, layerIds: [l.id] })
    const source = crossed(streamLayers(cut).find((x) => x.id === l.id)!, [a, b]).sort((x, y) => x.startTime - y.startTime)
    let own = l
    for (const [c, d] of targets) {
      const at = (t: number) => ms(Math.abs(t - block.from) <= within ? c + t - block.from : Math.abs(t - block.to) <= within ? d + t - block.to : c + ((t - block.from) / (block.to - block.from)) * (d - c))
      const target: StreamBlock = { layerIds: [l.id], from: c, to: d, cuts: [] }
      const [c0, d0] = reach(own, target)
      const old = crossed(own, [c0, d0]).filter((s) => s.startTime >= c0 - EPS && s.endTime <= d0 + EPS).sort((x, y) => x.startTime - y.startTime)
      const made = source.map((s, i): StreamSpan => {
        const keep = old.length === source.length ? old[i] : null
        return {
          ...(keep ?? { id: crypto.randomUUID(), label: null }),
          type: s.type ?? null,
          role: s.role ?? null,
          startTime: at(s.startTime),
          endTime: at(s.endTime),
          startApart: s.startApart,
          endApart: s.endApart,
          keyframes: normalizeKeyframes(s).map((k) => ({ ...k, time: at(k.time) })),
        }
      }).filter((s) => s.endTime - s.startTime >= 0.05)
      // An early entrance trims what was sounding before it, and a late exit what comes after.
      const from = Math.min(c0, ...made.map((s) => s.startTime))
      const to = Math.max(d0, ...made.map((s) => s.endTime))
      const cleared = streamLayers(clearStream({ ...doc, layers: [own] }, l.id, from, to))[0]
      own = { ...cleared, data: { ...cleared.data, spans: syncRamps([...cleared.data.spans, ...made]) } }
    }
    return own
  })
  return { ...doc, layers }
}

// ── Edges ──

/** The streams, of those given, that come in, go out or change exactly at `t`. */
export function edgesAt(doc: StrataDocument, layerIds: string[], t: number): string[] {
  return streamsIn(doc, { layerIds, from: 0, to: 0 })
    .filter((l) => l.data.spans.some((s) => Math.abs(s.startTime - t) <= EPS || Math.abs(s.endTime - t) <= EPS))
    .map((l) => l.id)
}

/**
 * The edge at `t` moved to `to`, in each of the streams that has one there.
 * Where one section ends as the next begins, both move, as a Segments
 * boundary does; with `apart` they come apart, the one the edge moves away
 * from staying behind, which leaves a silence. Nothing crosses its neighbour.
 */
export function moveEdges(doc: StrataDocument, layerIds: string[], t: number, to: number, apart = false): StrataDocument {
  const time = ms(to)
  return streamsIn(doc, { layerIds, from: 0, to: 0 }).reduce((d, l) => {
    const left = l.data.spans.find((s) => Math.abs(s.endTime - t) <= EPS)
    const right = l.data.spans.find((s) => Math.abs(s.startTime - t) <= EPS)
    if (left && right && !apart) return moveSharedEdge(d, left.id, right.id, time)
    if (right && (!left || time > t)) return moveStreamEnd(d, right.id, 'start', time)
    return left ? moveStreamEnd(d, left.id, 'end', time) : d
  }, doc)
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

/** Where the edge that was at `t` in a stream is after a change, by the sections that shared it. */
export function edgeAfter(before: StrataDocument, after: StrataDocument, layerId: string, t: number): number {
  const spans = (d: StrataDocument) => streamLayers(d).find((l) => l.id === layerId)?.data.spans ?? []
  const now = (id: string | undefined) => spans(after).find((s) => s.id === id)
  const start = now(spans(before).find((s) => Math.abs(s.startTime - t) <= EPS)?.id)?.startTime
  const end = now(spans(before).find((s) => Math.abs(s.endTime - t) <= EPS)?.id)?.endTime
  const moved = [start, end].find((x) => x !== undefined && Math.abs(x - t) > EPS)
  return moved ?? start ?? end ?? t
}
