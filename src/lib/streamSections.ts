/**
 * A stream is made of sections (docs/decisions.md, "Streams Are Made of
 * Sections"; widgets/streams.md §2). A stream span is a section: a stretch
 * at one prominence, with a way of playing (`type`), a role, a label and
 * commentary. Sections lie end to end while the stream sounds; touching
 * sections are one strand, and a gap is silence.
 *
 * A section's keyframes take one of two shapes, which `canonical` keeps:
 *
 * - held:   [{ start, level }]
 * - ramped: [{ start, level }, { rampStart, level, ramp }, { end, target }]
 *   (or [{ start, level, ramp }, { end, target }] when the ramp starts at
 *   the start). The ramp runs from a point the analyst picks to the end, into
 *   what follows: the next touching section's level, or silence at the end of
 *   a strand. `syncRamps` keeps the target true after every edit.
 *
 * Files from before sections held changes of prominence inside one span;
 * `sectionize` cuts such a span into sections when the file opens.
 *
 * Pure functions; the store applies them (applyStreams runs normalizeStreams).
 */
import type { StrataDocument, StreamKeyframe, StreamSpan, StreamsLayer } from '@/types/strata'
import { blockForSpan } from '@/widgets/written-analysis/commentary'
import { findStreamSpan, normalizeKeyframes, streamLayers, valueAt } from '@/lib/streams'
import { splitStreamSpan } from '@/lib/streamPaint'

const EPS = 1e-3
/** The shortest a section can be. */
export const MIN_SECTION = 0.1
const newId = (): string => crypto.randomUUID()

// ── Reading a section ──

/** A section's prominence: its level before any ramp. */
export function sectionLevel(s: Pick<StreamSpan, 'keyframes' | 'startTime' | 'endTime'>): number {
  return normalizeKeyframes(s)[0].prominence
}

/** Where a section's ramp starts, or null when it holds. */
export function rampStart(s: Pick<StreamSpan, 'keyframes' | 'startTime' | 'endTime'>): number | null {
  const k = normalizeKeyframes(s).find((x) => x.ramp)
  return k ? k.time : null
}

/** The section that touches this one's end in the same stream: where a ramp goes. */
function nextTouching(spans: StreamSpan[], s: StreamSpan): StreamSpan | undefined {
  return spans.find((o) => o.id !== s.id && Math.abs(o.startTime - s.endTime) <= EPS)
}

function prevTouching(spans: StreamSpan[], s: StreamSpan): StreamSpan | undefined {
  return spans.find((o) => o.id !== s.id && Math.abs(o.endTime - s.startTime) <= EPS)
}

/** A section's keyframes in canonical shape: its level, and a ramp from `ramp` (if any) to `target` at its end. */
function keyframesFor(s: StreamSpan, level: number, ramp: number | null, target: number): StreamKeyframe[] {
  const depth = normalizeKeyframes(s)[0].depth
  if (ramp === null) return [{ time: s.startTime, prominence: level, depth }]
  const r = Math.max(s.startTime, Math.min(ramp, s.endTime - 0.05))
  const end: StreamKeyframe = { time: s.endTime, prominence: target, depth }
  if (r <= s.startTime + EPS) return [{ time: s.startTime, prominence: level, depth, ramp: true }, end]
  return [{ time: s.startTime, prominence: level, depth }, { time: r, prominence: level, depth, ramp: true }, end]
}

/** The section with its level set, keeping its ramp. */
export function withLevel(s: StreamSpan, level: number): StreamSpan {
  const ks = normalizeKeyframes(s)
  const target = ks.length > 1 && rampStart(s) !== null ? ks[ks.length - 1].prominence : level
  return { ...s, keyframes: keyframesFor(s, level, rampStart(s), target) }
}

/** The section with a ramp starting at `at` (clamped inside it), or none (null). The target is filled in by syncRamps. */
export function withRamp(s: StreamSpan, at: number | null): StreamSpan {
  return { ...s, keyframes: keyframesFor(s, sectionLevel(s), at, sectionLevel(s)) }
}

// ── Keeping sections canonical ──

/**
 * One stream's sections, each in canonical shape, with every ramp running to
 * what follows it. A held keyframe left over from older edits is dropped:
 * changes of level are section boundaries now.
 */
