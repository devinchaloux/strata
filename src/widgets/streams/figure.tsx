/**
 * The Streams figure: each stream's sections drawn as one strand
 * (docs/decisions.md, "Streams Are Made of Sections"), shared by the editor
 * (./StreamsBlock.tsx) and the export (./exportSvg.tsx), as the Tempo figure
 * is. Each strand stands on its row's floor, a pale shape under a strong line:
 * the line's height is prominence, so a ramp climbs or falls
 * (docs/decisions.md, "Streams Stand on a Floor"). Touching sections join,
 * with a hairline where one ends and the next begins, and each section's name
 * (label, way of playing, role) is above it. A way of playing can carry a fill pattern. The
 * editor adds its handlers, the selection and its marks; the export passes
 * none.
 */
import type { FillPattern, StreamSpan } from '@/types/strata'
import { patternInk, patternMarks, PATTERN_TILE } from '@/lib/patterns'
import { fadesOut, rampStart, sectionLevel } from '@/lib/streamSections'
import { STREAM_ROW_H, STREAM_TALL, depthStops, levelHeight, prominencePath, type StreamsRow } from './theme'

export interface SpanMark {
  /** Attached ends, dotted on a selected section. */
  attached: Array<'start' | 'end'>
  /** An end near a moment and not on it, while editing. */
  near?: Array<{ end: 'start' | 'end'; moment: number }>
}

