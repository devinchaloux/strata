/**
 * Streams: the pure rules behind the Streams widget (widgets/streams.md).
 * What a stream can be called, how a value maps to the steps the analyst works
 * in, how a span's keyframes give its prominence and depth at a moment, where
 * the moments are that ends attach to, and where a new span goes when it would
 * overlap. The store's `applyStreams` runs these over the document; the block
 * draws what they return.
 */
import type {
  BlockType,
  Layer,
  StrataDocument,
  StreamKeyframe,
  StreamSpan,
  StreamsGroup,
  StreamsLayer,
  VocabTerm,
  WidgetBlock,
} from '@/types/strata'
import { segmentSpans } from '@/lib/layers'
import { NEAR_MISS_SEC } from '@/lib/nearMisses'
import { slugify, uniqueSlug } from '@/lib/slug'
import { widgetBlocks } from '@/lib/widgets'

// ── What a stream can be called ──

export interface StreamTerm {
  id: string
  label: string
}

/** The built-in stream names, by family (widgets/streams.md §3). A proposal under review. */
export const STREAM_LIBRARY: Array<{ group: string; color: string; terms: StreamTerm[] }> = [
  { group: 'Drums and percussion', color: '#92400e', terms: t('Kick', 'Snare', 'Hi-hat', 'Ride', 'Crash', 'Toms', 'Claps', 'Snaps', 'Shaker', 'Tambourine', 'Congas', 'Bongos', 'Timpani', 'Drum kit', 'Percussion', 'Drum loop') },
  { group: 'Bass', color: '#4338ca', terms: t('Bass', 'Electric bass', 'Double bass', 'Synth bass', 'Sub-bass', '808') },
  { group: 'Synths', color: '#0f766e', terms: t('Lead synth', 'Arpeggio', 'Pad', 'Pluck', 'Stab', 'Supersaw', 'Drone', 'Synth') },
  { group: 'Keyboards', color: '#7c3aed', terms: t('Piano', 'Electric piano', 'Organ', 'Harpsichord', 'Keys') },
  { group: 'Guitars', color: '#b45309', terms: t('Electric guitar', 'Acoustic guitar', 'Lead guitar', 'Rhythm guitar', 'Banjo', 'Mandolin') },
  { group: 'Strings', color: '#9f1239', terms: t('Violin', 'Viola', 'Cello', 'Strings', 'Harp', 'Pizzicato strings') },
  { group: 'Brass', color: '#a16207', terms: t('Trumpet', 'Trombone', 'Horn', 'Tuba', 'Brass section') },
  { group: 'Woodwinds', color: '#15803d', terms: t('Flute', 'Clarinet', 'Oboe', 'Bassoon', 'Saxophone', 'Woodwinds') },
  { group: 'Voice', color: '#0369a1', terms: t('Lead vocal', 'Backing vocals', 'Harmony vocal', 'Choir', 'Rap vocal', 'Spoken word', 'Vocal chop') },
  { group: 'Effects and production', color: '#be123c', terms: t('Riser', 'Downlifter', 'Sweep', 'Impact', 'Siren', 'Noise', 'Snare roll', 'Filter sweep', 'Reverse', 'Sample', 'Field recording') },
]

function t(...labels: string[]): StreamTerm[] {
  return labels.map((label) => ({ id: slugify(label) ?? label.toLowerCase(), label }))
}

const BUILT_IN = new Map(STREAM_LIBRARY.flatMap((g) => g.terms.map((term) => [term.id, { ...term, family: g.group, color: g.color }] as const)))

/** A stream name: built in, or one of the file's own (vocabulary.streamTypes). */
export function streamTerm(id: string | null | undefined, own: VocabTerm[] = []): (StreamTerm & { family?: string; color?: string; definition?: string }) | undefined {
  if (!id) return undefined
  const b = BUILT_IN.get(id)
  if (b) return b
  const o = own.find((x) => x.id === id)
  return o ? { id: o.id, label: o.label, definition: o.description } : undefined
}

/** Stream names matching `query`, built in first, then the file's own. */
export function searchStreamTerms(query: string, own: VocabTerm[] = []): Array<StreamTerm & { family?: string }> {
  const q = query.trim().toLowerCase()
  const all = [...BUILT_IN.values(), ...own.map((o) => ({ id: o.id, label: o.label, family: undefined }))]
  if (!q) return all
  return all
    .map((x) => ({ x, i: x.label.toLowerCase().indexOf(q) }))
    .filter(({ i }) => i >= 0)
    .sort((a, b) => a.i - b.i || a.x.label.localeCompare(b.x.label))
    .map(({ x }) => x)
}

