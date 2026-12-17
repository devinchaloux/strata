/**
 * Listening delay (docs/decisions.md, "Listening Delay Is the Listener's"):
 * Bluetooth headphones play sound some 150–300 ms after the player reaches
 * it, so a playhead that follows the player runs ahead of what is heard, and
 * a mark tapped by ear lands late. The delay belongs to this browser and its
 * headphones, never to a document: the analyst's marks stay recording-time
 * truth, and the delay is taken off the player's reading as it plays.
 *
 * Pure: the playhead clock both engines read through, the bounds of the
 * setting, and the one-off repair for an analysis marked by ear with an
 * uncorrected delay (shiftTimes).
 */
import type { StrataDocument, Layer } from '@/types/strata'
import { MIN_SPAN_WIDTH } from '@/lib/spanEdit'

/** The largest delay the setting takes, in milliseconds. Bluetooth codecs run to about 300. */
export const MAX_LISTENING_DELAY_MS = 500

/** A delay in milliseconds, as a whole number in [0, MAX_LISTENING_DELAY_MS]; 0 for anything unreadable. */
export function clampDelayMs(ms: number): number {
  if (!Number.isFinite(ms)) return 0
  return Math.min(MAX_LISTENING_DELAY_MS, Math.max(0, Math.round(ms)))
}

export type ClockState = 'playing' | 'buffering' | 'stopped'

/**
 * The playhead's clock: turns the player's readings (recording time) into the
 * time being heard.
 *
 * - Playing, the delay comes off the reading, scaled by the playback rate
 *   (the delay is wall-clock time; at 0.5× it covers half as much music).
 * - Playing, the playhead never steps back by less than a jump. YouTube's
 *   reading runs on for a moment when Play is pressed and then snaps back
 *   once the sound starts; and when playback starts, the heard time is
 *   behind the paused position until the delay has passed. Both now hold the
 *   playhead still instead of moving it back.
 * - Buffering, it holds: nothing is being heard.
 * - Stopped (paused, ended, cued), it is the reading: the sound has stopped.
 *
 * A seek sets the clock outright, so the hold starts from where it landed.
 */
export class PlayheadClock {
  private last: number | null = null

  /** Where a seek landed, in recording time. */
  seek(time: number) {
    this.last = Math.max(0, time)
  }

  /** The time being heard, given the player's reading; and remember it. */
  read(reading: number, state: ClockState, delayMs: number, rate: number): number {
    const t = this.peek(reading, state, delayMs, rate)
    this.last = t
    return t
  }

  /** As read, without remembering it. */
  peek(reading: number, state: ClockState, delayMs: number, rate: number): number {
    const last = this.last
    if (state === 'stopped' || last == null) return Math.max(0, reading)
    if (state === 'buffering') return last
    const lag = (clampDelayMs(delayMs) / 1000) * rate
    const heard = Math.max(0, reading - lag)
    // A step back further than this is a real jump (the player moved on its
    // own, or looped), not a start-up wobble.
    const jump = lag + 0.5
    return heard < last && last - heard < jump ? last : heard
  }
}

// ---------------------------------------------------------------------------
// Repair: move the times in a document
// ---------------------------------------------------------------------------

export type ShiftResult = { ok: true; document: StrataDocument } | { ok: false; reason: string }

/**
 * What a shift moves. Empty = everything. `layerId` narrows it to one layer
 * (point markers and the beat grid then stay put, as they belong to no
 * layer); `from` to the times at or after a moment, for marks that went late
 * part-way through, when the headphones were swapped.
 */
export interface ShiftScope {
  layerId?: string
  from?: number
}

const ms = (t: number) => Math.round(t * 1000) / 1000

// A boundary typed or snapped to the moment itself counts as at it.
const FROM_EPS = 1e-6

