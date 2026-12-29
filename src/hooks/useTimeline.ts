import { useEffect, useRef, useCallback, useLayoutEffect } from 'react'
import { useUIStore } from '@/store/uiStore'
import { useDocumentStore } from '@/store/documentStore'
import {
  computePps,
  clampScrollOffset,
  scrollableWidth,
  computeFitZoom,
  clampZoom,
  minZoom,
  ABS_MAX_ZOOM,
  BASE_PPS,
  wheelPixels,
  followOffset,
  revealOffset,
  HAND_SCROLL_HOLD_MS,
} from '@/lib/timeline'

export function useTimeline() {
  const containerRef = useRef<HTMLDivElement>(null)

  // Store subscriptions
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const viewportWidth = useUIStore((s) => s.viewportWidth)
  const setZoom = useUIStore((s) => s.setZoom)
  const setScrollOffset = useUIStore((s) => s.setScrollOffset)
  const setViewportWidth = useUIStore((s) => s.setViewportWidth)

  const duration = useDocumentStore((s) => s.document?.duration ?? 0)
  const loadId = useDocumentStore((s) => s.loadId)

  const pps = computePps(zoom)
  // The scrollable width: the track plus the stroke room after its end.
  const totalWidth = scrollableWidth(duration, zoom)
  const minZoomValue = minZoom(duration, viewportWidth)

  // ---------------------------------------------------------------------------
  // Snapshot ref — gives non-React callbacks access to current reactive values
  // without making them stale-closure-prone deps.
  // ---------------------------------------------------------------------------
  const snap = useRef({ zoom, scrollOffset, pps, viewportWidth, duration, totalWidth })
  // Written once the render commits, not while it runs (react-hooks/refs).
  useLayoutEffect(() => { snap.current = { zoom, scrollOffset, pps, viewportWidth, duration, totalWidth } })

  // ---------------------------------------------------------------------------
  // ResizeObserver — keep viewportWidth in sync with the container element
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    // Measure synchronously on mount — the ResizeObserver's first callback is
    // async and can be missed when this component mounts after the document
    // loads (the ruler only renders once a document exists).
    setViewportWidth(el.getBoundingClientRect().width)
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      setViewportWidth(width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [setViewportWidth])

  // ---------------------------------------------------------------------------
  // Auto-fit on document load — open a track showing the whole thing, once.
  //
  // 100% is now a fixed scale (BASE_PPS), so the store's default zoom would open
  // a long track partway in. We instead fit-to-window the first time a document's
  // duration and the viewport are both known. Keyed on the store's loadId so EVERY
  // document load re-fits — including reloading the same document, or loading a
  // different one of identical duration (keying on duration alone missed both).
  // A window resize does NOT re-fit (loadId is unchanged → the analyst's zoom is kept).
  // ---------------------------------------------------------------------------
  // `fitted` (uiStore): while true, the timeline tracks the viewport width (fit-to-window).
  // It is set on load and when the user picks Fit, and cleared the moment they
  // zoom explicitly. This is what lets "Fit" stay fitted when the layer panel is
  // collapsed/expanded (which changes the ruler width) — Devin's side note.
  const fittedForLoadId = useRef<number | null>(null)
  useEffect(() => {
    if (duration <= 0 || viewportWidth <= 0) return
    if (fittedForLoadId.current === loadId) return
    fittedForLoadId.current = loadId
    useUIStore.getState().setFitted(true)
    setZoom(clampZoom(computeFitZoom(duration, viewportWidth), duration, viewportWidth))
    setScrollOffset(0)
  }, [loadId, duration, viewportWidth, setZoom, setScrollOffset])

  // Re-fit when the viewport width changes WHILE in fit mode (e.g. the layer
  // panel collapses, widening the ruler). When the analyst has zoomed away from
  // fit, width changes leave their zoom untouched.
  useEffect(() => {
    if (!useUIStore.getState().fitted) return
    if (duration <= 0 || viewportWidth <= 0) return
    setZoom(clampZoom(computeFitZoom(duration, viewportWidth), duration, viewportWidth))
    setScrollOffset(0)
  }, [viewportWidth, duration, setZoom, setScrollOffset])

  // ---------------------------------------------------------------------------
  // A requested view (embed focus, cues): fit [start, end], or the standard
  // 100% scale from start when end is null. Declared after the fit effects so
  // that, when both run in one commit (the first measurement), this one wins.
  // ---------------------------------------------------------------------------
  const viewRequest = useUIStore((s) => s.viewRequest)
  const appliedView = useRef(0)
  useEffect(() => {
    if (!viewRequest || appliedView.current === viewRequest.n) return
    if (duration <= 0 || viewportWidth <= 0) return
    appliedView.current = viewRequest.n
    useUIStore.getState().setFitted(false)
    const { start, end } = viewRequest
    const newZoom =
      end == null ? clampZoom(1, duration, viewportWidth) : clampZoom(viewportWidth / ((end - start) * BASE_PPS), duration, viewportWidth)
    const newPps = computePps(newZoom)
    setZoom(newZoom)
    setScrollOffset(clampScrollOffset(start * newPps, scrollableWidth(duration, newZoom), viewportWidth))
  }, [viewRequest, duration, viewportWidth, setZoom, setScrollOffset])

  // ---------------------------------------------------------------------------
  // DAW cursor following — only fires during active playback.
  //
  // Off-screen left: snap to 20% (handles backward seek while playing).
  // Approaching or past right edge: follow at 80% (standard DAW behavior).
  // No auto-scroll when paused — prevents YouTube hover-preview time updates
  // from snapping the ruler.
  // ---------------------------------------------------------------------------
  // Subscribed outside React rendering: the check runs every frame, but the
  // diagram only re-renders when it actually scrolls.
  useEffect(
    () =>
      useUIStore.subscribe((state, prev) => {
        if (state.currentTime === prev.currentTime || state.playbackState !== 'playing') return
        // The reader is scrolling by hand right now: don't fight them.
        if (Date.now() < state.followHoldUntil) return
        // Follows a playhead that walks off the view, not one the reader
        // scrolled away from (lib/timeline, followOffset).
        const next = followOffset({ time: state.currentTime, prevTime: prev.currentTime, ...snap.current })
        if (next != null) setScrollOffset(next)
      }),
    [setScrollOffset],
  )

  // A seek shows where it landed, playing or paused (PlayerDock asks).
  useEffect(
    () =>
      useUIStore.subscribe((state, prev) => {
        if (!state.revealRequest || state.revealRequest === prev.revealRequest) return
        const next = revealOffset({ time: state.revealRequest.time, ...snap.current })
        if (next != null) setScrollOffset(next)
      }),
    [setScrollOffset],
  )

  // ---------------------------------------------------------------------------
  // Wheel handler — non-passive so we can call preventDefault().
  // Plain wheel = pan; Ctrl/Meta + wheel = zoom centered on cursor.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    function onWheel(e: WheelEvent) {
      e.preventDefault()
      const { zoom, scrollOffset, pps, viewportWidth, duration, totalWidth } = snap.current

      if (e.ctrlKey || e.metaKey) {
        // Zoom: keep the time under the cursor fixed.
        useUIStore.getState().setFitted(false) // explicit zoom leaves fit mode
        const rect = el!.getBoundingClientRect()
        const cursorX = e.clientX - rect.left
        const timeUnderCursor = pps > 0 ? (scrollOffset + cursorX) / pps : 0

        const factor = wheelPixels(e, viewportWidth).dy < 0 ? 1.2 : 1 / 1.2
        const newZoom = clampZoom(zoom * factor, duration, viewportWidth)
        const newPps = computePps(newZoom)
        const newTotalWidth = scrollableWidth(duration, newZoom)
        const newOffset = clampScrollOffset(
          timeUnderCursor * newPps - cursorX,
          newTotalWidth,
          viewportWidth,
        )

        setZoom(newZoom)
        setScrollOffset(newOffset)
      } else {
        // Pan: prefer deltaX for trackpad horizontal swipe; fall back to deltaY.
        const { dx, dy } = wheelPixels(e, viewportWidth)
        const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy
        setScrollOffset(clampScrollOffset(scrollOffset + delta, totalWidth, viewportWidth))
        useUIStore.getState().holdFollow(HAND_SCROLL_HOLD_MS)
      }
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [setZoom, setScrollOffset]) // stable store actions — no stale closure risk

  // ---------------------------------------------------------------------------
  // Zoom to a target zoom level, keeping the given anchor time fixed under the
  // given viewport x. Defaults to the viewport midpoint (used by the buttons).
  // ---------------------------------------------------------------------------
  const zoomTo = useCallback(
    (targetZoom: number, anchorX?: number) => {
      useUIStore.getState().setFitted(false) // an explicit zoom level leaves fit mode
      const { scrollOffset, pps, viewportWidth, duration } = snap.current
      const ax = anchorX ?? viewportWidth / 2
      const anchorTime = pps > 0 ? (scrollOffset + ax) / pps : 0
      const newZoom = clampZoom(targetZoom, duration, viewportWidth)
      const newPps = computePps(newZoom)
      const newTotalWidth = scrollableWidth(duration, newZoom)
      const newOffset = clampScrollOffset(anchorTime * newPps - ax, newTotalWidth, viewportWidth)
      setZoom(newZoom)
      setScrollOffset(newOffset)
    },
    [setZoom, setScrollOffset],
  )

  const zoomIn = useCallback(() => zoomTo(snap.current.zoom * 1.5), [zoomTo])
  const zoomOut = useCallback(() => zoomTo(snap.current.zoom / 1.5), [zoomTo])

  // Fit-to-window: show the whole track. resetTo100: snap to the standard 100%
  // scale, keeping the viewport-centered time in view.
  const fitToWindow = useCallback(() => {
    useUIStore.getState().setFitted(true) // re-enter fit mode; width changes will track
    const { duration, viewportWidth } = snap.current
    setZoom(clampZoom(computeFitZoom(duration, viewportWidth), duration, viewportWidth))
    setScrollOffset(0)
  }, [setZoom, setScrollOffset])
  const resetTo100 = useCallback(() => zoomTo(1), [zoomTo])

  return {
    containerRef,
    zoomIn,
    zoomOut,
    fitToWindow,
    resetTo100,
    setScrollOffset,
    minZoomValue,
    maxZoomValue: ABS_MAX_ZOOM,
    pps,
    totalWidth,
    zoom,
    scrollOffset,
    viewportWidth,
    duration,
  }
}
