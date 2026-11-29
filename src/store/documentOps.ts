/**
 * Pure helpers the document store's actions share: mapping a layer's spans,
 * keeping links and slugs right after a write, the bar layer's role, and
 * what a removal leaves behind. No state; every function takes a document
 * and returns one (or a part of one).
 */
import type { StrataDocument, Layer, Span, PointMarker, GridSegment, Hypermeter } from '@/types/strata'
import { segmentSpans } from '@/lib/layers'
import { applyMoves, boundaryMoves, followLinks, repairParentLinks, type Move } from '@/lib/linkedBoundaries'
import { sortedSegments, segmentAt, barLength } from '@/lib/beatGrid'
import { boundaryOnBar } from '@/lib/hypermeter'
import type { SegmentationData } from '@/types/strata'
import { findOverlaps, rippleSpanEnd } from '@/lib/spanEdit'
import { slugify, uniqueSlug, slugsInUse, allSpans } from '@/lib/slug'
import { reanchorOrphans } from '@/widgets/written-analysis/commentary'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function now(): string {
  return new Date().toISOString()
}

export function mapLayer(layers: Layer[], id: string, fn: (layer: Layer) => Layer): Layer[] {
  return layers.map((l) => (l.id === id ? fn(l) : l))
}

// Every span write funnels through here, which is where the tiling invariant
// is enforced: a write that would make two spans in one layer overlap is
// dropped and the layer is returned unchanged (docs/decisions.md, 2026-09-27).
// Gestures already respect the invariant; this catches any caller that doesn't.
export function mapSegmentSpans(layer: Layer, fn: (spans: Span[]) => Span[]): Layer {
  if (layer.type !== 'segmentation') return layer
  const data = layer.data as SegmentationData
  const next = fn(data.spans)
  // Untouched layers keep their identity, so memoized layers don't re-render:
  // on a large analysis a one-span edit used to redraw every layer.
  if (next === data.spans) return layer
  if (findOverlaps(next).length > findOverlaps(data.spans).length) return layer
  return { ...layer, data: { ...data, spans: next } }
}

/** Apply a per-span patch function to every span whose id is in `ids`. */
export function patchSpans(doc: StrataDocument, ids: Set<string>, fn: (s: Span) => Span): StrataDocument {
  return {
    ...doc,
    layers: doc.layers.map((l) =>
      mapSegmentSpans(l, (spans) => (spans.some((s) => ids.has(s.id)) ? spans.map((s) => (ids.has(s.id) ? fn(s) : s)) : spans)),
    ),
  }
}

/**
 * The layers with `layerId` made the bar layer (on) or an ordinary one (off):
 * a document has at most one bar layer, so turning it on takes it from any other.
 */
export function withBarRole(layers: Layer[], layerId: string, on: boolean): Layer[] {
  return layers.map((l) => {
    if (l.id === layerId && on) return { ...l, role: 'bars' as const }
    // Off: only this layer loses the role. On: every other layer does.
    if (l.role !== 'bars' || (!on && l.id !== layerId)) return l
    const rest = { ...l }
    delete rest.role
    return rest
  })
}

/**
 * The selected spans when they all sit on one unlocked form layer, sorted by
 * time; null otherwise.
 */
export function pickedOnOneLayer(doc: StrataDocument | null, spanIds: string[]): { layer: Layer; spans: Span[] } | null {
  if (!doc || !spanIds.length) return null
  const layer = doc.layers.find((l) => l.type === 'segmentation' && segmentSpans(l).some((s) => spanIds.includes(s.id)))
  if (!layer || layer.locked) return null
  const spans = segmentSpans(layer).filter((s) => spanIds.includes(s.id))
  if (spans.length !== spanIds.length) return null
  return { layer, spans: [...spans].sort((a, b) => a.startTime - b.startTime) }
}

