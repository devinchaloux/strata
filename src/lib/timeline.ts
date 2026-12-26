// Pure timeline utilities — no React imports.

/**
 * Pixels per second at 100% zoom (zoom = 1.0). This is the *standard scale* —
 * deliberately decoupled from viewport width and track duration so that "100%"
 * means the same physical scale on every screen and every track. "Fit to window"
 * is now a separate, computed zoom (see computeFitZoom), not the meaning of 100%.
 *
 * Chosen so a typical 3–5 minute track reads at a comfortable working width with
 * legible boundary labels. Tune freely — it's the one lever for "how big is 100%".
 */
export const BASE_PPS = 10

// Absolute zoom bounds. zoom = 1.0 → 100% → BASE_PPS px/s.
//   ABS_MIN_ZOOM (5%):   floor for fitting very long tracks into the viewport.
//   ABS_MAX_ZOOM (5000%): ceiling for frame-level boundary editing.
export const ABS_MIN_ZOOM = 0.05
export const ABS_MAX_ZOOM = 50

// Pixels between ticks before the interval steps up to the next nice value.
const MIN_PX_BETWEEN_TICKS = 64

// Nice tick intervals in seconds (ascending).
const TICK_INTERVALS = [
  0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600,
]

/**
 * Pixels per second at the given zoom. Independent of viewport and duration:
 *   pps = BASE_PPS * zoom
 *
 * Matches the ViewState pixel formula in uiStore:
 *   px = timestamp * pps - scrollOffset
 */
export function computePps(zoom: number): number {
  return BASE_PPS * Math.max(zoom, 0)
}

/** Full pixel width of the track content at the given zoom: x of the track's end. */
export function totalContentWidth(duration: number, zoom: number): number {
  return Math.max(0, duration * computePps(zoom))
}

/**
 * Room kept after the end of the track, in pixels: just enough for the closing
 * line of a span that ends the track (half the widest stroke) not to be clipped.
 * The timeline stops at the track's end; there is no shaded stretch past it.
 * docs/decisions.md, "The Timeline Stops at the Track's End".
 */
export const END_MARGIN_PX = 2

/** How far the timeline scrolls: the track plus the stroke room after its end. */
export function scrollableWidth(duration: number, zoom: number): number {
  return duration > 0 ? totalContentWidth(duration, zoom) + END_MARGIN_PX : 0
}

/**
 * The zoom at which the whole track, and the stroke room after it, exactly fills the
 * viewport. Returns 1 when inputs aren't known yet so callers have a safe fallback.
 */
export function computeFitZoom(duration: number, viewportWidth: number): number {
  if (duration <= 0 || viewportWidth <= END_MARGIN_PX) return 1
  return (viewportWidth - END_MARGIN_PX) / (duration * BASE_PPS)
}

/**
 * Smallest sensible zoom for the current track + viewport:
 *   - never zoom out past "the whole track fits" (no point — only dead space),
 *   - but never below 100% for short tracks (fit there is > 100%; zooming out
 *     further just shrinks a track that already fits, adding dead space).
 * Clamped to the absolute floor for pathologically long tracks.
 */
export function minZoom(duration: number, viewportWidth: number): number {
  const fit = computeFitZoom(duration, viewportWidth)
  return Math.max(ABS_MIN_ZOOM, Math.min(fit, 1))
}

/** Clamp a desired zoom into [minZoom, ABS_MAX_ZOOM] for this track + viewport. */
export function clampZoom(zoom: number, duration: number, viewportWidth: number): number {
  return Math.max(minZoom(duration, viewportWidth), Math.min(ABS_MAX_ZOOM, zoom))
}

// ---------------------------------------------------------------------------
// Scrollbar geometry — pure, so the draggable thumb math is unit-testable.
// The scrollbar track spans the content column (width = viewportWidth).
// ---------------------------------------------------------------------------

/** Minimum thumb width so it stays grabbable when very zoomed in. */
export const MIN_THUMB_PX = 28

export interface ScrollbarMetrics {
  /** False when the content fits — the caller renders nothing. */
  visible: boolean
  thumbWidth: number
  thumbX: number
  /** Max thumb left position (track width − thumb width). */
  maxThumbX: number
  /** Max scrollOffset (totalWidth − viewportWidth). */
  maxScroll: number
}

export function scrollbarMetrics(
  totalWidth: number,
  viewportWidth: number,
  scrollOffset: number,
): ScrollbarMetrics {
  // `!(x > 0)` rather than `x <= 0` so NaN inputs (possible on a transient render
  // before the viewport is measured) resolve to "hidden" instead of a NaN thumb.
  // The half-pixel allowance absorbs floating-point error at Fit, where the
  // content is meant to match the viewport exactly.
  if (!(viewportWidth > 0) || !(totalWidth > viewportWidth + 0.5)) {
    return { visible: false, thumbWidth: 0, thumbX: 0, maxThumbX: 0, maxScroll: 0 }
  }
  const thumbWidth = Math.max(MIN_THUMB_PX, (viewportWidth / totalWidth) * viewportWidth)
  const maxThumbX = viewportWidth - thumbWidth
  const maxScroll = totalWidth - viewportWidth
  const thumbX = maxScroll > 0 ? (scrollOffset / maxScroll) * maxThumbX : 0
  return { visible: true, thumbWidth, thumbX, maxThumbX, maxScroll }
}

