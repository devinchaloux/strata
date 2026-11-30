/**
 * Reading a document into the app — the one gate every document passes
 * through, whether it comes from Open, the demo, or crash recovery.
 *
 * Three jobs, in order:
 *   1. Identify. Refuse anything that isn't a .strata document at all.
 *   2. Validate what the app cannot work around (a span with no times, a layer
 *      that isn't an object) and refuse with a message naming the exact place.
 *   3. Normalize what it can: fill in every field the app assumes exists but an
 *      older or hand-written file may lack. `vocabulary.modes`, for example,
 *      arrived after version 1 files were already being written, and its
 *      absence used to crash Document Settings.
 *
 * Problems that don't stop the file opening — overlapping spans in a layer, a
 * widget type this version doesn't draw, a file from a newer format version —
 * come back as `notices` for the UI to show. Nothing is silently dropped: a
 * layer the app can't draw is kept in the document and saved back unchanged.
 */

import type { StrataDocument, Layer, Span, SegmentationData, GridSegment, WidgetBlock, StreamKeyframe, StreamSpan } from '@/types/strata'
import { normalizeKeyframes } from '@/lib/streams'
import { sectionize } from '@/lib/streamSections'
import { FILL_PATTERNS } from '@/lib/patterns'
import { widgetBlocks } from '@/lib/widgets'
import { findOverlaps } from '@/lib/spanEdit'
import { formatTime } from '@/lib/youtube'
import { FILE_FORMAT_VERSION, migrate } from '@/lib/migrations'
import { slugify, uniqueSlug } from '@/lib/slug'
import { parseHypermeter } from '@/lib/hypermeter'

/** The newest file format this build understands. */
export const SUPPORTED_FILE_FORMAT_VERSION = FILE_FORMAT_VERSION

/** A file that cannot be opened. The message is written for the analyst. */
export class DocumentError extends Error {}

export interface LoadResult {
  doc: StrataDocument
  notices: string[]
}

type Obj = Record<string, unknown>

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback)

export function readDocument(raw: unknown): LoadResult {
  // ── 1. Identify ──
  if (!isObj(raw)) throw new DocumentError('This file is not a Strata analysis.')
  if (
    typeof raw.strataVersion !== 'string' ||
    typeof raw.fileFormatVersion !== 'number' ||
    typeof raw.title !== 'string' ||
    !Array.isArray(raw.layers)
  ) {
    throw new DocumentError(
      'This doesn’t look like a Strata analysis: it’s missing parts every analysis has (strataVersion, fileFormatVersion, title, layers).',
    )
  }

  // Older formats are upgraded step by step before anything else reads them.
  const input = migrate(raw) as Obj & { fileFormatVersion: number; title: string; layers: unknown[] }
  const notices: string[] = []
  if (input.fileFormatVersion > SUPPORTED_FILE_FORMAT_VERSION) {
    notices.push(
      `This file was written by a newer version of Strata (format ${input.fileFormatVersion}). ` +
        'This version may not show everything in the file. If you save from here, you may lose what it can’t show.',
    )
  }

  // ── 2 & 3. Validate and normalize, layer by layer ──
  const spanIds = new Set<string>()
  const layers = oneBarLayer(input.layers.map((raw, i) => readLayer(raw, i, spanIds, notices)))
  const lastSpanEnd = Math.max(
    0,
    ...layers.flatMap((l) => (l.type === 'segmentation' ? l.data.spans.map((s) => s.endTime) : [])),
  )

  const now = new Date().toISOString()
  const vocab = isObj(input.vocabulary) ? input.vocabulary : {}
  const source = isObj(input.source) ? input.source : {}

  const doc = {
    ...input,
    createdAt: str(input.createdAt, now),
    updatedAt: str(input.updatedAt, now),
    artist: Array.isArray(input.artist)
      ? input.artist.filter((a): a is string => typeof a === 'string')
      : typeof input.artist === 'string'
        ? [input.artist]
        : [],
    duration: isNum(input.duration) && input.duration > 0 ? input.duration : lastSpanEnd,
    source: {
      ...source,
      type: source.type === 'local' ? 'local' : 'youtube',
      sourceOffset: isNum(source.sourceOffset) ? source.sourceOffset : 0,
    },
    vocabulary: {
      ...vocab,
      spanTypes: Array.isArray(vocab.spanTypes) ? vocab.spanTypes : [],
      pointMarkerTypes: Array.isArray(vocab.pointMarkerTypes) ? vocab.pointMarkerTypes : [],
      modes: Array.isArray(vocab.modes) ? vocab.modes : [],
    },
    pointMarkers: readPointMarkers(input.pointMarkers),
    layers,
  } as StrataDocument
  if (input.beatGrid !== undefined) doc.beatGrid = readBeatGrid(input.beatGrid, notices)
  // Widgets as blocks: a list, deduplicated, with the blocks its layers need.
  // A file that never had one gets none, unless a tempo layer needs a block.
  if (Array.isArray(input.widgets) || layers.some((l) => l.type === 'tempo' || l.type === 'streams')) {
    doc.widgets = widgetBlocks({ widgets: Array.isArray(input.widgets) ? input.widgets.filter(isObj) as unknown as WidgetBlock[] : [], layers }).map(readPatterns)
  }

  return { doc: fillMissingSlugs(doc), notices }
}