export function syncRamps(spans: StreamSpan[]): StreamSpan[] {
  const sorted = [...spans].sort((a, b) => a.startTime - b.startTime)
  return sorted.map((s) => {
    const r = rampStart(s)
    const next = nextTouching(sorted, s)
    const target = r === null ? sectionLevel(s) : next ? sectionLevel(next) : 0
    const keyframes = keyframesFor(s, sectionLevel(s), r, target)
    const same = keyframes.length === s.keyframes.length && keyframes.every((k, i) => {
      const o = s.keyframes[i]
      return Math.abs(o.time - k.time) < EPS && o.prominence === k.prominence && o.depth === k.depth && !!o.ramp === !!k.ramp
    })
    return same ? s : { ...s, keyframes }
  })
}

/** Every stream with its sections canonical. Returns the document itself when nothing changes. */
export function normalizeStreams(doc: StrataDocument): StrataDocument {
  let any = false
  const layers = doc.layers.map((l) => {
    if (l.type !== 'streams') return l
    const spans = syncRamps(l.data.spans)
    if (spans.every((s, i) => s === l.data.spans[i])) return l
    any = true
    return { ...l, data: { ...l.data, spans } }
  })
  return any ? { ...doc, layers } : doc
}

/**
 * A span from before sections cut into sections: a new section at every
 * held change of prominence, and at the end of every ramp. A ramp becomes a
 * section that ramps from its start into the next. The first section keeps
 * the span's id, so its label, link and commentary stay with it; the others
 * take its way of playing and role.
 */
export function sectionize(span: StreamSpan): StreamSpan[] {
  const ks = normalizeKeyframes(span)
  if (ks.length === 1 || (ks.length === 2 && ks[0].ramp) || (ks.length === 3 && !ks[0].ramp && ks[1].ramp && ks[2].time >= span.endTime - EPS)) return [span]
  const cuts: number[] = []
  const ramps = new Map<number, number>() // section start → ramp start
  for (let i = 1; i < ks.length; i++) {
    const prev = ks[i - 1]
    if (prev.ramp) {
      // The ramp ends here: the section before it ramps from where it began.
      if (ks[i].time < span.endTime - EPS) cuts.push(ks[i].time)
      continue
    }
    if (ks[i].ramp && ks[i].prominence === prev.prominence) continue
    if (ks[i].time > span.startTime + EPS && ks[i].time < span.endTime - EPS) cuts.push(ks[i].time)
  }
  const edges = [span.startTime, ...[...new Set(cuts)].sort((a, b) => a - b), span.endTime]
  for (const k of ks) if (k.ramp) {
    const start = [...edges].reverse().find((e) => e <= k.time + EPS) ?? span.startTime
    ramps.set(start, k.time)
  }
  const out: StreamSpan[] = []
  for (let i = 0; i < edges.length - 1; i++) {
    const a = edges[i]
    const b = edges[i + 1]
    const first = i === 0
    const piece: StreamSpan = {
      ...(first ? span : { id: newId(), type: span.type ?? null, role: span.role ?? null, label: null }),
      startTime: a,
      endTime: b,
      keyframes: [{ time: a, ...valueAt(span, a) }],
      ...(first ? { endApart: i === edges.length - 2 ? span.endApart : undefined } : { startApart: undefined, endApart: i === edges.length - 2 ? span.endApart : undefined }),
    }
    if (!first) delete piece.startApart
    const r = ramps.get(a)
    out.push(r === undefined ? piece : withRamp(piece, r))
  }
  return syncRamps(out)
}

// ── Words, which a merge never throws away ──

/** Whether a section carries the analyst's words: a label, an annotation, notes, or commentary. */
export function hasWords(doc: StrataDocument, s: StreamSpan): boolean {
  return !!(s.label || s.annotation || s.notes || blockForSpan(doc, s.id)?.text?.trim())
}

/** Whether two touching sections say the same thing, so the second can join the first. */
function alike(doc: StrataDocument, a: StreamSpan, b: StreamSpan): boolean {
  return (
    Math.abs(a.endTime - b.startTime) <= EPS &&
    rampStart(a) === null &&
    rampStart(b) === null &&
    Math.abs(sectionLevel(a) - sectionLevel(b)) < 1e-6 &&
    (a.type ?? null) === (b.type ?? null) &&
    (a.role ?? null) === (b.role ?? null) &&
    !hasWords(doc, b)
  )
}