/**
 * Snap `time` to the nearest of `candidates` if one is within `thresholdPx`
 * screen pixels (converted to seconds via `pps`); otherwise return `time`
 * unchanged. Used for point-marker placement/drag — snapping to existing
 * span boundaries and other markers already on the timeline.
 */
export function snapTime(
  time: number,
  candidates: number[],
  pps: number,
  thresholdPx = 6,
): number {
  if (pps <= 0 || candidates.length === 0) return time
  const thresholdSec = thresholdPx / pps
  let nearest: number | null = null
  let nearestDist = Infinity
  for (const c of candidates) {
    const d = Math.abs(c - time)
    if (d < nearestDist) {
      nearestDist = d
      nearest = c
    }
  }
  return nearest !== null && nearestDist <= thresholdSec ? nearest : time
}

/** Inverse of thumbX: map a thumb left position back to a clamped scrollOffset. */
export function scrollOffsetFromThumbX(
  thumbX: number,
  maxThumbX: number,
  maxScroll: number,
): number {
  if (maxThumbX <= 0) return 0
  return Math.max(0, Math.min(maxScroll, (thumbX / maxThumbX) * maxScroll))
}

/** Clamp scroll offset to the valid range [0, totalWidth - viewportWidth]. */
export function clampScrollOffset(
  offset: number,
  totalWidth: number,
  viewportWidth: number,
): number {
  return Math.max(0, Math.min(offset, Math.max(0, totalWidth - viewportWidth)))
}

/**
 * Choose the largest "nice" interval that keeps ticks at least
 * MIN_PX_BETWEEN_TICKS apart.
 */
export function getTickInterval(pps: number): number {
  if (pps <= 0) return 60
  const minInterval = MIN_PX_BETWEEN_TICKS / pps
  return TICK_INTERVALS.find((i) => i >= minInterval) ?? 600
}

/**
 * Format a timestamp as a tick label at the given interval's precision.
 * Uses integer arithmetic to avoid floating-point label artifacts.
 */
export function formatTickLabel(seconds: number, interval: number): string {
  // Snap to interval precision before formatting
  const snapped = Math.round(seconds / interval) * interval
  const totalMs = Math.round(snapped * 1000)
  const ms = totalMs % 1000
  const totalSec = Math.floor(totalMs / 1000)
  const sec = totalSec % 60
  const min = Math.floor(totalSec / 60)

  const secStr = String(sec).padStart(2, '0')

  if (interval >= 1) {
    return `${min}:${secStr}`
  }
  if (interval >= 0.1) {
    const tenths = Math.round(ms / 100)
    return `${min}:${secStr}.${tenths}`
  }
  if (interval >= 0.01) {
    const hundredths = Math.round(ms / 10)
    return `${min}:${secStr}.${String(hundredths).padStart(2, '0')}`
  }
  return `${min}:${secStr}.${String(ms).padStart(3, '0')}`
}

export interface Tick {
  index: number   // integer index from track start (tick.time = index * interval)
  time: number    // seconds
  x: number       // pixel x in unscrolled absolute space (= time * pps)
  label: string
}

/**
 * Generate tick marks visible in the current viewport.
 * Only returns ticks within [scrollOffset, scrollOffset + viewportWidth].
 */
export function generateTicks(
  duration: number,
  pps: number,
  scrollOffset: number,
  viewportWidth: number,
): Tick[] {
  if (duration <= 0 || pps <= 0 || viewportWidth <= 0) return []

  const interval = getTickInterval(pps)
  const visibleStart = scrollOffset / pps
  const visibleEnd = Math.min(duration, (scrollOffset + viewportWidth) / pps)

  const firstIndex = Math.max(0, Math.floor(visibleStart / interval))
  // One tick beyond visible end to avoid a gap at the right edge while scrolling
  const lastIndex = Math.ceil(visibleEnd / interval) + 1

  const ticks: Tick[] = []
  for (let i = firstIndex; i <= lastIndex; i++) {
    const t = i * interval
    if (t > duration) break
    ticks.push({
      index: i,
      time: t,
      x: t * pps,
      label: formatTickLabel(t, interval),
    })
  }
  return ticks
}

/** Pixels per wheel "line": the usual browser line height. */
const LINE_PX = 16

/**
 * A wheel event's deltas in pixels. Browsers may report lines (Firefox with a
 * mouse wheel, deltaMode 1) or pages (deltaMode 2); treated as pixels, a
 * Firefox wheel notch panned the timeline about 3 px.
 */
export function wheelPixels(
  e: { deltaX: number; deltaY: number; deltaMode: number },
  pageWidth: number,
): { dx: number; dy: number } {
  const unit = e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? pageWidth : 1
  return { dx: e.deltaX * unit, dy: e.deltaY * unit }
}