// ── Depth, set aside ──

/**
 * Whether depth shows (docs/decisions.md, "Streams From the Sections"). The
 * maintainer set it aside on 2026-11-29 until real analyses say what it
 * should stand for: with this off, no control, key or menu offers it, and
 * streams draw at full colour strength. The data, the gradient drawing and
 * the format keep it, so turning this back on restores it as it was.
 */
export const DEPTH_SHOWN = false

// ── Steps ──

/** The step counts offered: 3 by default, 5, or a custom count (2–11). */
export const DEFAULT_STEPS = 3
export const clampSteps = (n: number): number => Math.max(2, Math.min(11, Math.round(n)))

/** A 0–1 value at the nearest of `steps` steps, numbered from 0. */
export function toStep(value: number, steps: number): number {
  return Math.round(Math.max(0, Math.min(1, value)) * (steps - 1))
}

/** Step `i` of `steps` as a 0–1 value. */
export function fromStep(i: number, steps: number): number {
  return Math.max(0, Math.min(steps - 1, i)) / (steps - 1)
}

/** What a step is called, where the count has names. */
export function stepName(kind: 'prominence' | 'depth', i: number, steps: number): string {
  if (steps === 3) return kind === 'prominence' ? ['Background', 'Middle', 'Foreground'][i] : ['Back', 'Middle', 'Front'][i]
  return `${i + 1} of ${steps}`
}

/** The steps a document's Streams block works in. */
export function blockSteps(doc: StrataDocument): { prominence: number; depth: number } {
  const b = widgetBlocks(doc).find((w) => w.type === 'streams')
  return { prominence: b?.steps?.prominence ?? DEFAULT_STEPS, depth: b?.steps?.depth ?? DEFAULT_STEPS }
}

// ── A span's sound over time ──

const KEY_EPS = 0.05

/** Keyframes in time order, inside the span, the first at its start. */
export function normalizeKeyframes(span: Pick<StreamSpan, 'startTime' | 'endTime' | 'keyframes'>): StreamKeyframe[] {
  const ks = [...span.keyframes]
    .filter((k) => k.time >= span.startTime - KEY_EPS && k.time <= span.endTime + KEY_EPS)
    .sort((a, b) => a.time - b.time)
  if (!ks.length) return [{ time: span.startTime, prominence: 0.5, depth: 0.5 }]
  if (ks[0].time > span.startTime + KEY_EPS) ks.unshift({ ...ks[0], time: span.startTime, ramp: false })
  else ks[0] = { ...ks[0], time: span.startTime }
  return withoutRepeats(ks)
}

/**
 * Keyframes with every one that changes nothing taken out: a held keyframe
 * (no ramp in or out) with the same values as the one before it. Painting
 * section by section left one at every guide line; a stretch at one value is
 * one stretch (docs/decisions.md, "Streams: One Stretch per Value").
 */
function withoutRepeats(ks: StreamKeyframe[]): StreamKeyframe[] {
  const out: StreamKeyframe[] = [ks[0]]
  for (let i = 1; i < ks.length; i++) {
    const prev = out[out.length - 1]
    const k = ks[i]
    const same = Math.abs(k.prominence - prev.prominence) < 1e-6 && Math.abs(k.depth - prev.depth) < 1e-6
    if (same && !prev.ramp && !k.ramp) continue
    out.push(k)
  }
  return out
}

/** Prominence and depth at `t`: held from the keyframe before, or ramped to the next. */
export function valueAt(span: Pick<StreamSpan, 'startTime' | 'endTime' | 'keyframes'>, t: number): { prominence: number; depth: number } {
  const ks = normalizeKeyframes(span)
  let i = 0
  while (i + 1 < ks.length && ks[i + 1].time <= t) i++
  const a = ks[i]
  const b = ks[i + 1]
  if (!b || !a.ramp || b.time <= a.time) return { prominence: a.prominence, depth: a.depth }
  const f = (t - a.time) / (b.time - a.time)
  return { prominence: a.prominence + (b.prominence - a.prominence) * f, depth: a.depth + (b.depth - a.depth) * f }
}

