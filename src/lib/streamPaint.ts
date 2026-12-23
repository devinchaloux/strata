/**
 * Setting up streams from the form already marked, without listening through
 * once per stream (docs/decisions.md, "Streams From the Sections"):
 *
 * - Guides: the lines of one or more Segments layers, chosen by the analyst.
 *   With Guides on, a stream's ends snap to those lines and to other streams'
 *   ends, not to every bar line ("snapTargets").
 * - Painting: the stretch between two guide lines is a cell. Painting a cell
 *   in a stream fills it (joining the spans it touches) or clears it; painting
 *   a value sets prominence for exactly that cell inside a span.
 * - Splitting: a span cut at the playhead, or at every guide line inside it.
 *
 * Pure functions; the store's applyStreams applies a result as one undo step.
 */
import type { Layer, StrataDocument, StreamKeyframe, StreamSpan, StreamsLayer } from '@/types/strata'
import { segmentSpans } from '@/lib/layers'
import { gridLines, sortedSegments } from '@/lib/beatGrid'
import { defaultGuideLayer, fromStep, normalizeKeyframes, streamLayers, valueAt, DEFAULT_STEPS } from '@/lib/streams'

const EPS = 1e-3
const newId = (): string => crypto.randomUUID()

// ── Guides ──

/**
 * The beat grid as a guide source (docs/decisions.md, "Streams UI Pass"): its
 * bar lines, or every beat. They sit in the same list of chosen guide ids as
 * the Segments layers, under these two ids.
 */
export const GRID_BARS = 'grid:bars'
export const GRID_BEATS = 'grid:beats'

/** Whether the document has a beat grid to take guides from. */
export function hasGrid(doc: StrataDocument): boolean {
  return sortedSegments(doc.beatGrid).length > 0
}

/** Which grid lines the chosen ids ask for, if the grid exists: 'beats' covers the bars too. */
function gridChoice(doc: StrataDocument, ids: string[] | null): 'bars' | 'beats' | null {
  if (!ids || !hasGrid(doc)) return null
  return ids.includes(GRID_BEATS) ? 'beats' : ids.includes(GRID_BARS) ? 'bars' : null
}

/**
 * The layers the guides come from: the chosen ones that still have spans, in
 * display order. Never chosen (null), or every chosen one gone, the default:
 * the layer nearest phrase length. Chosen as none (an empty list), none
 * (docs/decisions.md, "Streams Are Made of Sections").
 */
export function guideLayers(doc: StrataDocument, ids: string[] | null): Layer[] {
  if (ids && ids.length === 0) return []
  const usable = doc.layers.filter((l) => l.type === 'segmentation' && segmentSpans(l).length > 0)
  const chosen = ids ? usable.filter((l) => ids.includes(l.id)) : []
  if (chosen.length) return chosen.sort((a, b) => b.displayOrder - a.displayOrder)
  if (gridChoice(doc, ids)) return []
  const d = defaultGuideLayer(doc)
  return d ? [d] : []
}

/** Every guide line, once, in time order: the chosen layers' boundaries and the chosen grid lines. */
export function guideLines(doc: StrataDocument, ids: string[] | null): number[] {
  const out = new Set<number>()
  for (const l of guideLayers(doc, ids)) for (const s of segmentSpans(l)) out.add(s.startTime).add(s.endTime)
  const grid = gridChoice(doc, ids)
  if (grid) {
    for (const g of gridLines(sortedSegments(doc.beatGrid), doc.duration, 0, doc.duration, Infinity)) if (grid === 'beats' || g.bar !== null) out.add(g.time)
  }
  return [...out].sort((a, b) => a - b)
}

/** The guide ids that name the grid, for the Guides chip's label. */
export function chosenGrid(doc: StrataDocument, ids: string[] | null): 'bars' | 'beats' | null {
  return gridChoice(doc, ids)
}

/** The guide line nearest `t` strictly inside a span, or null: where a click splits it. */
export function guideInside(lines: number[], span: Pick<StreamSpan, 'startTime' | 'endTime'>, t: number): number | null {
  let best: number | null = null
  for (const x of lines) {
    if (x <= span.startTime + 0.05 || x >= span.endTime - 0.05) continue
    if (best === null || Math.abs(x - t) < Math.abs(best - t)) best = x
  }
  return best
}

/** Every stream span's ends but one span's own: what a stream can line up with besides the guides. */
export function streamEnds(doc: StrataDocument, exceptSpanId?: string): number[] {
  const out = new Set<number>()
  for (const l of streamLayers(doc)) for (const s of l.data.spans) if (s.id !== exceptSpanId) out.add(s.startTime).add(s.endTime)
  return [...out]
}

/** The cell `t` falls in: from the guide line at or before it to the next, the track's start and end closing the first and last. */
export function cellAt(lines: number[], t: number, duration: number): [number, number] {
  const all = [0, ...lines.filter((x) => x > EPS && x < duration - EPS), duration]
  let i = 0
  while (i + 1 < all.length - 1 && all[i + 1] <= t) i++
  return [all[i], all[i + 1]]
}