/**
 * The document's times moved by `seconds` (negative = earlier): span
 * boundaries, stream sections and their keyframes, point markers, the beat
 * grid and commentary ranges, or the part of them `scope` names. For an
 * analysis marked by ear while the headphones' delay went uncorrected, where
 * every mark landed that much late.
 *
 * The start and end of the recording stay put: a boundary on 0:00 or on the
 * track's end marks the recording's edge, not something heard. Anything else
 * is kept inside the track. A span that would shrink below the shortest a
 * span can be, or a keyframe that would pass another, refuses the whole
 * shift rather than losing it. Commentary anchored to a span follows it.
 */
export function shiftTimes(doc: StrataDocument, seconds: number, scope: ShiftScope = {}): ShiftResult {
  if (!Number.isFinite(seconds) || seconds === 0) return { ok: false, reason: 'Nothing to move.' }
  if (scope.layerId != null && !doc.layers.some((l) => l.id === scope.layerId)) return { ok: false, reason: 'That layer is gone.' }
  const end = doc.duration
  const from = scope.from ?? null
  const move = (t: number) => {
    if (t <= 0 || (end > 0 && t >= end)) return t
    if (from != null && t < from - FROM_EPS) return t
    const moved = ms(t + seconds)
    return end > 0 ? Math.min(end, Math.max(0, moved)) : Math.max(0, moved)
  }
  const inScope = (layer: Layer) => scope.layerId == null || layer.id === scope.layerId

  let refused: string | null = null
  const layers: Layer[] = doc.layers.map((layer) => {
    if (!inScope(layer)) return layer
    if (layer.type === 'segmentation') {
      const spans = layer.data.spans.map((s) => {
        const startTime = move(s.startTime)
        const endTime = move(s.endTime)
        if (endTime - startTime < MIN_SPAN_WIDTH) refused ??= `“${s.label || layer.label}” is too short to move that far.`
        return { ...s, startTime, endTime }
      })
      return { ...layer, data: { ...layer.data, spans } }
    }
    if (layer.type === 'streams') {
      const spans = layer.data.spans.map((s) => {
        const startTime = move(s.startTime)
        const endTime = move(s.endTime)
        if (endTime - startTime < MIN_SPAN_WIDTH) refused ??= `A section of “${s.label || layer.label}” is too short to move that far.`
        const keyframes = s.keyframes.map((k) => ({ ...k, time: move(k.time) }))
        // Only a shift from a moment can bring a moved keyframe back past one
        // that stayed, or move a section's end back past a keyframe that stayed.
        if (keyframes.some((k, i) => k.time < startTime || k.time > endTime || (i > 0 && k.time < keyframes[i - 1].time)))
          refused ??= `A change in “${s.label || layer.label}” would pass another; move from an earlier moment.`
        return { ...s, startTime, endTime, keyframes }
      })
      return { ...layer, data: { ...layer.data, spans } }
    }
    if (layer.type === 'written-analysis') {
      const blocks = layer.data.blocks.map((b) =>
        'spanId' in b.anchor ? b : { ...b, anchor: { start: move(b.anchor.start), end: move(b.anchor.end) } },
      )
      return { ...layer, data: { ...layer.data, blocks } }
    }
    return layer
  })
  if (refused) return { ok: false, reason: refused }

  // Markers and the grid belong to no layer: they move only with everything.
  if (scope.layerId != null) return { ok: true, document: { ...doc, layers } }
  return {
    ok: true,
    document: {
      ...doc,
      layers,
      pointMarkers: doc.pointMarkers.map((m) => ({ ...m, timestamp: move(m.timestamp) })),
      ...(doc.beatGrid && {
        beatGrid: doc.beatGrid.map((g) => ({ ...g, start: move(g.start), ...(g.end != null && { end: move(g.end) }) })),
      }),
    },
  }
}

/** Every time in the document moved by `seconds`: shiftTimes with nothing left out. */
export function shiftAllTimes(doc: StrataDocument, seconds: number): ShiftResult {
  return shiftTimes(doc, seconds)
}
