/**
 * What filling, silencing and cutting do to one stream (docs/decisions.md,
 * "Streams From the Sections" and "Streams Are Made of Sections"). Filling a
 * stretch joins the sections it touches; clearing one cuts back whatever
 * crosses its edges; a section can be cut at any times inside it. What a
 * selection of boxes does with them is in ./streamBlock.ts.
 *
 * Pure functions; the store's applyStreams applies a result as one undo step.
 */
import type { StrataDocument, StreamKeyframe, StreamSpan, StreamsLayer } from '@/types/strata'
import { fromStep, normalizeKeyframes, streamLayers, valueAt, DEFAULT_STEPS } from '@/lib/streams'

const EPS = 1e-3
const newId = (): string => crypto.randomUUID()

/** Every stream span's ends but one span's own: what a stream can line up with besides the columns. */
export function streamEnds(doc: StrataDocument, exceptSpanId?: string): number[] {
  const out = new Set<number>()
  for (const l of streamLayers(doc)) for (const s of l.data.spans) if (s.id !== exceptSpanId) out.add(s.startTime).add(s.endTime)
  return [...out]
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
  // Cut inside a ramp, each piece carries its part of it.
  const running = inside.length ? inside[inside.length - 1].ramp : ramp
  const tail: StreamKeyframe[] = running ? [{ time: end, ...valueAt(span, end) }] : []
  return {
    ...span,
    id,
    startTime: start,
    endTime: end,
    keyframes: [{ ...first, ...(ramp ? { ramp: true } : {}) }, ...inside, ...tail],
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