/** The stretch from the cell holding `a` to the cell holding `b`, whichever comes first. */
export function cellsBetween(lines: number[], a: number, b: number, duration: number): [number, number] {
  const ca = cellAt(lines, Math.min(a, b), duration)
  const cb = cellAt(lines, Math.max(a, b), duration)
  return [ca[0], cb[1]]
}

/**
 * The layers whose sections run along the top of Streams while it is being
 * edited, one clickable row each (docs/decisions.md, "Streams Are Made of
 * Sections"): every guide layer, named or not, top to bottom as Segments
 * shows them. With no guide layer (none chosen, or only the grid), the
 * coarsest Segments layer with names on most of its spans that isn't the bar
 * layer, so the strip still says where you are; else none.
 */
export function stripLayers(doc: StrataDocument, guideIds: string[] | null): Layer[] {
  const fromGuides = guideLayers(doc, guideIds)
  if (fromGuides.length) return fromGuides
  // Named means most of it is: a layer with one stray label would leave its row nearly empty.
  const named = (l: Layer) => {
    const spans = segmentSpans(l)
    return spans.length > 0 && spans.filter((s) => (s.label ?? '').trim()).length * 2 >= spans.length
  }
  const coarsest = doc.layers.filter((l) => l.type === 'segmentation' && l.role !== 'bars' && named(l)).sort((a, b) => segmentSpans(a).length - segmentSpans(b).length)[0]
  return coarsest ? [coarsest] : []
}

/** The finest of some layers, the one cut into the most sections: what the strip shows once it folds to one row. */
export function finestLayer(layers: Layer[]): Layer | undefined {
  return layers.reduce<Layer | undefined>((best, l) => (!best || segmentSpans(l).length > segmentSpans(best).length ? l : best), undefined)
}

/** The beat grid's bars, numbered, when the grid is a guide: the strip's row for it. */
export function gridBars(doc: StrataDocument, ids: string[] | null): Array<{ from: number; to: number; bar: number }> {
  if (!gridChoice(doc, ids)) return []
  const lines = gridLines(sortedSegments(doc.beatGrid), doc.duration, 0, doc.duration, Infinity).filter((g) => g.bar !== null)
  return lines.map((g, i) => ({ from: g.time, to: lines[i + 1]?.time ?? doc.duration, bar: g.bar! }))
}

// ── Painting spans ──

function setSpans(doc: StrataDocument, layerId: string, spans: StreamSpan[]): StrataDocument {
  return {
    ...doc,
    layers: doc.layers.map((l) =>
      l.id === layerId && l.type === 'streams'
        ? ({ ...l, data: { ...l.data, spans: spans.map((s) => ({ ...s, keyframes: normalizeKeyframes(s) })).sort((x, y) => x.startTime - y.startTime) } } as StreamsLayer)
        : l,
    ),
  }
}

/** A span cut down to [a, b]: its keyframes inside, and its value at `a` as the first. */
function trimmed(span: StreamSpan, a: number, b: number, id = span.id): StreamSpan {
  const start = Math.max(span.startTime, a)
  const end = Math.min(span.endTime, b)
  const first: StreamKeyframe = { time: start, ...valueAt(span, start) }
  const inside = normalizeKeyframes(span).filter((k) => k.time > start + EPS && k.time < end - EPS)
  const ramp = normalizeKeyframes(span).filter((k) => k.time <= start + EPS).pop()?.ramp
  return {
    ...span,
    id,
    startTime: start,
    endTime: end,
    keyframes: [{ ...first, ...(ramp && inside.length ? { ramp: true } : {}) }, ...inside],
    ...(start > span.startTime + EPS ? { startApart: false } : {}),
    ...(end < span.endTime - EPS ? { endApart: false } : {}),
  }
}

/**
 * A stream with [from, to] filled (docs/decisions.md, "Streams Are Made of
 * Sections"): every silent stretch inside it becomes sound. A new stretch
 * continues the section it touches, at its level, way of playing and role
 * (the one before it, else the one after); with nothing to continue, it
 * starts at the middle step. It then joins that section, unless it carries a
 * ramp. Sections already there are untouched.
 */
