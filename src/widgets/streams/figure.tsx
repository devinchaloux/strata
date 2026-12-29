/**
 * The Streams figure: each stream's sections drawn as one strand
 * (docs/decisions.md, "Streams Are Made of Sections"), shared by the editor
 * (./StreamsBlock.tsx) and the export (./exportSvg.tsx), as the Tempo figure
 * is. A strand is solid and centered in its row, and its thickness is
 * prominence, so a ramp opens or closes like a hairpin (docs/decisions.md,
 * "Streams Is a Chart You Fill In"). Touching sections join, with a hairline
 * where one ends and the next begins, and each section's name (label, way of
 * playing, role) is above it. A way of playing can carry a fill pattern. The
 * editor adds the edges that drag, their grips and the ramp's handle; the
 * export passes none.
 */
import type { FillPattern, StreamSpan } from '@/types/strata'
import { patternInk, patternMarks, PATTERN_TILE } from '@/lib/patterns'
import { fadesOut, rampStart } from '@/lib/streamSections'
import { depthStops, halfHeight, prominencePath, type StreamsRow } from './theme'

/** An edge a pointer can take hold of: where it is, and the section it belongs to. */
export interface EdgeHit {
  layerId: string
  spanId: string
  t: number
}

const EPS = 1e-3
/** About how wide a caption letter is at 9.5 px, to fit names without measuring. */
const CHAR_W = 5.2

/** A name cut to fit `width` px, with an ellipsis; empty when not even a letter fits. */
function fitted(text: string, width: number): string {
  const n = Math.floor(width / CHAR_W)
  if (n >= text.length) return text
  return n < 3 ? '' : `${text.slice(0, n - 1)}…`
}

