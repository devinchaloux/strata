import { Playhead } from './Playhead'
import { useUIStore } from '@/store/uiStore'
import { useDocumentStore } from '@/store/documentStore'
import { fineTicks, generateTicks, measureLine } from '@/lib/timeline'
import { segmentSpans } from '@/lib/layers'
import { estimateTextWidth } from '@/lib/segmentShape'
import { formatClock } from '@/lib/youtube'
import { gridLines, segmentEnd, sortedSegments, barLength } from '@/lib/beatGrid'
import type { GridSegment } from '@/types/strata'
import { TimelineScrollbar } from './TimelineScrollbar'

const RULER_HEIGHT = 24  // px — the baseline, its ticks and the times under them
const TICK_HEIGHT = 9    // px — a labelled tick, hanging from the baseline; the playhead ends with it, above the times
const FINE_TICK = 5      // px — the ticks between
const MEASURE_HEIGHT = 18 // px — the selection's dimension line, under the times (editor only)
const BAR_STRIP = 12     // px — bar-number strip above the time labels, when there's a beat grid

export interface TimelineAxisProps {
  containerRef: React.RefObject<HTMLDivElement>
  pps: number
  totalWidth: number
  scrollOffset: number
  viewportWidth: number
  duration: number
  setScrollOffset: (offset: number) => void
  /** The document's beat grid, if any: adds a strip of bar numbers. */
  grid?: GridSegment[]
}

// Presentational ruler. The timeline state lives in useTimeline, lifted to
// WorkArea so the zoom controls can render in the widget top bar (off the
// time labels) — the ruler just draws ticks, cursor, and the scrollbar.
//
// Point markers used to live in a lane above the ticks. They now render inside
// the Segments block (SegmentLayers) so they belong to the exported graphic rather
// than the editor chrome — see docs/decisions.md, 2026-07-24.
export function TimelineAxis({
  containerRef,
  pps,
  totalWidth,
  scrollOffset,
  viewportWidth,
  duration,
  setScrollOffset,
  grid,
}: TimelineAxisProps) {
  const ticks = generateTicks(duration, pps, scrollOffset, viewportWidth)
  const fine = fineTicks(duration, pps, scrollOffset, viewportWidth)
  // Reading and embeds select nothing, so they keep the ruler short.
  const measures = useUIStore((s) => !s.readingView && !s.embed)

  // Bar numbers ride in their own strip above the time labels. Segments show as
  // a light band, so a free stretch reads as a gap; numbers thin out (every
  // 2nd, 4th… bar) when bars are narrow.
  // Hidden from the Grid menu, the bar numbers go too; the grid itself stays.
  const gridShown = useUIStore((s) => s.gridShown)
  const segs = gridShown ? sortedSegments(grid) : []
  const strip = segs.length > 0 && pps > 0 ? BAR_STRIP : 0
  const height = RULER_HEIGHT + strip + (measures ? MEASURE_HEIGHT : 0)
  let barEvery = 1
  if (strip) {
    const minBarPx = Math.min(...segs.map(barLength)) * pps
    while (minBarPx * barEvery < 26) barEvery *= 2
  }
  const barLabels = strip
    ? gridLines(segs, duration, 0, duration).filter((l) => l.bar !== null && (l.bar - 1) % barEvery === 0)
    : []


  // Width of SVG content — at minimum fill the viewport
  const svgWidth = Math.max(totalWidth, viewportWidth)

  const hasDocument = duration > 0

  return (
    <div
      className="shrink-0 select-none"
    >
      {/* Clicking the ruler moves the playhead there: the quickest way to get
          around without reaching for the video's own controls. */}
      <div
        ref={containerRef}
        className="relative overflow-hidden"
        style={{ height, cursor: hasDocument ? 'pointer' : undefined }}
        title={hasDocument ? 'Click to move the playhead here' : undefined}
        onClick={(e) => {
          if (!hasDocument || pps <= 0) return
          const rect = e.currentTarget.getBoundingClientRect()
          const t = (scrollOffset + e.clientX - rect.left) / pps
          useUIStore.getState().requestSeek(Math.max(0, Math.min(duration, t)))
        }}
      >
        {hasDocument ? (
          <>
            {/* SVG ruler — shifted left by scrollOffset to pan the content */}
            <svg
              aria-hidden
              style={{
                position: 'absolute',
                top: 0,
                left: -scrollOffset,
                width: svgWidth,
                height,
                display: 'block',
              }}
            >
              {/* Ruler background */}
              <rect
                x={0}
                y={0}
                width={svgWidth}
                height={height}
                fill="hsl(var(--background))"
              />

              {/* Bar-number strip: segment bands, then bar numbers */}
              {strip > 0 &&
                segs.map((g, i) => (
                  <rect
                    key={g.id}
                    x={g.start * pps}
                    y={0}
                    width={(segmentEnd(segs, i, duration) - g.start) * pps}
                    height={strip}
                    fill="hsl(var(--muted))"
                  />
                ))}
              {barLabels.map((l) => (
                <text
                  key={l.time}
                  x={l.time * pps + 2}
                  y={10}
                  fill="hsl(var(--muted-foreground))"
                  fontSize={10}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {l.bar}
                </text>
              ))}

              {/* An engraved scale: ticks of two lengths hang from one line,
                  which ends where the track does. */}
              <g transform={`translate(0, ${strip})`} stroke="var(--head)">
                <line x1={0} y1={0.75} x2={duration * pps} y2={0.75} strokeWidth={1.5} />
                {fine.map((x) => (
                  <line key={x} x1={x} y1={0} x2={x} y2={FINE_TICK} strokeWidth={0.75} />
                ))}
              </g>
              {ticks.map((tick) => {
                // Centred under its tick; pushed in from either end of the ruler, so none is cut off.
                const half = estimateTextWidth(tick.label, 11) / 2 + 1
                const x = Math.max(half, Math.min(svgWidth - half, tick.x)) - tick.x
                return (
                <g key={tick.index} transform={`translate(${tick.x}, ${strip})`}>
                  {/* Half a pixel in, so the tick at 0:00 isn't cut by the edge. */}
                  <line x1={0.5} y1={0} x2={0.5} y2={TICK_HEIGHT} stroke="var(--head)" strokeWidth={1} />
                  <text
                    x={x}
                    y={RULER_HEIGHT - 4}
                    textAnchor="middle"
                    fill="var(--head)"
                    fontSize={11}
                    fontWeight={500}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {tick.label}
                  </text>
                </g>
                )
              })}
            </svg>

            {measures && (
              <SelectionMeasure top={strip + RULER_HEIGHT} pps={pps} scrollOffset={scrollOffset} viewportWidth={viewportWidth} />
            )}

            {/* Playback cursor — its own component, so only it redraws per frame */}
            <div className="pointer-events-none absolute inset-x-0" style={{ top: strip }}>
              <Playhead height={TICK_HEIGHT} />
            </div>
          </>
        ) : (
          /* No-document placeholder */
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'hsl(var(--muted))',
              opacity: 0.3,
            }}
          />
        )}
      </div>

      {/* Horizontal scrollbar — only rendered when the content overflows */}
      <TimelineScrollbar
        totalWidth={totalWidth}
        viewportWidth={viewportWidth}
        scrollOffset={scrollOffset}
        onScroll={setScrollOffset}
      />
    </div>
  )
}