/** One stream with every pair of touching sections that say the same thing joined (the second into the first). */
export function mergeAlike(doc: StrataDocument, layerId: string): StrataDocument {
  const layer = streamLayers(doc).find((l) => l.id === layerId)
  if (!layer) return doc
  const sorted = [...layer.data.spans].sort((a, b) => a.startTime - b.startTime)
  const out: StreamSpan[] = []
  for (const s of sorted) {
    const last = out[out.length - 1]
    if (last && alike(doc, last, s)) out[out.length - 1] = { ...last, endTime: s.endTime, endApart: s.endApart }
    else out.push(s)
  }
  if (out.length === sorted.length) return doc
  return setSpans(doc, layerId, out)
}

function setSpans(doc: StrataDocument, layerId: string, spans: StreamSpan[]): StrataDocument {
  return {
    ...doc,
    layers: doc.layers.map((l) => (l.id === layerId && l.type === 'streams' ? ({ ...l, data: { ...l.data, spans: syncRamps(spans) } } as StreamsLayer) : l)),
  }
}

// ── Editing sections ──

/** Several sections (in any streams) set to one level. */
export function setLevels(doc: StrataDocument, ids: string[], level: number): StrataDocument {
  const want = new Set(ids)
  let any = false
  const layers = doc.layers.map((l) => {
    if (l.type !== 'streams' || !l.data.spans.some((s) => want.has(s.id))) return l
    any = true
    return { ...l, data: { ...l.data, spans: syncRamps(l.data.spans.map((s) => (want.has(s.id) ? withLevel(s, level) : s))) } }
  })
  return any ? { ...doc, layers } : doc
}

/** Several sections changed by `fn` (way of playing, role, label…), in any streams. */
export function updateSections(doc: StrataDocument, ids: string[], fn: (s: StreamSpan) => StreamSpan): StrataDocument {
  const want = new Set(ids)
  let any = false
  const layers = doc.layers.map((l) => {
    if (l.type !== 'streams' || !l.data.spans.some((s) => want.has(s.id))) return l
    any = true
    return { ...l, data: { ...l.data, spans: syncRamps(l.data.spans.map((s) => (want.has(s.id) ? fn(s) : s))) } }
  })
  return any ? { ...doc, layers } : doc
}

/** Several sections removed (their commentary stays on its stretch of time: the store's afterRemoval). */
export function removeSections(doc: StrataDocument, ids: string[]): StrataDocument {
  const want = new Set(ids)
  return {
    ...doc,
    layers: doc.layers.map((l) => (l.type === 'streams' && l.data.spans.some((s) => want.has(s.id)) ? { ...l, data: { ...l.data, spans: syncRamps(l.data.spans.filter((s) => !want.has(s.id))) } } : l)),
  }
}

/**
 * A level painted over [a, b] in one stream: the sections across it are cut
 * at a and b, the pieces inside take the level, and neighbours that now say
 * the same thing join. Gaps stay gaps: painting a level never makes sound.
 */
export function paintLevel(doc: StrataDocument, layerId: string, a: number, b: number, level: number): StrataDocument {
  const layer = streamLayers(doc).find((l) => l.id === layerId)
  if (!layer || b - a < 0.05) return doc
  let d = doc
  for (const s of layer.data.spans.filter((x) => x.startTime < b - EPS && x.endTime > a + EPS)) d = splitStreamSpan(d, s.id, [a, b]).doc
  const inside = streamLayers(d)
    .find((l) => l.id === layerId)!
    .data.spans.filter((x) => x.startTime >= a - EPS && x.endTime <= b + EPS)
    .map((x) => x.id)
  return mergeAlike(setLevels(d, inside, level), layerId)
}

/**
 * Touching sections of one stream merged into the first: its id, level and
 * words; a ramp from the last; the first way of playing and role that is set.
 * Refused (null) when they don't touch one after another, or when more than
 * one carries commentary, which a merge would have to splice together.
 */