export function fillStream(doc: StrataDocument, layerId: string, from: number, to: number, steps = DEFAULT_STEPS): StrataDocument {
  const layer = streamLayers(doc).find((l) => l.id === layerId)
  if (!layer || to - from < 0.05) return doc
  const sorted = [...layer.data.spans].sort((a, b) => a.startTime - b.startTime)
  const gaps: Array<[number, number]> = []
  let cursor = from
  for (const s of sorted) {
    if (s.endTime <= from + EPS || s.startTime >= to - EPS) continue
    if (s.startTime > cursor + EPS) gaps.push([cursor, s.startTime])
    cursor = Math.max(cursor, s.endTime)
  }
  if (to > cursor + EPS) gaps.push([cursor, to])
  const mid = fromStep(Math.floor((steps - 1) / 2), steps)
  const added: StreamSpan[] = []
  for (const [a, b] of gaps) {
    if (b - a < 0.05) continue
    const before = sorted.find((s) => Math.abs(s.endTime - a) <= EPS)
    const after = sorted.find((s) => Math.abs(s.startTime - b) <= EPS)
    const like = before ?? after
    const level = like ? (before ? valueAt(before, before.endTime).prominence : normalizeKeyframes(after!)[0].prominence) : mid
    added.push({ id: newId(), startTime: a, endTime: b, type: like?.type ?? null, role: like?.role ?? null, label: null, keyframes: [{ time: a, prominence: level, depth: level }] })
  }
  if (!added.length) return doc
  // A new stretch joins the section it continues: an earlier one runs on into
  // it (unless that one ramps, since its ramp would then end elsewhere); a
  // later one starts earlier, its ramp staying where it was. Either way the
  // old section keeps its id, so its words stay with it.
  const isNew = (x: StreamSpan) => added.includes(x)
  const sameSound = (x: StreamSpan, y: StreamSpan) =>
    (x.type ?? null) === (y.type ?? null) && (x.role ?? null) === (y.role ?? null) && Math.abs(normalizeKeyframes(x)[0].prominence - normalizeKeyframes(y)[0].prominence) < 1e-6
  const out: StreamSpan[] = []
  for (const s of [...sorted, ...added].sort((x, y) => x.startTime - y.startTime)) {
    const last = out[out.length - 1]
    const touching = last && Math.abs(last.endTime - s.startTime) <= EPS && sameSound(last, s)
    if (touching && isNew(s) && !normalizeKeyframes(last).some((k) => k.ramp)) out[out.length - 1] = { ...last, endTime: s.endTime }
    else if (touching && isNew(last) && !isNew(s)) out[out.length - 1] = { ...s, startTime: last.startTime, startApart: undefined }
    else out.push(s)
  }
  return setSpans(doc, layerId, out)
}

/** A stream with [from, to] cleared: spans inside go, spans across its edges are cut back, a span across all of it splits in two. */
export function clearStream(doc: StrataDocument, layerId: string, from: number, to: number): StrataDocument {
  const layer = streamLayers(doc).find((l) => l.id === layerId)
  if (!layer) return doc
  const out: StreamSpan[] = []
  for (const s of layer.data.spans) {
    if (s.endTime <= from + EPS || s.startTime >= to - EPS) out.push(s)
    else {
      if (s.startTime < from - 0.05) out.push(trimmed(s, s.startTime, from))
      if (s.endTime > to + 0.05) out.push(trimmed(s, to, s.endTime, s.startTime < from - 0.05 ? newId() : s.id))
    }
  }
  return setSpans(doc, layerId, out)
}

/** Whether [from, to] in a stream is already wholly covered by spans: then painting it clears, else it fills. */
export function isCovered(doc: StrataDocument, layerId: string, from: number, to: number): boolean {
  const layer = streamLayers(doc).find((l) => l.id === layerId)
  if (!layer) return false
  let cursor = from
  for (const s of [...layer.data.spans].sort((a, b) => a.startTime - b.startTime)) {
    if (s.startTime > cursor + EPS) break
    cursor = Math.max(cursor, s.endTime)
    if (cursor >= to - EPS) return true
  }
  return false
}

// ── Splitting ──

/**
 * A span cut at each of `times` that falls inside it. The first piece keeps
 * the span's id, so its label, slug and commentary stay with it; each later
 * piece is new, with the type and the sound from where it starts.
 */
export function splitStreamSpan(doc: StrataDocument, spanId: string, times: number[]): { doc: StrataDocument; pieces: number } {
  for (const layer of streamLayers(doc)) {
    const span = layer.data.spans.find((s) => s.id === spanId)
    if (!span) continue
    const cuts = [...new Set(times)].filter((t) => t > span.startTime + 0.05 && t < span.endTime - 0.05).sort((x, y) => x - y)
    if (!cuts.length) return { doc, pieces: 1 }
    const edges = [span.startTime, ...cuts, span.endTime]
    const pieces: StreamSpan[] = []
    for (let i = 0; i < edges.length - 1; i++) {
      const piece = trimmed(span, edges[i], edges[i + 1], i === 0 ? span.id : newId())
      // Later pieces keep how the stream plays (its way of playing and role), not the words.
      pieces.push(i === 0 ? piece : { ...piece, label: null, slug: undefined, annotation: undefined, notes: undefined })
    }
    const spans = [...layer.data.spans.filter((s) => s.id !== spanId), ...pieces]
    return { doc: setSpans(doc, layer.id, spans), pieces: pieces.length }
  }
  return { doc, pieces: 0 }
}