/** The span with prominence or depth set at `t`, adding a keyframe there if there is none. */
export function setValueAt(span: StreamSpan, t: number, patch: Partial<Pick<StreamKeyframe, 'prominence' | 'depth'>>): StreamSpan {
  const time = Math.max(span.startTime, Math.min(span.endTime, t))
  const ks = normalizeKeyframes(span)
  const at = ks.findIndex((k) => Math.abs(k.time - time) < KEY_EPS)
  if (at >= 0) ks[at] = { ...ks[at], ...patch }
  else {
    const here = valueAt(span, time)
    const before = [...ks].reverse().find((k) => k.time < time)
    ks.push({ time, ...here, ...patch, ...(before?.ramp ? { ramp: true } : {}) })
    ks.sort((a, b) => a.time - b.time)
  }
  return { ...span, keyframes: ks }
}

/** Step prominence or depth at `t` by `delta` steps. */
export function stepValueAt(span: StreamSpan, t: number, kind: 'prominence' | 'depth', delta: number, steps: number): StreamSpan {
  const now = valueAt(span, t)[kind]
  return setValueAt(span, t, { [kind]: fromStep(toStep(now, steps) + delta, steps) })
}

/** The span with the ramp from the keyframe at or before `t` turned on or off. Null when there is no next keyframe. */
export function toggleRampAt(span: StreamSpan, t: number): StreamSpan | null {
  const ks = normalizeKeyframes(span)
  let i = -1
  for (let j = 0; j < ks.length; j++) if (ks[j].time <= t + KEY_EPS) i = j
  if (i < 0 || i === ks.length - 1) return null
  ks[i] = { ...ks[i], ramp: !ks[i].ramp }
  return { ...span, keyframes: ks }
}

// ── Moments ──

/** Every Segments boundary and every other stream end: where a stream end can attach. */
export function moments(doc: StrataDocument, exceptSpanId?: string): number[] {
  const out = new Set<number>()
  for (const l of doc.layers) {
    for (const s of segmentSpans(l)) {
      out.add(s.startTime)
      out.add(s.endTime)
    }
    if (l.type === 'streams')
      for (const s of l.data.spans)
        if (s.id !== exceptSpanId) {
          out.add(s.startTime)
          out.add(s.endTime)
        }
  }
  return [...out].sort((a, b) => a - b)
}

const ON_EPS = 1e-3

/** Whether `t` sits on a moment. */
export function isAttached(t: number, at: number[]): boolean {
  return at.some((m) => Math.abs(m - t) < ON_EPS)
}

/** The moment `t` nearly sits on (within half a second, not on it), or null. */
export function nearMoment(t: number, at: number[]): number | null {
  let best: number | null = null
  for (const m of at) {
    const d = Math.abs(m - t)
    if (d >= ON_EPS && d <= NEAR_MISS_SEC && (best === null || d < Math.abs(best - t))) best = m
  }
  return best
}

/** `t` moved onto the nearest moment within `within` seconds, or left where it is. */
export function snapToMoment(t: number, at: number[], within: number): number {
  // The nearest moment so far, measured from `t`; none until one is in reach.
  let best: number | null = null
  for (const m of at) if (Math.abs(m - t) <= within && (best === null || Math.abs(m - t) < Math.abs(best - t))) best = m
  return best ?? t
}

// ── Guides ──

/**
 * The Segments layer the guides start on: the visible one whose spans are
 * nearest phrase length (median about 15 s), as bars are finer than quick
 * entry needs and sections coarser. Null when there is no Segments span.
 */
export function defaultGuideLayer(doc: StrataDocument): Layer | null {
  let best: { l: Layer; d: number } | null = null
  for (const l of doc.layers) {
    const spans = segmentSpans(l)
    if (!spans.length || !l.visibility) continue
    const lens = spans.map((s) => s.endTime - s.startTime).sort((a, b) => a - b)
    const median = lens[Math.floor(lens.length / 2)]
    const d = Math.abs(Math.log(median / 15))
    if (!best || d < best.d) best = { l, d }
  }
  return best?.l ?? null
}

// ── Streams and their spans ──

export function streamLayers(doc: StrataDocument): StreamsLayer[] {
  return doc.layers.filter((l): l is StreamsLayer => l.type === 'streams')
}