export function mergeSections(doc: StrataDocument, ids: string[]): { doc: StrataDocument; kept: string } | null {
  const hits = ids.map((id) => findStreamSpan(doc, id)).filter((h): h is NonNullable<typeof h> => !!h)
  if (hits.length < 2 || hits.some((h) => h.layer.id !== hits[0].layer.id)) return null
  const spans = hits.map((h) => h.span).sort((a, b) => a.startTime - b.startTime)
  if (spans.some((s, i) => i > 0 && Math.abs(spans[i - 1].endTime - s.startTime) > EPS)) return null
  if (spans.filter((s) => blockForSpan(doc, s.id)?.text?.trim()).length > 1) return null
  const [first] = spans
  const last = spans[spans.length - 1]
  const lastRamp = rampStart(last)
  const merged: StreamSpan = {
    ...first,
    endTime: last.endTime,
    endApart: last.endApart,
    type: spans.find((s) => s.type)?.type ?? null,
    role: spans.find((s) => s.role)?.role ?? null,
    label: spans.find((s) => s.label)?.label ?? null,
    notes: spans.map((s) => s.notes).filter(Boolean).join('\n') || null,
  }
  const withR = withRamp(merged, lastRamp)
  const commented = spans.find((s) => blockForSpan(doc, s.id)?.text?.trim())
  const gone = new Set(spans.map((s) => s.id))
  const layer = hits[0].layer
  let next = setSpans(doc, layer.id, [...layer.data.spans.filter((s) => !gone.has(s.id)), withR])
  // The one piece of commentary moves onto the merged section.
  if (commented && commented.id !== first.id) {
    next = {
      ...next,
      layers: next.layers.map((l) =>
        l.type === 'written-analysis'
          ? { ...l, data: { ...l.data, blocks: l.data.blocks.map((b) => ('spanId' in b.anchor && b.anchor.spanId === commented.id ? { ...b, anchor: { ...b.anchor, spanId: first.id } } : b)) } }
          : l,
      ),
    }
  }
  return { doc: next, kept: first.id }
}

/** The run of touching sections a section belongs to, in time order. */
export function strandOf(doc: StrataDocument, spanId: string): StreamSpan[] {
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return []
  const spans = hit.layer.data.spans
  const out = [hit.span]
  for (let p = prevTouching(spans, hit.span); p; p = prevTouching(spans, p)) out.unshift(p)
  for (let n = nextTouching(spans, hit.span); n; n = nextTouching(spans, n)) out.push(n)
  return out
}

/**
 * The whole strand a section belongs to moved so the section starts at
 * `start`, keeping every length, kept inside the track and clear of the
 * stream's other sections. Ends left short stay so only if they don't move.
 */
export function moveStrand(doc: StrataDocument, spanId: string, start: number): StrataDocument {
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return doc
  const strand = strandOf(doc, spanId)
  const ids = new Set(strand.map((s) => s.id))
  const others = hit.layer.data.spans.filter((s) => !ids.has(s.id))
  const s0 = strand[0].startTime
  const s1 = strand[strand.length - 1].endTime
  const floor = Math.max(0, ...others.filter((o) => o.endTime <= s0 + EPS).map((o) => o.endTime))
  const ceil = Math.min(doc.duration || Infinity, ...others.filter((o) => o.startTime >= s1 - EPS).map((o) => o.startTime))
  const shift = Math.max(floor - s0, Math.min(start - hit.span.startTime, ceil - s1))
  if (Math.abs(shift) < 1e-6) return doc
  return updateSections(doc, [...ids], (s) => ({
    ...s,
    startTime: s.startTime + shift,
    endTime: s.endTime + shift,
    keyframes: s.keyframes.map((k) => ({ ...k, time: k.time + shift })),
    ...(s.id === strand[0].id ? { startApart: undefined } : {}),
    ...(s.id === strand[strand.length - 1].id ? { endApart: undefined } : {}),
  }))
}

/** The section of a stream that holds `t`, if any (the later one at a shared edge). */
export function sectionAt(layer: StreamsLayer, t: number): StreamSpan | undefined {
  return [...layer.data.spans].sort((a, b) => b.startTime - a.startTime).find((s) => s.startTime <= t + EPS && s.endTime > t + EPS)
}

/** Shift+B: the section holding `t` ends there, leaving the rest of it silent. Null when there is none, or it would be too short. */
export function endSectionAt(doc: StrataDocument, layerId: string, t: number): StrataDocument | null {
  const layer = streamLayers(doc).find((l) => l.id === layerId)
  const s = layer && sectionAt(layer, t)
  if (!s || t - s.startTime < MIN_SECTION) return null
  return updateSections(doc, [s.id], (x) => ({ ...x, endTime: t, endApart: false, keyframes: x.keyframes.filter((k) => k.time < t - EPS) }))
}

/** The sections next to one in its stream: ← and → (the next or previous in time, touching or not). */
export function neighbourSection(doc: StrataDocument, spanId: string, dir: -1 | 1): StreamSpan | null {
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return null
  const sorted = [...hit.layer.data.spans].sort((a, b) => a.startTime - b.startTime)
  return sorted[sorted.findIndex((s) => s.id === spanId) + dir] ?? null
}
