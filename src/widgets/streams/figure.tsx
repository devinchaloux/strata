/**
 * The Streams figure: each stream's spans drawn by prominence (thickness)
 * and depth (colour strength), shared by the editor (./StreamsBlock.tsx) and
 * the export (./exportSvg.tsx), as the Tempo figure is. The editor adds its
 * handlers and marks; the export passes none.
 */
import type { StreamSpan } from '@/types/strata'
import { STREAM_ROW_H, depthStops, halfHeight, prominencePath, type StreamsRow } from './theme'

export interface SpanMark {
  /** Attached ends to dot, while editing. */
  attached: Array<'start' | 'end'>
  /** An end near a moment and not on it, while editing. */
  near?: Array<{ end: 'start' | 'end'; moment: number }>
}

export function StreamsFigure({
  rows,
  pps,
  idPrefix,
  selectedSpanId,
  marks,
  onSpanPointerDown,
  onNearMiss,
  hairline = '#e2e8f0',
  ink = '#0f172a',
  amber = '#d97706',
}: {
  rows: StreamsRow[]
  pps: number
  /** Unique per figure on a page, for its gradient ids. */
  idPrefix: string
  selectedSpanId?: string | null
  marks?: Map<string, SpanMark>
  onSpanPointerDown?: (e: React.PointerEvent, layerId: string, span: StreamSpan, part: 'body' | 'start' | 'end') => void
  onNearMiss?: (e: React.MouseEvent, spanId: string, end: 'start' | 'end', moment: number) => void
  hairline?: string
  ink?: string
  amber?: string
}) {
  const x = (t: number) => t * pps
  const defs: React.ReactNode[] = []
  const shapes: React.ReactNode[] = []
  for (const row of rows) {
    if (row.kind === 'group') {
      shapes.push(<line key={`g-${row.group.id}`} x1={0} x2="100%" y1={row.y + 21.5} y2={row.y + 21.5} stroke={hairline} />)
      continue
    }
    const mid = row.y + STREAM_ROW_H / 2
    for (const span of row.layer.data.spans) {
      const gid = `${idPrefix}-${span.id}`
      defs.push(
        <linearGradient key={gid} id={gid} x1="0" x2="1" y1="0" y2="0">
          {depthStops(span).map((s, i) => (
            <stop key={i} offset={s.offset} stopColor={row.color} stopOpacity={s.opacity} />
          ))}
        </linearGradient>,
      )
      const path = prominencePath(span)
      const top = path.map(([t, p]) => `${x(t).toFixed(1)},${(mid - halfHeight(p)).toFixed(1)}`)
      const bottom = [...path].reverse().map(([t, p]) => `${x(t).toFixed(1)},${(mid + halfHeight(p)).toFixed(1)}`)
      const selected = span.id === selectedSpanId
      const x0 = x(span.startTime)
      const x1 = x(span.endTime)
      shapes.push(
        <g key={span.id}>
          <polygon
            points={[...top, ...bottom].join(' ')}
            fill={`url(#${gid})`}
            stroke={selected ? ink : 'none'}
            strokeWidth={selected ? 1.5 : 0}
            strokeLinejoin="round"
          />
          {span.label && x1 - x0 > span.label.length * 6 + 8 && (
            <text x={(x0 + x1) / 2} y={row.y + 9} textAnchor="middle" fontSize={10} fill={ink} opacity={0.75}>
              {span.label}
            </text>
          )}
          {onSpanPointerDown && (
            <>
              {/* The body selects (and drags nothing); the ends move. */}
              <rect x={x0} y={row.y} width={Math.max(0, x1 - x0)} height={STREAM_ROW_H} fill="transparent" style={{ cursor: 'pointer' }} onPointerDown={(e) => onSpanPointerDown(e, row.layer.id, span, 'body')} />
              <rect x={x0 - 4} y={row.y} width={8} height={STREAM_ROW_H} fill="transparent" style={{ cursor: 'ew-resize' }} onPointerDown={(e) => onSpanPointerDown(e, row.layer.id, span, 'start')} />
              <rect x={x1 - 4} y={row.y} width={8} height={STREAM_ROW_H} fill="transparent" style={{ cursor: 'ew-resize' }} onPointerDown={(e) => onSpanPointerDown(e, row.layer.id, span, 'end')} />
            </>
          )}
          {marks?.get(span.id)?.attached.map((end) => (
            <circle key={end} cx={end === 'start' ? x0 : x1} cy={mid} r={2.6} fill={ink} pointerEvents="none" />
          ))}
          {marks?.get(span.id)?.near?.map(({ end, moment }) => (
            <g key={`n-${end}`} style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => onNearMiss?.(e, span.id, end, moment)}>
              <path d={`M${(end === 'start' ? x0 : x1).toFixed(1)},${row.y + 7} l5,-7 h-10 z`} fill={amber} />
              <title>Near a moment, not on it</title>
            </g>
          ))}
        </g>,
      )
    }
  }
  return (
    <g>
      <defs>{defs}</defs>
      {shapes}
    </g>
  )
}