/** The streams in drawing order: by group (in the block's order, ungrouped last), then top to bottom. */
export function orderedStreams(doc: StrataDocument): StreamsLayer[] {
  const groups = streamGroups(doc).map((g) => g.id)
  const rank = (l: StreamsLayer) => (l.data.group && groups.includes(l.data.group) ? groups.indexOf(l.data.group) : groups.length)
  return streamLayers(doc).sort((a, b) => rank(a) - rank(b) || b.displayOrder - a.displayOrder)
}

export function streamGroups(doc: StrataDocument): StreamsGroup[] {
  return widgetBlocks(doc).find((w) => w.type === 'streams')?.groups ?? []
}

/** Whether [start, end) overlaps any span in `spans` but `exceptId`. */
export function overlapsAny(spans: StreamSpan[], start: number, end: number, exceptId?: string): boolean {
  return spans.some((s) => s.id !== exceptId && s.startTime < end - ON_EPS && s.endTime > start + ON_EPS)
}

/** "Riser" → "Riser 2", "Riser 2" → "Riser 3". */
export function nextName(label: string): string {
  const m = /^(.*?)\s*(\d+)$/.exec(label)
  return m ? `${m[1]} ${Number(m[2]) + 1}` : `${label} 2`
}

/** A shade of a group's colour for its `i`-th stream: alternately darker and lighter, never far from it. */
export function shade(hex: string, i: number): string {
  if (i === 0 || !/^#[0-9a-f]{6}$/i.test(hex)) return hex
  const f = [0, 0.18, -0.15, 0.3, -0.25][i % 5]
  const ch = (k: number) => {
    const v = parseInt(hex.slice(k, k + 2), 16)
    const out = f > 0 ? v + (255 - v) * f : v * (1 + f)
    return Math.round(Math.max(0, Math.min(255, out))).toString(16).padStart(2, '0')
  }
  return `#${ch(1)}${ch(3)}${ch(5)}`
}

/** The colour a stream draws in: its group's family, else its name's family, else slate. */
export function streamColor(doc: StrataDocument, layer: StreamsLayer): string {
  const groups = streamGroups(doc)
  const g = groups.find((x) => x.id === layer.data.group)
  if (g) {
    const siblings = orderedStreams(doc).filter((l) => l.data.group === g.id)
    return shade(g.color, Math.max(0, siblings.findIndex((l) => l.id === layer.id)))
  }
  return streamTerm(layer.data.type)?.color ?? '#475569'
}

// ── Document edits (pure; the store applies them) ──

const newId = (): string => crypto.randomUUID()

function withLayers(doc: StrataDocument, layers: Layer[]): StrataDocument {
  return { ...doc, layers, widgets: widgetBlocks({ widgets: doc.widgets, layers }) }
}

function mapStream(doc: StrataDocument, layerId: string, fn: (l: StreamsLayer) => StreamsLayer): StrataDocument {
  return { ...doc, layers: doc.layers.map((l) => (l.id === layerId && l.type === 'streams' ? fn(l) : l)) }
}

/** A new, empty stream, named from a term or a label, at the top of its group. */
export function addStream(doc: StrataDocument, opts: { type: string | null; label: string; group?: string | null }): { doc: StrataDocument; layerId: string } {
  const top = Math.max(0, ...doc.layers.map((l) => l.displayOrder)) + 1
  const layer: StreamsLayer = {
    id: newId(),
    type: 'streams',
    label: opts.label,
    visibility: true,
    locked: false,
    fillColorDefault: '#ffffff',
    strokeColorDefault: '#475569',
    displayOrder: top,
    data: { type: opts.type, group: opts.group ?? null, spans: [] },
  }
  return { doc: withLayers(doc, [...doc.layers, layer]), layerId: layer.id }
}

/** The document with a stream's fields changed (label, type, group). */
export function updateStream(doc: StrataDocument, layerId: string, patch: { label?: string; type?: string | null; group?: string | null }): StrataDocument {
  return mapStream(doc, layerId, (l) => ({
    ...l,
    ...(patch.label !== undefined ? { label: patch.label } : {}),
    data: {
      ...l.data,
      ...(patch.type !== undefined ? { type: patch.type } : {}),
      ...(patch.group !== undefined ? { group: patch.group } : {}),
    },
  }))
}

export function removeStream(doc: StrataDocument, layerId: string): StrataDocument {
  return withLayers(doc, doc.layers.filter((l) => l.id !== layerId))
}

/**
 * A new span in a stream. One that would overlap a span already there goes
 * into the next stream of the same name and group, made when there is none
 * ("Riser" → "Riser 2"), so spans never overlap within a stream.
 */
export function addStreamSpan(doc: StrataDocument, layerId: string, start: number, end: number, steps = DEFAULT_STEPS): { doc: StrataDocument; layerId: string; spanId: string } | null {
  const a = Math.max(0, Math.min(start, end))
  const b = Math.min(doc.duration || Infinity, Math.max(start, end))
  if (b - a < 0.05) return null
  const home = streamLayers(doc).find((l) => l.id === layerId)
  if (!home) return null
  let target: StreamsLayer | undefined = home
  let next = doc
  const seen = new Set<string>()
  while (target && overlapsAny(target.data.spans, a, b)) {
    seen.add(target.id)
    const label = nextName(target.label)
    const t: StreamsLayer = target
    target = streamLayers(next).find((l) => !seen.has(l.id) && l.label === label && l.data.type === t.data.type && l.data.group === t.data.group)
    if (!target) {
      const made = addStream(next, { type: t.data.type, label, group: t.data.group })
      next = made.doc
      // Just under the stream it overflows from.
      next = { ...next, layers: next.layers.map((l) => (l.id === made.layerId ? { ...l, displayOrder: t.displayOrder - 0.5 } : l)) }
      target = streamLayers(next).find((l) => l.id === made.layerId)
    }
  }
  if (!target) return null
  const mid = fromStep(Math.floor((steps - 1) / 2), steps)
  const span: StreamSpan = { id: newId(), startTime: a, endTime: b, keyframes: [{ time: a, prominence: mid, depth: mid }] }
  const doneId = target.id
  next = mapStream(next, doneId, (l) => ({ ...l, data: { ...l.data, spans: [...l.data.spans, span].sort((x, y) => x.startTime - y.startTime) } }))
  return { doc: next, layerId: doneId, spanId: span.id }
}

/** Find a stream span anywhere in the document. */
export function findStreamSpan(doc: StrataDocument, spanId: string): { layer: StreamsLayer; span: StreamSpan } | null {
  for (const layer of streamLayers(doc)) {
    const span = layer.data.spans.find((s) => s.id === spanId)
    if (span) return { layer, span }
  }
  return null
}

/** The document with one stream span replaced by `fn` of it; null from `fn` removes it. */
export function updateStreamSpan(doc: StrataDocument, spanId: string, fn: (s: StreamSpan) => StreamSpan | null): StrataDocument {
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return doc
  return mapStream(doc, hit.layer.id, (l) => ({
    ...l,
    data: {
      ...l.data,
      spans: l.data.spans
        .map((s) => (s.id === spanId ? fn(s) : s))
        .filter((s): s is StreamSpan => s !== null)
        .map((s) => ({ ...s, keyframes: normalizeKeyframes(s) })),
    },
  }))
}

/**
 * One end of a span moved to `t`: kept inside its neighbours and the track,
 * and at least 0.1 s long. Keyframes past the new end are dropped. A moved end
 * is no longer "left short" unless it stays where it was.
 */
export function moveStreamEnd(doc: StrataDocument, spanId: string, end: 'start' | 'end', t: number): StrataDocument {
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return doc
  const others = hit.layer.data.spans.filter((s) => s.id !== spanId)
  return updateStreamSpan(doc, spanId, (s) => {
    if (end === 'start') {
      const floor = Math.max(0, ...others.filter((o) => o.endTime <= s.startTime + ON_EPS).map((o) => o.endTime))
      const time = Math.max(floor, Math.min(t, s.endTime - 0.1))
      const kept = s.keyframes.filter((k) => k.time > time)
      const first = { ...valueAt(s, time), time, ramp: valueAt(s, time) && s.keyframes.some((k) => k.ramp && k.time <= time) }
      return { ...s, startTime: time, keyframes: [first, ...kept], startApart: false }
    }
    const ceil = Math.min(doc.duration || Infinity, ...others.filter((o) => o.startTime >= s.endTime - ON_EPS).map((o) => o.startTime))
    const time = Math.min(ceil, Math.max(t, s.startTime + 0.1))
    return { ...s, endTime: time, keyframes: s.keyframes.filter((k) => k.time < time), endApart: false }
  })
}

/** The span in the same stream that touches `spanId` at that end, if any: the other side of a shared edge. */
export function touchingSpan(doc: StrataDocument, spanId: string, end: 'start' | 'end'): StreamSpan | null {
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return null
  const at = end === 'start' ? hit.span.startTime : hit.span.endTime
  return hit.layer.data.spans.find((o) => o.id !== spanId && Math.abs((end === 'start' ? o.endTime : o.startTime) - at) <= ON_EPS) ?? null
}

/**
 * The edge two touching spans of one stream share, moved to `t` for both, as
 * a Segments boundary moves (docs/decisions.md, "Streams: One Stretch per
 * Value"). Neither span can shrink below a tenth of a second.
 */
export function moveSharedEdge(doc: StrataDocument, leftId: string, rightId: string, t: number): StrataDocument {
  const left = findStreamSpan(doc, leftId)?.span
  const right = findStreamSpan(doc, rightId)?.span
  if (!left || !right) return doc
  const time = Math.max(left.startTime + 0.1, Math.min(right.endTime - 0.1, t))
  // Whichever side the edge moves away from goes first, so the other has room.
  return time >= left.endTime
    ? moveStreamEnd(moveStreamEnd(doc, rightId, 'start', time), leftId, 'end', time)
    : moveStreamEnd(moveStreamEnd(doc, leftId, 'end', time), rightId, 'start', time)
}

/** A stream span's label set, with a slug made from it the first time (one namespace with Segments' spans and markers). */
export function labelStreamSpan(doc: StrataDocument, spanId: string, label: string, taken: Set<string>): StrataDocument {
  return updateStreamSpan(doc, spanId, (s) => {
    const text = label.trim()
    const base = text ? slugify(text) : null
    const slug = s.slug || (base ? uniqueSlug(base, taken) : null)
    return { ...s, label: text || null, slug }
  })
}

/** The Streams block's groups or steps changed. */
export function setStreamsBlock(doc: StrataDocument, patch: Partial<Pick<WidgetBlock, 'groups' | 'steps'>>): StrataDocument {
  const blocks = widgetBlocks(doc)
  const has = blocks.some((w) => w.type === 'streams')
  const list = has ? blocks : [...blocks, { type: 'streams' as BlockType }]
  return { ...doc, widgets: list.map((w) => (w.type === 'streams' ? { ...w, ...patch } : w)) }
}

/** A new group, coloured from the first stream's family if it has one. */
export function addGroup(doc: StrataDocument, label: string, color: string): { doc: StrataDocument; groupId: string } {
  const g: StreamsGroup = { id: newId(), label, color }
  return { doc: setStreamsBlock(doc, { groups: [...streamGroups(doc), g] }), groupId: g.id }
}

export function updateGroup(doc: StrataDocument, groupId: string, patch: Partial<Omit<StreamsGroup, 'id'>>): StrataDocument {
  return setStreamsBlock(doc, { groups: streamGroups(doc).map((g) => (g.id === groupId ? { ...g, ...patch } : g)) })
}

/** A group removed; its streams stay, ungrouped. */
export function removeGroup(doc: StrataDocument, groupId: string): StrataDocument {
  const next = setStreamsBlock(doc, { groups: streamGroups(doc).filter((g) => g.id !== groupId) })
  return { ...next, layers: next.layers.map((l) => (l.type === 'streams' && l.data.group === groupId ? { ...l, data: { ...l.data, group: null } } : l)) }
}

// ── Attached ends follow their moment ──

/**
 * The document after an edit, with each stream end that sat on a Segments
 * boundary moved where that boundary went (widgets/streams.md §5.2). A
 * boundary "went" when a span that kept its id has a new start or end; the
 * end follows only if no Segments boundary is left at the old time. Keyframes
 * stretch with the span. An end whose move would make its span too short or
 * overlap its neighbour stays, and so does one left short on purpose (it was
 * never on the moment). Returns `next` itself when nothing follows.
 */
export function followMoments(prev: StrataDocument, next: StrataDocument): StrataDocument {
  const prevForms = new Map(prev.layers.filter((l) => l.type === 'segmentation').map((l) => [l.id, l]))
  const changed = next.layers.filter((l) => l.type === 'segmentation' && prevForms.get(l.id) !== l)
  if (!changed.length || !next.layers.some((l) => l.type === 'streams' && l.data.spans.length)) return next

  const before = new Map<string, { startTime: number; endTime: number }>()
  for (const l of changed) for (const s of segmentSpans(prevForms.get(l.id) ?? l)) before.set(s.id, s)
  const moves = new Map<number, number>()
  for (const l of changed)
    for (const s of segmentSpans(l)) {
      const was = before.get(s.id)
      if (!was) continue
      if (Math.abs(was.startTime - s.startTime) > ON_EPS && !moves.has(was.startTime)) moves.set(was.startTime, s.startTime)
      if (Math.abs(was.endTime - s.endTime) > ON_EPS && !moves.has(was.endTime)) moves.set(was.endTime, s.endTime)
    }
  if (!moves.size) return next
  const remaining = next.layers.flatMap((l) => segmentSpans(l).flatMap((s) => [s.startTime, s.endTime]))
  const target = (t: number): number | null => {
    for (const [from, to] of moves) if (Math.abs(from - t) < ON_EPS) return remaining.some((r) => Math.abs(r - t) < ON_EPS) ? null : to
    return null
  }

  let any = false
  const layers = next.layers.map((l) => {
    if (l.type !== 'streams') return l
    let touched = false
    const spans = l.data.spans.map((s) => {
      const start = s.startApart ? null : target(s.startTime)
      const end = s.endApart ? null : target(s.endTime)
      if (start === null && end === null) return s
      const a = start ?? s.startTime
      const b = end ?? s.endTime
      if (b - a < 0.1 || overlapsAny(l.data.spans, a, b, s.id)) return s
      const k = (b - a) / (s.endTime - s.startTime)
      touched = true
      return { ...s, startTime: a, endTime: b, keyframes: s.keyframes.map((x) => ({ ...x, time: a + (x.time - s.startTime) * k })) }
    })
    if (!touched) return l
    any = true
    return { ...l, data: { ...l.data, spans } }
  })
  return any ? { ...next, layers } : next
}

// ── Moving, renaming and reordering ──

/**
 * A whole span moved so it starts at `start`, keeping its length and its
 * keyframes' places within it, kept inside the track and between its
 * neighbours. Ends left short stay so only if they don't move.
 */
export function moveStreamSpan(doc: StrataDocument, spanId: string, start: number): StrataDocument {
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return doc
  const { span } = hit
  const len = span.endTime - span.startTime
  const others = hit.layer.data.spans.filter((s) => s.id !== spanId)
  const before = others.filter((o) => o.endTime <= span.startTime + ON_EPS)
  const after = others.filter((o) => o.startTime >= span.endTime - ON_EPS)
  const floor = Math.max(0, ...before.map((o) => o.endTime))
  const ceil = Math.min(doc.duration || Infinity, ...after.map((o) => o.startTime))
  const a = Math.max(floor, Math.min(start, ceil - len))
  const shift = a - span.startTime
  if (Math.abs(shift) < 1e-6 || a < floor - ON_EPS) return doc
  return updateStreamSpan(doc, spanId, (s) => ({
    ...s,
    startTime: s.startTime + shift,
    endTime: s.endTime + shift,
    keyframes: s.keyframes.map((k) => ({ ...k, time: k.time + shift })),
    startApart: undefined,
    endApart: undefined,
  }))
}

/** A stream's type changed; its name follows when it was still the old type's name (or empty). */
export function setStreamType(doc: StrataDocument, layerId: string, type: string | null): StrataDocument {
  const layer = streamLayers(doc).find((l) => l.id === layerId)
  if (!layer) return doc
  const own = doc.vocabulary.streamTypes ?? []
  const oldName = streamTerm(layer.data.type, own)?.label
  const newName = streamTerm(type, own)?.label
  const follows = !layer.label.trim() || layer.label === oldName || /^Stream( \d+)?$/.test(layer.label)
  return updateStream(doc, layerId, { type, ...(follows && newName ? { label: newName } : {}) })
}

/**
 * One of the file's own stream terms renamed: its label changes, its id stays
 * (files and queries refer to the id), and every stream still named after it
 * takes the new name. A stream the analyst named otherwise keeps its name.
 * Built-in terms can't be renamed. docs/decisions.md, "Renaming Your Own
 * Stream Terms".
 */
export function renameStreamTerm(doc: StrataDocument, termId: string, label: string): StrataDocument {
  const own = doc.vocabulary.streamTypes ?? []
  const term = own.find((t) => t.id === termId)
  const text = label.trim()
  if (!term || !text || text === term.label) return doc
  let next: StrataDocument = { ...doc, vocabulary: { ...doc.vocabulary, streamTypes: own.map((t) => (t.id === termId ? { ...t, label: text } : t)) } }
  for (const layer of streamLayers(doc)) {
    if (layer.data.type === termId && layer.label === term.label) next = updateStream(next, layer.id, { label: text })
  }
  return next
}

/**
 * A stream moved to just above `targetId` in the drawing order, joining the
 * target's group. Display orders are renumbered so the streams keep the
 * order they show in.
 */
export function moveStreamBefore(doc: StrataDocument, layerId: string, targetId: string): StrataDocument {
  return moveStreamBeside(doc, layerId, targetId, 'before')
}

/**
 * A stream moved to just above or just below another, into the other's group.
 * Below a group's last stream is the bottom of that group, so a stream can be
 * dropped onto the end of a group as well as its top.
 */
export function moveStreamBeside(doc: StrataDocument, layerId: string, targetId: string, side: 'before' | 'after'): StrataDocument {
  if (layerId === targetId) return doc
  const order = orderedStreams(doc)
  const moving = order.find((l) => l.id === layerId)
  const target = order.find((l) => l.id === targetId)
  if (!moving || !target) return doc
  const rest = order.filter((l) => l.id !== layerId)
  rest.splice(rest.indexOf(target) + (side === 'after' ? 1 : 0), 0, { ...moving, data: { ...moving.data, group: target.data.group } })
  // Top of the drawing order has the highest displayOrder.
  const placed = new Map(rest.map((l, i) => [l.id, { group: l.data.group, displayOrder: rest.length - i }]))
  return {
    ...doc,
    layers: doc.layers.map((l) => {
      const p = placed.get(l.id)
      return p && l.type === 'streams' ? { ...l, displayOrder: p.displayOrder, data: { ...l.data, group: p.group } } : l
    }),
  }
}

/** A stream moved into a group (or out of all, with null), at the top of it. */
export function moveStreamToGroup(doc: StrataDocument, layerId: string, groupId: string | null): StrataDocument {
  const first = orderedStreams(doc).find((l) => l.id !== layerId && l.data.group === groupId)
  const grouped = updateStream(doc, layerId, { group: groupId })
  return first ? moveStreamBefore(grouped, layerId, first.id) : grouped
}

/** A group moved to just above another. */
export function moveGroupBefore(doc: StrataDocument, groupId: string, targetId: string): StrataDocument {
  if (groupId === targetId) return doc
  const groups = streamGroups(doc)
  const moving = groups.find((g) => g.id === groupId)
  if (!moving || !groups.some((g) => g.id === targetId)) return doc
  const rest = groups.filter((g) => g.id !== groupId)
  rest.splice(rest.findIndex((g) => g.id === targetId), 0, moving)
  return setStreamsBlock(doc, { groups: rest })
}

// ── What removing would lose ──

export interface RemovalCost {
  layers: number
  spans: number
  commentary: number
}

/** What removing these layers deletes: how many, their spans, and the commentary on those spans (which stays, on its time). */
export function removalCost(doc: StrataDocument, layerIds: string[]): RemovalCost {
  const ids = new Set(layerIds)
  const layers = doc.layers.filter((l) => ids.has(l.id))
  const spanIds = new Set(layers.flatMap((l) => (l.type === 'streams' ? l.data.spans : segmentSpans(l)).map((s) => s.id)))
  const commentary = doc.layers
    .filter((l) => l.type === 'written-analysis')
    .flatMap((l) => (l.type === 'written-analysis' ? l.data.blocks : []))
    .filter((b) => 'spanId' in b.anchor && spanIds.has(b.anchor.spanId)).length
  return { layers: layers.length, spans: spanIds.size, commentary }
}

/** Whether removing would delete anything an analyst made: a span, or commentary on one. */
export function losesData(cost: RemovalCost): boolean {
  return cost.spans > 0 || cost.commentary > 0
}