/**
 * Write `counts` as the hypermeter of `spans`, one to one; a null count clears
 * it. Annotations are never touched. Null when nothing changes.
 */
export function writeHypermeter(doc: StrataDocument, spans: Span[], counts: Array<Hypermeter | null | undefined>): StrataDocument | null {
  const same = (a: Hypermeter | null | undefined, b: Hypermeter | null | undefined) =>
    (a?.count ?? null) === (b?.count ?? null) && (a?.becomes ?? null) === (b?.becomes ?? null)
  const changed = new Map<string, Hypermeter | null>()
  spans.forEach((s, k) => {
    if (!same(s.hypermeter, counts[k])) changed.set(s.id, counts[k] ?? null)
  })
  if (!changed.size) return null
  return patchSpans(doc, new Set(changed.keys()), (s) => withHypermeter(s, changed.get(s.id) ?? null))
}

/** `span` with hypermeter `h`, or without the field when `h` is null. */
export function withHypermeter(span: Span, h: Hypermeter | null): Span {
  if (h) return { ...span, hypermeter: h }
  const rest = { ...span }
  delete rest.hypermeter
  return rest
}

/**
 * The boundary a layer above `layerId` has on one of its bars, nearest layer
 * first (lib/hypermeter.ts boundaryOnBar), or null when none has one there.
 */
export function groupBoundaryOnBar(
  doc: StrataDocument,
  layerId: string,
  spanId: string,
): { layer: Layer; boundary: { before: Span; after: Span } } | null {
  const layer = doc.layers.find((l) => l.id === layerId)
  const bar = layer && segmentSpans(layer).find((s) => s.id === spanId)
  if (!layer || !bar) return null
  const above = doc.layers
    .filter((l) => l.type === 'segmentation' && l.displayOrder > layer.displayOrder)
    .sort((a, b) => a.displayOrder - b.displayOrder)
  for (const l of above) {
    const boundary = boundaryOnBar([bar.startTime, bar.endTime], [...segmentSpans(l)].sort((a, b) => a.startTime - b.startTime))
    if (boundary) return { layer: l, boundary }
  }
  return null
}

/** Span and marker ids that currently carry a slug — the set that becomes frozen on save. */
export function slugBearingIds(doc: StrataDocument | null): Set<string> {
  return new Set(doc ? [...allSpans(doc), ...doc.pointMarkers].filter((s) => s.slug).map((s) => s.id) : [])
}

/**
 * A marker's slug after a label write: follows the label unless frozen (saved
 * and so maybe linked to), unique across spans and markers.
 */
export function markerSlug(doc: StrataDocument, marker: PointMarker, frozen: Set<string>): string | null | undefined {
  if (frozen.has(marker.id) && marker.slug) return marker.slug
  const base = marker.label ? slugify(marker.label) : null
  return base ? uniqueSlug(base, slugsInUse(doc, new Set([marker.id]))) : null
}

/**
 * Write labels to spans, each slug following its new label (unless frozen),
 * unique and assigned in time order, as setSpanLabels does for one label.
 */
export function relabelSpans(doc: StrataDocument, labels: Map<string, string | null>, frozen: Set<string>): StrataDocument {
  const taken = slugsInUse(doc, new Set([...labels.keys()].filter((id) => !frozen.has(id))))
  const slugFor = new Map<string, string | null>()
  const order = allSpans(doc).filter((s) => labels.has(s.id)).sort((a, b) => a.startTime - b.startTime)
  for (const s of order) {
    if (frozen.has(s.id)) continue
    const label = labels.get(s.id)
    const base = label ? slugify(label) : null
    const slug = base ? uniqueSlug(base, taken) : null
    if (slug) taken.add(slug)
    slugFor.set(s.id, slug)
  }
  return patchSpans(doc, new Set(labels.keys()), (s) =>
    slugFor.has(s.id) ? { ...s, label: labels.get(s.id), slug: slugFor.get(s.id)! } : { ...s, label: labels.get(s.id) },
  )
}

