/**
 * Geometry and shapes for the Streams figure (./figure.tsx), kept apart from
 * the components so the figure module exports components only. Thickness is
 * prominence and colour strength is depth (widgets/streams.md §4).
 */
import type { FillPattern, StrataDocument, StreamSpan, StreamsGroup, StreamsLayer } from '@/types/strata'
import { DEPTH_SHOWN, normalizeKeyframes, orderedStreams, streamColor, streamGroups } from '@/lib/streams'
import { findStreamTerm } from '@/lib/streamVocab'
import { widgetBlocks } from '@/lib/widgets'

export const STREAM_ROW_H = 26
export const STREAM_GROUP_H = 22
export const STREAM_ROW_GAP = 2
/** The chart's last row, which adds a stream. Tall enough for the quick picker to sit under the last stream. */
export const STREAM_ADD_H = 34
/** The band above a stream's strand where its sections are named, in a stream that names any. */
export const STREAM_CAPTION_H = 11

/**
 * Half the strand's height at a prominence: 5.6 px tall at the lowest step,
 * 20 px in the foreground. A section is sound, so even the lowest step is
 * plainly there; silence is a gap (docs/decisions.md, "Streams Is a Chart You
 * Fill In").
 */
export const halfHeight = (p: number): number => 2.8 + p * 7.2
/** Colour strength at a depth: a pale tint far back, nearly full up front. */
export const inkOpacity = (d: number): number => 0.2 + d * 0.75

export type StreamsRow =
  | { kind: 'group'; group: StreamsGroup; y: number; folded: boolean; count: number }
  /** `h` is the row's height: taller when its sections carry names (STREAM_CAPTION_H); `mid` is the strand's center line. */
  | { kind: 'stream'; layer: StreamsLayer; color: string; y: number; h: number; mid: number; indent: boolean }
  /** An empty group's drop zone, so there is somewhere to drop its first stream. */
  | { kind: 'empty'; groupId: string; y: number }

/** The block's rows, top to bottom: each group's heading and (unless folded) its streams, then the ungrouped streams. */
export function streamsLayout(doc: StrataDocument, folded: ReadonlySet<string> = new Set()): { rows: StreamsRow[]; height: number } {
  const streams = orderedStreams(doc).filter((l) => l.visibility)
  const groups = streamGroups(doc)
  const rows: StreamsRow[] = []
  let y = 0
  const streamRow = (layer: StreamsLayer, indent: boolean): StreamsRow => {
    const named = layer.data.spans.some((s) => sectionCaption(doc, s))
    const h = STREAM_ROW_H + (named ? STREAM_CAPTION_H : 0)
    return { kind: 'stream', layer, color: streamColor(doc, layer), y, h, mid: y + h - STREAM_ROW_H / 2, indent }
  }
  for (const g of groups) {
    const members = streams.filter((l) => l.data.group === g.id)
    rows.push({ kind: 'group', group: g, y, folded: folded.has(g.id), count: members.length })
    y += STREAM_GROUP_H
    if (folded.has(g.id)) continue
    if (!members.length) {
      rows.push({ kind: 'empty', groupId: g.id, y })
      y += STREAM_ROW_H + STREAM_ROW_GAP
    }
    for (const layer of members) {
      const row = streamRow(layer, true)
      rows.push(row)
      y += row.kind === 'stream' ? row.h + STREAM_ROW_GAP : 0
    }
  }
  for (const layer of streams.filter((l) => !l.data.group || !groups.some((g) => g.id === l.data.group))) {
    const row = streamRow(layer, false)
    rows.push(row)
    y += row.kind === 'stream' ? row.h + STREAM_ROW_GAP : 0
  }
  return { rows, height: y }
}

/**
 * The points a span's outline passes through, in seconds and prominence:
 * a held value runs flat to the next keyframe and steps there; a ramp runs
 * straight to it. The last value holds to the span's end.
 */
export function prominencePath(span: StreamSpan): Array<[number, number]> {
  const ks = normalizeKeyframes(span)
  const pts: Array<[number, number]> = []
  ks.forEach((k, i) => {
    const next = ks[i + 1]
    pts.push([k.time, k.prominence])
    if (!next) pts.push([span.endTime, k.prominence])
    else if (!k.ramp) pts.push([next.time, k.prominence])
  })
  return pts
}

/**
 * Gradient stops for a span's depth, as offsets 0–1 along it: holds step,
 * ramps blend. While depth is set aside (DEPTH_SHOWN), a span draws at full
 * strength from end to end; the gradient comes back when it is turned on.
 */
export function depthStops(span: StreamSpan, shown = DEPTH_SHOWN): Array<{ offset: number; opacity: number }> {
  if (!shown) return [{ offset: 0, opacity: inkOpacity(1) }, { offset: 1, opacity: inkOpacity(1) }]
  const ks = normalizeKeyframes(span)
  const len = Math.max(1e-6, span.endTime - span.startTime)
  const at = (t: number) => Math.max(0, Math.min(1, (t - span.startTime) / len))
  const stops: Array<{ offset: number; opacity: number }> = []
  ks.forEach((k, i) => {
    const next = ks[i + 1]
    stops.push({ offset: at(k.time), opacity: inkOpacity(k.depth) })
    if (!next) stops.push({ offset: 1, opacity: inkOpacity(k.depth) })
    else if (!k.ramp) stops.push({ offset: at(next.time), opacity: inkOpacity(k.depth) })
  })
  return stops
}

/**
 * What a section is called above its strand: its label, then how the stream
 * plays there and its role ("Pizzicato · Countermelody"). Empty when it has none.
 */
export function sectionCaption(doc: StrataDocument, s: StreamSpan): string {
  const playing = findStreamTerm('playing', s.type, doc.vocabulary.streamPlaying)?.label
  const role = findStreamTerm('role', s.role, doc.vocabulary.streamRoles)?.label
  return [s.label, playing, role].filter(Boolean).join(' · ')
}

/** The fill pattern a section shows: the one set for its way of playing, if any. */
export function sectionPattern(doc: StrataDocument, s: StreamSpan): FillPattern | undefined {
  if (!s.type) return undefined
  return widgetBlocks(doc).find((w) => w.type === 'streams')?.patterns?.[s.type]
}

/** The height a group's colour bar covers: its heading and its streams, while unfolded. */
export function groupHeight(rows: StreamsRow[], groupId: string): number {
  const own = rows.filter((r) => (r.kind === 'stream' && r.layer.data.group === groupId) || (r.kind === 'empty' && r.groupId === groupId))
  return STREAM_GROUP_H + own.reduce((n, r) => n + (r.kind === 'stream' ? r.h + STREAM_ROW_GAP : r.kind === 'empty' ? STREAM_ROW_H + STREAM_ROW_GAP : 0), 0)
}
