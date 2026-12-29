/**
 * The Streams chart's view of the timeline: which columns the current zoom
 * gives, and the two ways of getting closer (docs/decisions.md, "Streams Is a
 * Chart You Fill In"): going inside a box and backing out of it, and holding
 * still while an edge is dragged. Every widget shares the timeline's zoom, so
 * Segments and the ruler move with it.
 */
import { useMemo } from 'react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { BASE_PPS, HAND_SCROLL_HOLD_MS, clampScrollOffset, clampZoom, computePps, scrollableWidth } from '@/lib/timeline'
import { columnsAt, type Columns } from '@/lib/streamChart'
import type { StrataDocument } from '@/types/strata'

interface View {
  zoom: number
  scrollOffset: number
  fitted: boolean
}

/** How long a zoom takes, so the eye can follow where the box went. */
const GLIDE_MS = 220
/** Room beside a box that fills the window, as a share of its length. */
const MARGIN = 0.12
/** The scale an edge is placed at: one pixel is 10 ms. */
const FINE_ZOOM = 100 / BASE_PPS

/** The chart's columns at the current zoom. */
export function currentColumns(): Columns | null {
  const doc = useDocumentStore.getState().document
  const { streamColumns, zoom, fitted } = useUIStore.getState()
  return doc ? columnsAt(doc, streamColumns, computePps(zoom), fitted) : null
}

export function useColumns(doc: StrataDocument | null): Columns | null {
  const choice = useUIStore((s) => s.streamColumns)
  const zoom = useUIStore((s) => s.zoom)
  const fitted = useUIStore((s) => s.fitted)
  return useMemo(() => (doc ? columnsAt(doc, choice, computePps(zoom), fitted) : null), [doc, choice, zoom, fitted])
}

const viewNow = (): View => {
  const { zoom, scrollOffset, fitted } = useUIStore.getState()
  return { zoom, scrollOffset, fitted }
}

let frame = 0

/** The view moved smoothly to another, or at once when the reader asked for less motion. */
function glideTo(to: View): void {
  cancelAnimationFrame(frame)
  const ui = useUIStore.getState()
  const width = ui.viewportWidth
  const duration = useDocumentStore.getState().document?.duration ?? 0
  if (width <= 0 || duration <= 0) return
  const span = (v: View): [number, number] => {
    const pps = computePps(v.zoom)
    return [v.scrollOffset / pps, (v.scrollOffset + width) / pps]
  }
  const [a0, b0] = span(viewNow())
  const [a1, b1] = span(to)
  const land = () => {
    ui.setZoom(to.zoom)
    ui.setScrollOffset(to.scrollOffset)
    ui.setFitted(to.fitted)
  }
  // The view belongs to the analyst while it moves, not to the playhead.
  ui.holdFollow(HAND_SCROLL_HOLD_MS)
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return land()
  ui.setFitted(false)
  const start = performance.now()
  const step = (now: number) => {
    const k = Math.min(1, Math.max(0, (now - start) / GLIDE_MS))
    if (k >= 1) return land()
    const ease = 1 - (1 - k) ** 3
    const a = a0 + (a1 - a0) * ease
    const b = b0 + (b1 - b0) * ease
    const zoom = width / ((b - a) * BASE_PPS)
    ui.setZoom(zoom)
    ui.setScrollOffset(a * computePps(zoom))
    frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
}

const viewAt = (zoom: number, scrollOffset: number): View => {
  const { viewportWidth } = useUIStore.getState()
  const duration = useDocumentStore.getState().document?.duration ?? 0
  const z = clampZoom(zoom, duration, viewportWidth)
  return { zoom: z, scrollOffset: clampScrollOffset(scrollOffset * (computePps(z) / computePps(zoom)), scrollableWidth(duration, z), viewportWidth), fitted: false }
}

// ── Inside a box, and back out ──

/** The view before going inside a box, which Esc goes back to. */
let outside: View | null = null

/** A stretch of time filling the window, so the columns turn into the next finer ones. */
export function goInside(from: number, to: number): void {
  const { viewportWidth } = useUIStore.getState()
  const margin = (to - from) * MARGIN
  const zoom = viewportWidth / ((to - from + 2 * margin) * BASE_PPS)
  if (!outside || viewNow().zoom <= outside.zoom) outside = viewNow()
  glideTo(viewAt(zoom, (from - margin) * computePps(zoom)))
}

/** Back to the view from before going inside. False when the analyst has already zoomed out, or never went in. */
export function goBackOut(): boolean {
  const to = outside
  outside = null
  if (!to || viewNow().zoom <= to.zoom * 1.05) return false
  glideTo(to)
  return true
}

// ── Close to an edge ──

/** Whether the scale is too coarse to place an edge to 10 ms, so holding still would help. */
export const isCoarse = (zoom: number): boolean => zoom < FINE_ZOOM / 1.5

/** Close in on a time, keeping it at `x` pixels across the window. Returns how to go back. */
export function closeInOn(t: number, x: number): () => void {
  const before = viewNow()
  glideTo(viewAt(FINE_ZOOM, t * computePps(FINE_ZOOM) - x))
  return () => glideTo(before)
}

/** Scroll just far enough to show a stretch, when part of it is out of view and it would fit. */
export function reveal(from: number, to: number): void {
  const { zoom, scrollOffset, viewportWidth } = useUIStore.getState()
  const pps = computePps(zoom)
  const [a, b] = [from * pps, to * pps]
  if (b - a > viewportWidth) return
  const room = Math.min(viewportWidth * 0.1, (viewportWidth - (b - a)) / 2)
  const next = a < scrollOffset ? a - room : b > scrollOffset + viewportWidth ? b + room - viewportWidth : null
  if (next !== null) useUIStore.getState().setScrollOffset(clampScrollOffset(next, scrollableWidth(useDocumentStore.getState().document?.duration ?? 0, zoom), viewportWidth))
}