/**
 * A labelled span with no slug can't be linked to from commentary or targeted
 * by an embed. Older files (and the demo) have none, so they're derived here,
 * from the label, unique across the document and in time order. Existing slugs
 * are never changed: something may already point at them.
 */
function fillMissingSlugs(doc: StrataDocument): StrataDocument {
  const spans = doc.layers.flatMap((l) => (l.type === 'segmentation' ? l.data.spans : []))
  const markers = doc.pointMarkers
  if (![...spans, ...markers].some((s) => s.label && !s.slug)) return doc
  const taken = new Set([...spans, ...markers].map((s) => s.slug).filter((x): x is string => !!x))
  const assigned = new Map<string, string>()
  // Spans first, then markers, each in time order: one namespace for both.
  const ordered = [
    ...[...spans].sort((a, b) => a.startTime - b.startTime),
    ...[...markers].sort((a, b) => a.timestamp - b.timestamp),
  ]
  for (const s of ordered) {
    if (s.slug || !s.label) continue
    const base = slugify(s.label)
    if (!base) continue
    const slug = uniqueSlug(base, taken)
    taken.add(slug)
    assigned.set(s.id, slug)
  }
  return {
    ...doc,
    layers: doc.layers.map((l) =>
      l.type === 'segmentation'
        ? { ...l, data: { ...l.data, spans: l.data.spans.map((s) => (assigned.has(s.id) ? { ...s, slug: assigned.get(s.id)! } : s)) } }
        : l,
    ),
    pointMarkers: markers.map((m) => (assigned.has(m.id) ? { ...m, slug: assigned.get(m.id)! } : m)),
  }
}

/**
 * A document has at most one bar layer (Layer.role 'bars'): the first form
 * layer that claims it keeps it, and any other loses it. A role this version
 * doesn't know is kept as it is, so saving round-trips it.
 */
function oneBarLayer(layers: Layer[]): Layer[] {
  let found = false
  return layers.map((l) => {
    if (l.role !== 'bars') return l
    if (l.type === 'segmentation' && !found) {
      found = true
      return l
    }
    const rest = { ...l }
    delete rest.role
    return rest
  })
}