export function StreamsFigure({
  rows,
  pps,
  idPrefix,
  caption,
  pattern,
  grips,
  onEdgePointerDown,
  onRampPointerDown,
  extent = [0, '100%'],
  hairline = '#e2e8f0',
  ink = '#0f172a',
  accent = '#2563eb',
  canvas = '#ffffff',
}: {
  rows: StreamsRow[]
  pps: number
  /** Unique per figure on a page, for its gradient and pattern ids. */
  idPrefix: string
  /** A section's name above its strand (sectionCaption). */
  caption?: (s: StreamSpan) => string
  /** A section's fill pattern (sectionPattern). */
  pattern?: (s: StreamSpan) => FillPattern | undefined
  /** The stretch of each stream whose edges show their grips: what is selected. */
  grips?: (layerId: string) => [number, number] | null
  onEdgePointerDown?: (e: React.PointerEvent, edge: EdgeHit) => void
  onRampPointerDown?: (e: React.PointerEvent, span: StreamSpan) => void
  /** Where the lines across every row start and stop: the width of the drawing, unless given. */
  extent?: [number, number | string]
  hairline?: string
  ink?: string
  accent?: string
  /** The background, for the hairline between two touching sections. */
  canvas?: string
}) {
  const x = (t: number) => t * pps
  const defs: React.ReactNode[] = []
  const shapes: React.ReactNode[] = []
  const handles: React.ReactNode[] = []
  for (const row of rows) {
    if (row.kind === 'group') {
      shapes.push(<line key={`g-${row.group.id}`} x1={extent[0]} x2={extent[1]} y1={row.y + 21.5} y2={row.y + 21.5} stroke={hairline} />)
      continue
    }
    if (row.kind !== 'stream') continue
    const mid = row.mid
    const top = row.y
    const spans = [...row.layer.data.spans].sort((a, b) => a.startTime - b.startTime)
    spans.forEach((span, i) => {
      const prev = spans[i - 1]
      const next = spans[i + 1]
      const joinsPrev = !!prev && Math.abs(prev.endTime - span.startTime) <= EPS
      const joinsNext = !!next && Math.abs(next.startTime - span.endTime) <= EPS
      const gid = `${idPrefix}-${span.id}`
      defs.push(
        <linearGradient key={gid} id={gid} x1="0" x2="1" y1="0" y2="0">
          {depthStops(span).map((s, k) => (
            <stop key={k} offset={s.offset} stopColor={row.color} stopOpacity={s.opacity} />
          ))}
        </linearGradient>,
      )
      const path = prominencePath(span)
      // A fade into silence closes to a point.
      const fades = fadesOut(span, joinsNext ? next : null)
      const half = (t: number, p: number) => (fades && t >= span.endTime - EPS ? 0 : halfHeight(p))
      const upper = path.map(([t, p]) => `${x(t).toFixed(1)},${(mid - half(t, p)).toFixed(1)}`)
      const lower = [...path].reverse().map(([t, p]) => `${x(t).toFixed(1)},${(mid + half(t, p)).toFixed(1)}`)
      const points = [...upper, ...lower].join(' ')
      const x0 = x(span.startTime)
      const x1 = x(span.endTime)
      const marksOf = patternMarks(pattern?.(span))
      const pid = `${gid}-p`
      if (marksOf)
        defs.push(
          <pattern key={pid} id={pid} width={PATTERN_TILE} height={PATTERN_TILE} patternUnits="userSpaceOnUse">
            <path d={marksOf.d} {...(marksOf.dots ? { fill: patternInk(row.color) } : { stroke: patternInk(row.color), strokeWidth: 1 })} />
          </pattern>,
        )
      const name = caption?.(span) ?? ''
      const shown = name && fitted(name, x1 - x0 - 6)
      shapes.push(
        <g key={span.id} data-section={span.id}>
          <polygon points={points} fill={`url(#${gid})`} />
          {marksOf && <polygon points={points} fill={`url(#${pid})`} />}
          {/* Where this section ends and the next begins: a hairline through the strand. */}
          {joinsPrev && <line x1={x0} x2={x0} y1={mid - 11} y2={mid + 11} stroke={canvas} strokeWidth={1.5} />}
          {shown && (
            <text x={x0 + 3} y={top + 9} fontSize={9.5} fill={ink} opacity={0.72}>
              {shown}
              <title>{name}</title>
            </text>
          )}
        </g>,
      )
      if (!onEdgePointerDown) return
      const held = grips?.(row.layer.id)
      const inHand = (t: number) => !!held && t >= held[0] - EPS && t <= held[1] + EPS && span.startTime < held[1] - EPS && span.endTime > held[0] + EPS
      // Narrow sections keep room in the middle to be clicked.
      const reach = Math.min(10, Math.max(3, (x1 - x0) / 3))
      for (const end of ['start', 'end'] as const) {
        // Where two sections touch, one edge moves both, so it has one grip: the later section's start.
        if (end === 'end' && joinsNext) continue
        const t = end === 'start' ? span.startTime : span.endTime
        const ex = x(t)
        const grip = inHand(t) || (end === 'start' && joinsPrev && !!held && Math.abs(t - held[1]) <= EPS)
        handles.push(
          <g key={`${span.id}:${end}`} className="group" data-section-edge={`${row.layer.id}|${t}`}>
            <rect
              x={ex - 3.5}
              y={mid - 9}
              width={7}
              height={18}
              rx={3.5}
              fill={canvas}
              stroke={accent}
              strokeWidth={1.75}
              className={grip ? '' : 'opacity-0 group-hover:opacity-100'}
              pointerEvents="none"
              data-grip={grip || undefined}
            />
            <rect x={ex - reach / 2} y={top} width={reach} height={row.h} fill="transparent" style={{ cursor: 'ew-resize' }} onPointerDown={(e) => onEdgePointerDown(e, { layerId: row.layer.id, spanId: span.id, t })} />
          </g>,
        )
      }
      const ramps = rampStart(span)
      // A ramp that starts with its section starts at that edge; only a later start has a handle of its own.
      if (held && ramps !== null && ramps > span.startTime + EPS && span.startTime < held[1] - EPS && span.endTime > held[0] + EPS)
        handles.push(
          <g key={`ramp-${span.id}`} data-ramp-handle={span.id} style={{ cursor: 'ew-resize' }} onPointerDown={(e) => onRampPointerDown?.(e, span)}>
            <rect x={x(ramps) - 6} y={top} width={12} height={row.h} fill="transparent" />
            <path d={`M${x(ramps)},${mid - 6} l4,6 l-4,6 l-4,-6 z`} fill={canvas} stroke={accent} strokeWidth={1.75} />
            <title>It starts to change here: drag to move it</title>
          </g>,
        )
    })
  }
  return (
    <g>
      <defs>{defs}</defs>
      {shapes}
      {handles}
    </g>
  )
}
