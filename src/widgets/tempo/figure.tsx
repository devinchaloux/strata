/**
 * The tempo figure: the drawing a tempo row shows, apart from the block's
 * chrome, so the editor (./TempoBlock.tsx) and the export (./exportSvg.tsx)
 * draw the same thing. The editor passes CSS variables and a click handler;
 * the export passes literal colours and none, as the Segments figure does
 * (../segmentation/figure.tsx).
 */
import { TEMPO_LANE_HEIGHT, deviationRange, tempoY, type TempoView } from '@/lib/tempoLane'
import { DEVIATION_HEIGHT, type TempoTheme } from './theme'

/** The tempo band: guides, the marked step line, the smoothed line, a hover title and click per bar. */
export function TempoLines({
  view,
  top,
  pps,
  width,
  theme,
  onPickBar,
}: {
  view: TempoView
  top: number
  pps: number
  width: number
  theme: TempoTheme
  /** The editor's click on a bar; absent in an export, which draws no hit areas. */
  onPickBar?: (spanId: string) => void
}) {
  const y = (bpm: number) => tempoY(bpm, view.scale, top)
  const step = (steps: TempoView['marked']) => {
    let d = ''
    steps.forEach((s, k) => {
      const prev = steps[k - 1]
      d += prev && Math.abs(prev.end - s.start) < 1e-6 ? ` L${s.start * pps},${y(s.bpm)}` : ` M${s.start * pps},${y(s.bpm)}`
      d += ` L${s.end * pps},${y(s.bpm)}`
    })
    return d.trim()
  }
  // The smoothed tempo as a line through the middle of each bar.
  const through = (steps: TempoView['smoothed']) => {
    let d = ''
    steps.forEach((s, k) => {
      const prev = steps[k - 1]
      const x = ((s.start + s.end) / 2) * pps
      d += prev && Math.abs(prev.end - s.start) < 1e-6 ? ` L${x},${y(s.bpm)}` : ` M${x},${y(s.bpm)}`
    })
    return d.trim()
  }
  const hits = view.marked.length ? view.marked : view.smoothed.length ? view.smoothed : view.map
  // The map piece a bar is in, for its hover title.
  const pieceAt = (t: number) => view.mapLabels.find((l) => t >= l.start - 1e-6 && t < l.end - 1e-6)?.text
  return (
    <g>
      {view.scale.ticks.map((t) => (
        <line key={t} x1={0} x2={width} y1={y(t)} y2={y(t)} stroke={theme.inkFaint} strokeOpacity={0.5} strokeWidth={0.75} strokeDasharray="2 3" />
      ))}
      {view.marked.length > 0 && (
        <path
          d={step(view.marked)}
          fill="none"
          stroke={theme.ink}
          strokeOpacity={view.smoothed.length || view.map.length ? 0.45 : 1}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      )}
      {view.smoothed.length > 0 && <path d={through(view.smoothed)} fill="none" stroke={theme.smooth} strokeWidth={1.75} strokeLinejoin="round" />}
      {view.map.length > 0 && (
        <g>
          <path d={through(view.map)} fill="none" stroke={theme.map} strokeWidth={2} strokeLinejoin="round" />
          {view.mapCorners.map((t, k) => (
            <line key={k} x1={t * pps} x2={t * pps} y1={top + 2} y2={top + TEMPO_LANE_HEIGHT} stroke={theme.map} strokeOpacity={0.6} strokeWidth={1} strokeDasharray="2 2" />
          ))}
          {view.mapLabels.map((l, k) => {
            const w = (l.end - l.start) * pps
            // A label only where it fits; the rest show on hover.
            if (w < l.text.length * 6 + 8) return null
            return (
              <text key={k} x={((l.start + l.end) / 2) * pps} y={top + 10} textAnchor="middle" fontSize={10} fill={theme.map} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {l.text}
              </text>
            )
          })}
        </g>
      )}
      {onPickBar &&
        hits.map((s, k) => (
        <rect
          key={k}
          x={s.start * pps}
          y={top}
          width={Math.max(0, (s.end - s.start) * pps)}
          height={TEMPO_LANE_HEIGHT}
          fill="transparent"
          style={{ cursor: s.id ? 'pointer' : undefined }}
          onClick={() => s.id && onPickBar(s.id)}
        >
          <title>{`${s.bar ? `Bar ${s.bar}: ` : ''}${Math.round(s.bpm * 10) / 10} BPM${view.mapLabels.length && pieceAt((s.start + s.end) / 2) ? ` · map: ${pieceAt((s.start + s.end) / 2)}` : ''}`}</title>
        </rect>
      ))}
    </g>
  )
}

/** The deviation band: each boundary's distance from the smoothed curve, the tapping scatter shaded. */
export function DeviationLines({ view, top, pps, width, theme }: { view: TempoView; top: number; pps: number; width: number; theme: TempoTheme }) {
  const range = deviationRange(view)
  const mid = top + DEVIATION_HEIGHT / 2
  const scaleY = (DEVIATION_HEIGHT / 2 - 4) / range
  const band = view.scatterMs * scaleY
  return (
    <g>
      <line x1={0} x2={width} y1={top + 0.5} y2={top + 0.5} stroke={theme.inkFaint} strokeOpacity={0.5} />
      <rect x={0} y={mid - band} width={width} height={band * 2} fill={theme.inkFaint} fillOpacity={0.15} />
      <line x1={0} x2={width} y1={mid} y2={mid} stroke={theme.inkFaint} strokeWidth={0.75} />
      {view.deviations.map((d, k) => {
        const outside = Math.abs(d.ms) > view.scatterMs
        // Beyond the band's range, drawn to its edge with a cap.
        const clipped = Math.abs(d.ms) > range
        const y2 = mid - Math.max(-range, Math.min(range, d.ms)) * scaleY
        const x = d.time * pps
        return (
          <g key={k}>
            <line x1={x} x2={x} y1={mid} y2={y2} stroke={outside ? theme.ink : theme.inkFaint} strokeWidth={2}>
              <title>{`${d.ms > 0 ? '+' : ''}${Math.round(d.ms)} ms`}</title>
            </line>
            {clipped && <line x1={x - 3} x2={x + 3} y1={y2} y2={y2} stroke={theme.ink} strokeWidth={1.5} />}
          </g>
        )
      })}
    </g>
  )
}