// ── Following the playhead ──────────────────────────────────────────────────

/**
 * How long a hand scroll (the scrollbar, the wheel, a finger) keeps the view
 * from following, so the view doesn't fight the hand mid-gesture.
 */
export const HAND_SCROLL_HOLD_MS = 1500

/**
 * Where the view should scroll to follow the playhead while playing, or null to
 * leave it where it is. The view follows the playhead only when it walks off
 * the right of the view on its own. A playhead the reader scrolled out of view
 * is left alone: they're looking at another passage, and the view picks the
 * playhead up again once it walks back into view, or at the next seek
 * (revealOffset). decisions.md, "Following the Playhead".
 */
export function followOffset(p: {
  time: number
  prevTime: number
  pps: number
  viewportWidth: number
  totalWidth: number
  scrollOffset: number
}): number | null {
  const { time, prevTime, pps, viewportWidth, totalWidth, scrollOffset } = p
  if (pps <= 0 || viewportWidth <= 0) return null
  const cursor = time * pps - scrollOffset
  const prevCursor = prevTime * pps - scrollOffset
  if (cursor > viewportWidth * 0.8 && prevCursor >= 0 && prevCursor <= viewportWidth) {
    return clampScrollOffset(time * pps - viewportWidth * 0.8, totalWidth, viewportWidth)
  }
  return null
}

/** Whether `time` is on screen in the view (true before the view is measured). */
export function timeInView(p: { time: number; pps: number; viewportWidth: number; scrollOffset: number }): boolean {
  const { time, pps, viewportWidth, scrollOffset } = p
  if (pps <= 0 || viewportWidth <= 0) return true
  const cursor = time * pps - scrollOffset
  return cursor >= 0 && cursor <= viewportWidth
}

/** Where the view scrolls to show `time` at 20% of its width. */
export function offsetShowing(p: { time: number; pps: number; viewportWidth: number; totalWidth: number }): number {
  const { time, pps, viewportWidth, totalWidth } = p
  return clampScrollOffset(time * pps - viewportWidth * 0.2, totalWidth, viewportWidth)
}

/** Where the view should scroll to show a time a seek landed on (at 20%), or null if it's in view. */
export function revealOffset(p: { time: number; pps: number; viewportWidth: number; totalWidth: number; scrollOffset: number }): number | null {
  return timeInView(p) ? null : offsetShowing(p)
}

// ── The ruler's fine ticks, and the measure of the selection ──

/** How each labelled interval divides, finest first; the first that leaves room is drawn. */
const SUBDIVISIONS: Record<number, number[]> = {
  0.025: [5], 0.25: [5], 2: [4, 2], 15: [3], 30: [6, 3, 2], 60: [6, 4, 2], 120: [4, 2], 300: [5], 600: [10, 5, 2],
}
/** Fine ticks closer than this read as a texture, not as a scale. */
const MIN_PX_BETWEEN_FINE_TICKS = 7

/** x of every fine tick in view, in content pixels, leaving out the labelled ones. */
export function fineTicks(duration: number, pps: number, scrollOffset: number, viewportWidth: number): number[] {
  if (duration <= 0 || pps <= 0 || viewportWidth <= 0) return []
  const interval = getTickInterval(pps)
  const parts = (SUBDIVISIONS[interval] ?? [5, 2]).find((n) => (interval * pps) / n >= MIN_PX_BETWEEN_FINE_TICKS)
  if (!parts) return []
  const step = interval / parts
  const last = Math.min(duration, (scrollOffset + viewportWidth) / pps)
  const out: number[] = []
  for (let i = Math.ceil(scrollOffset / pps / step); i * step <= last; i++) if (i % parts !== 0) out.push(i * step * pps)
  return out
}

export interface Measure {
  /** The line's ends, in viewport pixels, cut to the view. */
  x1: number
  x2: number
  /** Whether each end is in view, so gets its end stop. */
  startShown: boolean
  endShown: boolean
  /** Where the words go: broken into the line, or beside it when the line is short. */
  words: 'inside' | 'right' | 'left'
}

/** Room a time such as "12:34" takes beside or inside the line. */
const TIME_WIDTH = 34

/**
 * The dimension line under the ruler for [start, end]: a line with end stops
 * and the length written into it, as on a technical drawing. Null when none of
 * it is in view.
 */
export function measureLine(start: number, end: number, pps: number, scrollOffset: number, viewportWidth: number): Measure | null {
  const a = start * pps - scrollOffset
  const b = end * pps - scrollOffset
  if (pps <= 0 || b <= a || b < 0 || a > viewportWidth) return null
  const x1 = Math.max(0, a)
  const x2 = Math.min(viewportWidth, b)
  const words = x2 - x1 >= TIME_WIDTH + 24 ? 'inside' : x2 + 3 * TIME_WIDTH <= viewportWidth ? 'right' : 'left'
  return { x1, x2, startShown: a >= 0, endShown: b <= viewportWidth, words }
}