/**
 * A grid segment starting on the downbeat at `time`. It carries on the tempo
 * and meter of the segment running there, else of the last one before; the
 * document's tempo and meter are the first default.
 */
export function newSegmentAt(doc: StrataDocument, segs: GridSegment[], time: number): GridSegment {
  const running = segmentAt(segs, time, doc.duration)?.seg
  const before = [...segs].reverse().find((g) => g.start < time)
  const model = running ?? before
  const beatUnit = model?.beatUnit ?? doc.timeSignature?.denominator
  return {
    id: crypto.randomUUID(),
    start: time,
    bpm: model?.bpm ?? doc.bpm ?? 120,
    beatsPerBar: model?.beatsPerBar ?? doc.timeSignature?.numerator ?? 4,
    ...(beatUnit ? { beatUnit } : {}),
    // A split segment's own stopping point now belongs to the new one.
    ...(running?.end != null && running.end > time ? { end: running.end } : {}),
  }
}

/**
 * `next` with the boundary moves an edit made in `layerId` carried to linked
 * parent and child spans in other layers (lib/linkedBoundaries.ts).
 */
export function withLinks(prev: StrataDocument, next: StrataDocument, layerId: string): StrataDocument {
  const before = prev.layers.find((l) => l.id === layerId)
  const after = next.layers.find((l) => l.id === layerId)
  if (!before || !after) return next
  return followLinks(next, layerId, boundaryMoves(segmentSpans(before), segmentSpans(after)))
}

/**
 * The document with a span's end moved by `delta(barLength, span)` seconds and
 * every later boundary in its layer with it (lib/spanEdit.ts, rippleSpanEnd),
 * the bar being the one the span ends in. Null when the span isn't on the grid
 * or nothing would change.
 */
export function rippleByBars(
  doc: StrataDocument,
  layerId: string,
  spanId: string,
  delta: (barLen: number, span: Span) => number,
): StrataDocument | null {
  const layer = doc.layers.find((l) => l.id === layerId)
  const span = layer && segmentSpans(layer).find((x) => x.id === spanId)
  if (!layer || !span) return null
  const hit = segmentAt(sortedSegments(doc.beatGrid), Math.max(span.startTime, span.endTime - 1e-3), doc.duration)
  if (!hit) return null
  const next = rippleSpanEnd(segmentSpans(layer), spanId, delta(barLength(hit.seg), span), doc.duration)
  if (!next) return null
  const moved = withLinks(doc, { ...doc, layers: mapLayer(doc.layers, layerId, (l) => mapSegmentSpans(l, () => next)), updatedAt: now() }, layerId)
  // A span pushed past the layer's end is dropped.
  return afterRemoval(doc, moved)
}

/**
 * The tidy-up after an edit that may have removed spans: their commentary is
 * kept (re-anchored to a merged span or to their old times), and their
 * children are handed to the merged span or unlinked (lib/linkedBoundaries.ts).
 */
/**
 * The document with boundaries in one layer moved ([from, to] each, all at
 * once), and every edge sharing them in other layers with them; null when a
 * move would collapse a span or make two overlap, or moves nothing.
 */
export function withBoundaryMoves(doc: StrataDocument, layerId: string, moves: Move[]): StrataDocument | null {
  const layer = doc.layers.find((l) => l.id === layerId)
  if (!layer || layer.type !== 'segmentation' || !moves.length) return null
  const spans = applyMoves(segmentSpans(layer), moves)
  if (!spans) return null
  const next = { ...doc, layers: mapLayer(doc.layers, layerId, (l) => mapSegmentSpans(l, () => spans)), updatedAt: now() }
  return withLinks(doc, next, layerId)
}

export function afterRemoval(prev: StrataDocument, next: StrataDocument): StrataDocument {
  return repairParentLinks(reanchorOrphans(prev, next))
}

