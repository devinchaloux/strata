/**
 * Geometry and shapes for the Streams figure (./figure.tsx), kept apart from
 * the components so the figure module exports components only. Thickness is
 * prominence and colour strength is depth (widgets/streams.md §4).
 */
import type { StrataDocument, StreamSpan, StreamsGroup, StreamsLayer } from '@/types/strata'
import { DEPTH_SHOWN, normalizeKeyframes, orderedStreams, streamColor, streamGroups } from '@/lib/streams'

export const STREAM_ROW_H = 26
export const STREAM_GROUP_H = 22
export const STREAM_ROW_GAP = 2

/** Half the bar's height at a prominence: a hairline when silent, 10 px in the foreground. */
export const halfHeight = (p: number): number => 0.6 + p * 9.4
/** Colour strength at a depth: a pale tint far back, nearly full up front. */
export const inkOpacity = (d: number): number => 0.2 + d * 0.75

export type StreamsRow =
  | { kind: 'group'; group: StreamsGroup; y: number; folded: boolean; count: number }
  | { kind: 'stream'; layer: StreamsLayer; color: string; y: number; indent: boolean }

/** The block's rows, top to bottom: each group's heading and (unless folded) its streams, then the ungrouped streams. */
export function streamsLayout(doc: StrataDocument, folded: ReadonlySet<string> = new Set()): { rows: StreamsRow[]; height: number } {
  const streams = orderedStreams(doc).filter((l) => l.visibility)
  const groups = streamGroups(doc)
  const rows: StreamsRow[] = []
  let y = 0
  for (const g of groups) {
    const members = streams.filter((l) => l.data.group === g.id)
    rows.push({ kind: 'group', group: g, y, folded: folded.has(g.id), count: members.length })
    y += STREAM_GROUP_H
    if (folded.has(g.id)) continue
    for (const layer of members) {
      rows.push({ kind: 'stream', layer, color: streamColor(doc, layer), y, indent: true })
      y += STREAM_ROW_H + STREAM_ROW_GAP
    }
  }
  for (const layer of streams.filter((l) => !l.data.group || !groups.some((g) => g.id === l.data.group))) {
    rows.push({ kind: 'stream', layer, color: streamColor(doc, layer), y, indent: false })
    y += STREAM_ROW_H + STREAM_ROW_GAP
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