function readLayer(raw: unknown, index: number, spanIds: Set<string>, notices: string[]): Layer {
  const where = `Layer ${index + 1}`
  if (!isObj(raw)) throw new DocumentError(`${where} is not a layer object.`)
  if (typeof raw.id !== 'string') throw new DocumentError(`${where} has no id.`)
  const label = str(raw.label, `Layer ${index + 1}`)

  const base = {
    ...raw,
    label,
    visibility: typeof raw.visibility === 'boolean' ? raw.visibility : true,
    locked: typeof raw.locked === 'boolean' ? raw.locked : false,
    fillColorDefault: str(raw.fillColorDefault, '#ffffff'),
    strokeColorDefault: str(raw.strokeColorDefault, '#475569'),
    displayOrder: isNum(raw.displayOrder) ? raw.displayOrder : index,
  }

  if (raw.type === 'written-analysis') return readAnalysisLayer(base, raw, where)

  if (raw.type === 'tempo') {
    // Tempo reads another layer; one with no readable source is kept as it is.
    const data = isObj(raw.data) ? raw.data : {}
    const source = isObj(data.source) ? data.source : null
    if (source && typeof source.layerId === 'string') {
      const unit = source.unit === 'beat' ? 'beat' : 'bar'
      return { ...base, type: 'tempo', data: { ...data, source: { layerId: source.layerId, unit } } } as Layer
    }
    notices.push(`"${label}" is a tempo layer that doesn't say which layer to read. It is kept in the file unchanged.`)
    return base as unknown as Layer
  }

  if (raw.type === 'streams') return readStreamsLayer(base, raw, label, spanIds, notices)

  if (raw.type !== 'segmentation') {
    // Kept verbatim so saving round-trips it; WorkArea only draws its own type.
    notices.push(
      `"${label}" is a ${String(raw.type)} layer, which this version of Strata can't display yet. It is kept in the file unchanged.`,
    )
    return base as unknown as Layer
  }

  const data = isObj(raw.data) ? raw.data : {}
  const rawSpans = Array.isArray(data.spans) ? data.spans : []
  const spans = rawSpans
    .map((s, j) => readSpan(s, `"${label}", span ${j + 1}`, spanIds, notices))
    .sort((a, b) => a.startTime - b.startTime)

  const overlaps = findOverlaps(spans)
  if (overlaps.length > 0) {
    const byId = new Map(spans.map((s) => [s.id, s]))
    const [a, b] = overlaps[0].map((id) => byId.get(id)!)
    notices.push(
      `"${label}" has ${overlaps.length === 1 ? 'two spans that overlap' : `${overlaps.length} overlapping pairs of spans`}` +
        ` (first at ${formatTime(b.startTime)}–${formatTime(a.endTime)}). Spans within one layer shouldn't overlap: ` +
        'they draw on top of each other. Move a boundary or put one of them on its own layer.',
    )
  }

  const segmentData: SegmentationData = { ...data, spans }
  return { ...base, type: 'segmentation', data: segmentData } as Layer
}

/** A written-analysis layer: commentary blocks, each anchored to a span or a time range. */
function readAnalysisLayer(base: Obj, raw: Obj, where: string): Layer {
  const data = isObj(raw.data) ? raw.data : {}
  const blocks = (Array.isArray(data.blocks) ? data.blocks : []).map((b, i) => {
    const at = `${where}, commentary ${i + 1}`
    if (!isObj(b) || typeof b.id !== 'string') throw new DocumentError(`${at} has no id.`)
    const a = isObj(b.anchor) ? b.anchor : null
    const anchor =
      a && typeof a.spanId === 'string'
        ? { spanId: a.spanId }
        : a && isNum(a.start) && isNum(a.end) && a.end > a.start
          ? { start: a.start, end: a.end }
          : null
    if (!anchor) throw new DocumentError(`${at} isn't attached to a span or a time range.`)
    return { id: b.id, anchor, text: typeof b.text === 'string' ? b.text : '' }
  })
  return { ...base, type: 'written-analysis', data: { blocks } } as Layer
}

function readSpan(raw: unknown, where: string, spanIds: Set<string>, notices: string[]): Span {
  if (!isObj(raw)) throw new DocumentError(`${where} is not a span object.`)
  if (typeof raw.id !== 'string' || raw.id === '') throw new DocumentError(`${where} has no id.`)
  if (spanIds.has(raw.id)) throw new DocumentError(`${where} reuses the id "${raw.id}", which another span already has.`)
  spanIds.add(raw.id)
  if (!isNum(raw.startTime) || !isNum(raw.endTime)) {
    throw new DocumentError(`${where} is missing its start or end time.`)
  }
  if (raw.endTime <= raw.startTime) {
    throw new DocumentError(`${where} ends (${raw.endTime}s) at or before it starts (${raw.startTime}s).`)
  }
  if (raw.hypermeter != null && !isHypermeter(raw.hypermeter)) {
    // Written as text by hand ("4=1"), it is read as one; anything else can't be drawn.
    const read = typeof raw.hypermeter === 'string' ? parseHypermeter(raw.hypermeter) : null
    if (read) return { ...raw, hypermeter: read } as unknown as Span
    notices.push(`${where} has a hypermeter Strata can't read (${JSON.stringify(raw.hypermeter)}). It was left out.`)
    const rest = { ...raw }
    delete rest.hypermeter
    return rest as unknown as Span
  }
  return raw as unknown as Span
}

/** A hypermeter as the format writes it: { count, becomes? }, whole numbers from 1. */
function isHypermeter(v: unknown): boolean {
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) >= 1
  return isObj(v) && whole(v.count) && (v.becomes === undefined || whole(v.becomes))
}