/**
 * How long the selected spans last, drawn as a dimension line: end stops at
 * the first start and the last end, and the length written into the line.
 */
function SelectionMeasure({ top, pps, scrollOffset, viewportWidth }: { top: number; pps: number; scrollOffset: number; viewportWidth: number }) {
  const ids = useUIStore((s) => s.selectedSpanIds)
  const layers = useDocumentStore((s) => s.document?.layers)
  if (!ids.length || !layers) return null
  const spans = layers.flatMap(segmentSpans).filter((s) => ids.includes(s.id))
  if (!spans.length) return null
  const start = Math.min(...spans.map((s) => s.startTime))
  const end = Math.max(...spans.map((s) => s.endTime))
  const m = measureLine(start, end, pps, scrollOffset, viewportWidth)
  if (!m) return null

  // To the tenth first, so 59.999 s of floating point reads 1:00, not 0:59.
  const lasts = formatClock(Math.round((end - start) * 10) / 10)
  const mid = (m.x1 + m.x2) / 2
  const y = MEASURE_HEIGHT / 2
  const gap = 21
  return (
    <svg
      data-measure
      role="img"
      aria-label={`The selection lasts ${lasts}`}
      width={viewportWidth}
      height={MEASURE_HEIGHT}
      className="pointer-events-none absolute left-0"
      style={{ top, fontVariantNumeric: 'tabular-nums' }}
      fontSize={11}
      fill="var(--head)"
    >
      <g stroke="var(--head)" strokeWidth={1}>
        {m.words === 'inside' ? (
          <path d={`M${m.x1} ${y}H${mid - gap}M${mid + gap} ${y}H${m.x2}`} />
        ) : (
          <path d={`M${m.x1} ${y}H${m.x2}`} />
        )}
        {m.startShown && <path d={`M${m.x1 + 0.5} ${y - 6}v12`} />}
        {m.endShown && <path d={`M${m.x2 - 0.5} ${y - 6}v12`} />}
      </g>
      {m.words === 'inside' ? (
        <>
          <text x={mid} y={y + 4} textAnchor="middle" fontWeight={600}>{lasts}</text>
          {m.startShown && m.x1 > 36 && <text x={m.x1 - 5} y={y + 4} textAnchor="end">{formatClock(start)}</text>}
          {m.endShown && m.x2 < viewportWidth - 36 && <text x={m.x2 + 5} y={y + 4}>{formatClock(end)}</text>}
        </>
      ) : (
        <text x={m.words === 'right' ? m.x2 + 6 : m.x1 - 6} y={y + 4} textAnchor={m.words === 'right' ? 'start' : 'end'} fontWeight={600}>
          {lasts}
        </text>
      )}
    </svg>
  )
}
