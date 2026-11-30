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
 * (docs/decisions.md, "Streams: One Stretch per Value").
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
 * The layers whose section names run along the top of Streams while it is
 * being edited, one row each (docs/decisions.md, "Streams UI Pass"): every
 * guide layer with names on at least half its spans, top to bottom as
 * Segments shows them; else the coarsest such Segments layer that isn't the
 * bar layer; else none.
 */
export function stripLayers(doc: StrataDocument, guideIds: string[] | null): Layer[] {
  // Named means most of it is: a layer with one stray label would leave its row nearly empty.
  const named = (l: Layer) => {
    const spans = segmentSpans(l)
    return spans.length > 0 && spans.filter((s) => (s.label ?? '').trim()).length * 2 >= spans.length
  }
  const fromGuides = guideLayers(doc, guideIds).filter(named)
  if (fromGuides.length) return fromGuides
  const coarsest = doc.layers.filter((l) => l.type === 'segmentation' && l.role !== 'bars' && named(l)).sort((a, b) => segmentSpans(a).length - segmentSpans(b).length)[0]
  return coarsest ? [coarsest] : []
}

// ── Painting spans ──

/** A span that carries the analyst's words: a label, an annotation, or commentary anchored to it. Painting never merges one away. */
function hasWords(doc: StrataDocument, span: StreamSpan): boolean {
  if (span.label || span.annotation) return true
  return doc.layers.some((l) => l.type === 'written-analysis' && l.data.blocks.some((b) => 'spanId' in b.anchor && b.anchor.spanId === span.id))
}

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
 * A stream with [from, to] filled: one span over the stretch, joining the
 * spans it overlaps or touches, unless one carries the analyst's words, which
 * the fill then stops against. A new stretch starts at the middle step; one
 * joined to a span takes that span's sound.
 */
export function fillStream(doc: StrataDocument, layerId: string, from: number, to: number, steps = DEFAULT_STEPS): StrataDocument {
  const layer = streamLayers(doc).find((l) => l.id === layerId)
  if (!layer || to - from < 0.05) return doc
  const spans = layer.data.spans
  const touching = spans.filter((s) => s.startTime <= to + EPS && s.endTime >= from - EPS)
  const kept = touching.filter((s) => hasWords(doc, s))
  const joined = touching.filter((s) => !hasWords(doc, s))
  // The fill stops against a span with words: what's left of [from, to] around them.
  let a = from
  let b = to
  for (const s of kept) {
    if (s.startTime <= a + EPS && s.endTime > a) a = s.endTime
    if (s.endTime >= b - EPS && s.startTime < b) b = s.startTime
  }
  const rest = spans.filter((s) => !joined.includes(s))
  // Fill only what no span with words covers inside the stretch.
  const gaps: Array<[number, number]> = []
  let cursor = a
  for (const s of kept.filter((k) => k.startTime < b && k.endTime > a).sort((x, y) => x.startTime - y.startTime)) {
    if (s.startTime > cursor + EPS) gaps.push([cursor, s.startTime])
    cursor = Math.max(cursor, s.endTime)
  }
  if (b > cursor + EPS) gaps.push([cursor, b])
  const out: StreamSpan[] = [...rest]
  const used = new Set<string>()
  const mid = fromStep(Math.floor((steps - 1) / 2), steps)
  for (const [ga, gb] of gaps) {
    if (gb - ga < 0.05) continue
    const parts = joined.filter((s) => s.startTime <= gb + EPS && s.endTime >= ga - EPS).sort((x, y) => x.startTime - y.startTime)
    if (!parts.length) {
      out.push({ id: newId(), startTime: ga, endTime: gb, type: null, label: null, keyframes: [{ time: ga, prominence: mid, depth: mid }] })
      continue
    }
    parts.forEach((p) => used.add(p.id))
    const first = parts[0]
    const last = parts[parts.length - 1]
    const start = Math.min(ga, first.startTime)
    const end = Math.max(gb, last.endTime)
    out.push({
      ...first,
      startTime: start,
      endTime: end,
      keyframes: parts.flatMap((p) => normalizeKeyframes(p)),
      startApart: start < first.startTime - EPS ? false : first.startApart,
      endApart: end > last.endTime + EPS ? false : last.endApart,
    })
  }
  // A span that touched the stretch but no gap of it (it meets a span with words there) stays as it was.
  for (const s of joined) if (!used.has(s.id)) out.push(s)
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

// ── Painting a value ──

/**
 * The span with prominence (or depth) set for exactly [a, b]: a keyframe at
 * `a` with the value, one at `b` giving back what was there, and none between.
 * The stretch is clamped to the span; a ramp into `a` stays a ramp.
 */
export function setValueBetween(span: StreamSpan, a: number, b: number, patch: Partial<Pick<StreamKeyframe, 'prominence' | 'depth'>>): StreamSpan {
  const start = Math.max(span.startTime, a)
  const end = Math.min(span.endTime, b)
  if (end - start < 0.05) return span
  const ks = normalizeKeyframes(span)
  const atStart = { ...valueAt(span, start) }
  const atEnd = { ...valueAt(span, end) }
  const before = ks.filter((k) => k.time < start - EPS)
  const after = ks.filter((k) => k.time > end + EPS)
  const onEnd = ks.find((k) => Math.abs(k.time - end) <= EPS)
  const next: StreamKeyframe[] = [...before, { time: start, ...atStart, ...patch }]
  if (end < span.endTime - EPS) next.push(onEnd ?? { time: end, ...atEnd })
  next.push(...after)
  return { ...span, keyframes: next }
}

/**
 * The span at one value from end to end: every change of prominence (or
 * depth) inside it gone, and the other value kept as it was at the start.
 * For setting a whole stretch at once rather than cell by cell.
 */
export function setValueWhole(span: StreamSpan, patch: Partial<Pick<StreamKeyframe, 'prominence' | 'depth'>>): StreamSpan {
  return { ...span, keyframes: [{ time: span.startTime, ...valueAt(span, span.startTime), ...patch }] }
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
      pieces.push(i === 0 ? piece : { ...piece, label: null, slug: undefined, annotation: undefined })
    }
    const spans = [...layer.data.spans.filter((s) => s.id !== spanId), ...pieces]
    return { doc: setSpans(doc, layer.id, spans), pieces: pieces.length }
  }
  return { doc, pieces: 0 }
}