export type SectionPart = 'body' | 'start' | 'end' | 'ramp'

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
  selected,
  marks,
  caption,
  pattern,
  bodyCursor = 'pointer',
  onSectionPointerDown,
  onSectionDoubleClick,
  onNearMiss,
  extent = [0, '100%'],
  hairline = '#e2e8f0',
  ink = '#0f172a',
  amber = '#d97706',
  canvas = '#ffffff',
}: {
  rows: StreamsRow[]
  pps: number
  /** Unique per figure on a page, for its gradient and pattern ids. */
  idPrefix: string
  /** The selected sections, outlined, with their edges and ramp handle showing. */
  selected?: ReadonlySet<string>
  marks?: Map<string, SpanMark>
  /** A section's name above its strand (sectionCaption). */
  caption?: (s: StreamSpan) => string
  /** A section's fill pattern (sectionPattern). */
  pattern?: (s: StreamSpan) => FillPattern | undefined
  /** The pointer over a section's body: a tool's own while one is on. */
  bodyCursor?: string
  onSectionPointerDown?: (e: React.PointerEvent, layerId: string, span: StreamSpan, part: SectionPart) => void
  onSectionDoubleClick?: (e: React.MouseEvent, span: StreamSpan) => void
  onNearMiss?: (e: React.MouseEvent, spanId: string, end: 'start' | 'end', moment: number) => void
  /** Where the lines across every row start and stop: the width of the drawing, unless given. */
  extent?: [number, number | string]
  hairline?: string
  ink?: string
  amber?: string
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
    const floor = mid + STREAM_TALL / 2
    shapes.push(<line key={`floor-${row.layer.id}`} x1={extent[0]} x2={extent[1]} y1={floor} y2={floor} stroke={hairline} />)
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
      // A fade into silence comes right down to the floor.
      const fades = fadesOut(span, joinsNext ? next : null)
      const line = path.map(([t, p]) => `${x(t).toFixed(1)},${(floor - (fades && t >= span.endTime - EPS ? 0 : levelHeight(p))).toFixed(1)}`)
      const x0 = x(span.startTime)
      const x1 = x(span.endTime)
      const points = [...line, `${x1.toFixed(1)},${floor}`, `${x0.toFixed(1)},${floor}`].join(' ')
      const isSelected = !!selected?.has(span.id)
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
          <polygon points={points} fill={`url(#${gid})`} fillOpacity={0.32} />
          {marksOf && <polygon points={points} fill={`url(#${pid})`} />}
          <polyline points={line.join(' ')} fill="none" stroke={row.color} strokeWidth={2} strokeLinejoin="round" />
          {/* Where this section ends and the next begins: a hairline through the strand. */}
          {joinsPrev && <line x1={x0} x2={x0} y1={floor - STREAM_TALL - 1} y2={floor - 0.5} stroke={canvas} strokeWidth={1.5} />}
          {shown && (
            <text x={x0 + 3} y={top + 9} fontSize={9.5} fill={ink} opacity={0.72}>
              {shown}
              <title>{name}</title>
            </text>
          )}
          {isSelected && <polygon points={points} fill="none" stroke={ink} strokeWidth={1.5} strokeLinejoin="round" />}
        </g>,
      )
      if (!onSectionPointerDown) return
      const h = row.h
      // The body selects, and drags the whole strand; each end resizes, and a
      // shared edge moves for both sections, as a Segments boundary does.
      handles.push(
        <g key={`h-${span.id}`}>
          <rect
            x={x0}
            y={top}
            width={Math.max(0, x1 - x0)}
            height={h}
            fill="transparent"
            style={{ cursor: bodyCursor }}
            data-section-body={span.id}
            onPointerDown={(e) => onSectionPointerDown(e, row.layer.id, span, 'body')}
            onDoubleClick={(e) => onSectionDoubleClick?.(e, span)}
          />
          {(['start', 'end'] as const).map((end) => {
            // A shared edge has one handle, the later section's start.
            if (end === 'end' && joinsNext) return null
            const ex = end === 'start' ? x0 : x1
            const show = isSelected || (end === 'start' && joinsPrev && !!prev && selected?.has(prev.id))
            return (
              <g key={end} className="group" data-section-edge={`${span.id}:${end}`}>
                <line x1={ex} x2={ex} y1={top + 1} y2={top + h - 1} stroke={ink} strokeWidth={2} className={show ? 'opacity-70' : 'opacity-0 group-hover:opacity-70'} pointerEvents="none" />
                <rect x={ex - 4} y={top} width={8} height={h} fill="transparent" style={{ cursor: 'ew-resize' }} onPointerDown={(e) => onSectionPointerDown(e, row.layer.id, span, end)} />
              </g>
            )
          })}
          {isSelected && rampStart(span) !== null && (
            <g data-ramp-handle={span.id} style={{ cursor: 'ew-resize' }} onPointerDown={(e) => onSectionPointerDown(e, row.layer.id, span, 'ramp')}>
              <rect x={x(rampStart(span)!) - 6} y={top} width={12} height={h} fill="transparent" />
              {/* On the line, at the corner where it starts to climb or fall. */}
              <path d={`M${x(rampStart(span)!)},${floor - levelHeight(sectionLevel(span)) - 5} l4,5 l-4,5 l-4,-5 z`} fill={canvas} stroke={ink} strokeWidth={1.25} />
              <title>The ramp starts here: drag to move it</title>
            </g>
          )}
        </g>,
      )
      marks?.get(span.id)?.attached.forEach((end) => {
        // Only on a selected section, where the ends can be dragged. A shared
        // edge needs none: the two sections are plainly on one line.
        if (!isSelected || (end === 'start' && joinsPrev) || (end === 'end' && joinsNext)) return
        handles.push(<circle key={`${span.id}-${end}`} cx={end === 'start' ? x0 : x1} cy={floor} r={2.6} fill={ink} pointerEvents="none" />)
      })
      marks?.get(span.id)?.near?.forEach(({ end, moment }) =>
        handles.push(
          <g key={`n-${span.id}-${end}`} style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => onNearMiss?.(e, span.id, end, moment)}>
            <path d={`M${(end === 'start' ? x0 : x1).toFixed(1)},${mid - STREAM_ROW_H / 2 + 7} l5,-7 h-10 z`} fill={amber} />
            <title>Near a moment, not on it</title>
          </g>,
        ),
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
