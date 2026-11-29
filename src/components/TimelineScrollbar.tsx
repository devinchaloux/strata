/**
 * TimelineScrollbar — a thin draggable horizontal scrollbar for the timeline.
 *
 * The timeline pans by writing `scrollOffset` (the SVG is translated by
 * −scrollOffset inside an overflow-hidden column); there is no native scroll to
 * borrow a scrollbar from. This is that scrollbar: it appears only when the
 * content is wider than the viewport (i.e. when zoomed in past fit) and stays in
 * sync with `scrollOffset`.
 *
 * Track width == the content column width == viewportWidth, so all geometry is
 * computed against viewportWidth (see scrollbarMetrics in lib/timeline).
 */

import { useRef } from 'react'
import { scrollbarMetrics, scrollOffsetFromThumbX, HAND_SCROLL_HOLD_MS } from '@/lib/timeline'
import { useUIStore } from '@/store/uiStore'

// While playing, the view follows the playhead; a hand on the scrollbar holds
// that off, so the thumb doesn't hop back mid-drag (lib/timeline, followOffset).
const holdFollow = () => useUIStore.getState().holdFollow(HAND_SCROLL_HOLD_MS)

/** The track's height (its gutter), exported so what overlays the ruler stops above it. */
export const SCROLLBAR_HEIGHT = 16 // px
const THUMB_HEIGHT = 8 // px, the visible bar; the whole track height grabs it

export function TimelineScrollbar({
  totalWidth,
  viewportWidth,
  scrollOffset,
  onScroll,
}: {
  totalWidth: number
  viewportWidth: number
  scrollOffset: number
  onScroll: (offset: number) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const { visible, thumbWidth, thumbX, maxThumbX, maxScroll } = scrollbarMetrics(
    totalWidth,
    viewportWidth,
    scrollOffset,
  )

  // Always reserve the gutter so the ruler doesn't jump when overflow toggles.
  if (!visible) {
    return <div style={{ height: SCROLLBAR_HEIGHT }} aria-hidden />
  }

  // Drag the thumb: track pointer deltas and convert to scrollOffset. Using a
  // delta (not absolute clientX) keeps the math origin-independent.
  function onThumbPointerDown(e: React.PointerEvent) {
    e.preventDefault()
    e.stopPropagation()
    const startX = e.clientX
    const startThumbX = thumbX
    holdFollow()
    const move = (ev: PointerEvent) => {
      holdFollow()
      const nextThumbX = Math.max(0, Math.min(maxThumbX, startThumbX + (ev.clientX - startX)))
      onScroll(scrollOffsetFromThumbX(nextThumbX, maxThumbX, maxScroll))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  // Click the track (not the thumb): page toward the click by one viewport.
  function onTrackPointerDown(e: React.PointerEvent) {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect) return
    const clickX = e.clientX - rect.left
    const page = viewportWidth * 0.9
    const next = clickX < thumbX ? scrollOffset - page : scrollOffset + page
    holdFollow()
    onScroll(Math.max(0, Math.min(maxScroll, next)))
  }

  return (
    <div
      ref={trackRef}
      onPointerDown={onTrackPointerDown}
      className="relative select-none"
      style={{
        height: SCROLLBAR_HEIGHT,
        cursor: 'pointer',
      }}
    >
      {/* The grab area is the full track height; the visible bar sits inside. */}
      <div
        onPointerDown={onThumbPointerDown}
        role="scrollbar"
        aria-orientation="horizontal"
        aria-controls="timeline"
        aria-valuemin={0}
        aria-valuemax={Math.round(maxScroll)}
        aria-valuenow={Math.round(scrollOffset)}
        tabIndex={0}
        className="group"
        style={{ position: 'absolute', top: 0, left: thumbX, width: thumbWidth, height: SCROLLBAR_HEIGHT, cursor: 'grab' }}
      >
        <div
          className="opacity-40 transition-opacity group-hover:opacity-70"
          style={{
            marginTop: (SCROLLBAR_HEIGHT - THUMB_HEIGHT) / 2,
            height: THUMB_HEIGHT,
            borderRadius: THUMB_HEIGHT / 2,
            backgroundColor: 'hsl(var(--muted-foreground))',
          }}
        />
      </div>
    </div>
  )
}