/** Grid segments that make sense (a start, a positive tempo, whole beats per bar), in time order. */
function readBeatGrid(raw: unknown, notices: string[]): GridSegment[] {
  if (!Array.isArray(raw)) return []
  const ok = raw.filter(
    (g): g is GridSegment =>
      isObj(g) &&
      typeof g.id === 'string' &&
      isNum(g.start) &&
      g.start >= 0 &&
      isNum(g.bpm) &&
      g.bpm > 0 &&
      Number.isInteger(g.beatsPerBar) &&
      (g.beatsPerBar as number) >= 1,
  )
  if (ok.length < raw.length) {
    const n = raw.length - ok.length
    notices.push(`${n} beat-grid segment${n === 1 ? " couldn't" : "s couldn't"} be read and ${n === 1 ? 'was' : 'were'} left out.`)
  }
  return ok.sort((a, b) => a.start - b.start)
}

function readPointMarkers(raw: unknown): StrataDocument['pointMarkers'] {
  if (!Array.isArray(raw)) return []
  return raw.map((m, i) => {
    if (!isObj(m) || typeof m.id !== 'string' || !isNum(m.timestamp)) {
      throw new DocumentError(`Point marker ${i + 1} is missing its id or timestamp.`)
    }
    return m as unknown as StrataDocument['pointMarkers'][number]
  })
}

/** A block's patterns per way of playing, keeping only those this version draws. */
function readPatterns(w: WidgetBlock): WidgetBlock {
  if (w.patterns === undefined) return w
  const kept = Object.fromEntries(Object.entries(isObj(w.patterns) ? w.patterns : {}).filter(([, p]) => FILL_PATTERNS.some((x) => x.id === p)))
  const rest = { ...w }
  delete rest.patterns
  return Object.keys(kept).length ? { ...rest, patterns: kept as WidgetBlock['patterns'] } : rest
}

/**
 * A stream (widgets/streams.md): its spans in time order, each with at least
 * one keyframe and values clamped to 0–1. A span without a usable time is left
 * out and named; spans that overlap in one stream are kept, and named, since
 * the analyst can fix them where they can see them.
 */
function readStreamsLayer(base: Record<string, unknown>, raw: Record<string, unknown>, label: string, spanIds: Set<string>, notices: string[]): Layer {
  const data = isObj(raw.data) ? raw.data : {}
  const clamp = (v: unknown, d: number) => (isNum(v) ? Math.max(0, Math.min(1, v)) : d)
  const spans: StreamSpan[] = []
  for (const [j, s] of (Array.isArray(data.spans) ? data.spans : []).entries()) {
    if (!isObj(s) || typeof s.id !== 'string' || !isNum(s.startTime) || !isNum(s.endTime) || s.endTime <= s.startTime) {
      notices.push(`"${label}", stream span ${j + 1} has no usable time and was left out.`)
      continue
    }
    if (spanIds.has(s.id)) {
      notices.push(`"${label}", stream span ${j + 1} repeats an id and was left out.`)
      continue
    }
    spanIds.add(s.id)
    const keyframes: StreamKeyframe[] = (Array.isArray(s.keyframes) ? s.keyframes : [])
      .filter((k): k is Record<string, unknown> => isObj(k) && isNum(k.time))
      .map((k) => ({ time: k.time as number, prominence: clamp(k.prominence, 0.5), depth: clamp(k.depth, 0.5), ...(k.ramp === true ? { ramp: true } : {}) }))
    const span: StreamSpan = {
      ...(s as unknown as StreamSpan),
      // A way of playing and a role are ids or null; anything else is read as null.
      ...('type' in s ? { type: typeof s.type === 'string' ? s.type : null } : {}),
      ...('role' in s ? { role: typeof s.role === 'string' ? s.role : null } : {}),
      keyframes: normalizeKeyframes({ startTime: s.startTime, endTime: s.endTime, keyframes }),
    }
    // A span from before sections held its changes of prominence inside it;
    // each becomes a section of its own (docs/decisions.md, "Streams Are Made
    // of Sections"). The first keeps the span's id, so its words stay.
    for (const piece of sectionize(span)) {
      if (piece.id !== span.id) spanIds.add(piece.id)
      spans.push(piece)
    }
  }
  spans.sort((a, b) => a.startTime - b.startTime)
  if (spans.some((s, i) => i > 0 && s.startTime < spans[i - 1].endTime - 1e-3))
    notices.push(`"${label}" has stream spans that overlap. They are kept; move one to fix it.`)
  return {
    ...base,
    type: 'streams',
    data: { type: typeof data.type === 'string' ? data.type : null, group: typeof data.group === 'string' ? data.group : null, spans },
  } as Layer
}

