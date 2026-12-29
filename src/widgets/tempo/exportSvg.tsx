/**
 * The tempo block's part of an exported figure (widgets/tempo.md): each chosen
 * tempo layer drawn as its row shows in the editor, with what its View menu
 * shows, through the same figure (./figure.tsx) in literal colours. The scale
 * labels the editor overlays as HTML are drawn as SVG text at the left edge.
 * ../exportFigure.tsx puts this part together with the others.
 *
 * `react-dom/server` is imported on demand, as for the Segments export.
 */
import { useUIStore } from '@/store/uiStore'
import { DeviationLines, TempoLines } from './figure'
import { escapeXml } from '@/lib/xml'
import { PRINT_TEMPO_THEME, bandTops, tempoRowHeight, viewHasLines } from './theme'
import { deviationRange, tempoView, tempoY, type TempoView } from '@/lib/tempoLane'
import type { FigurePart } from '../segmentation/exportSvg'
import type { StrataDocument, TempoLayer } from '@/types/strata'

const ROW_GAP = 3
const LABEL_COLOR = '#626267'

/** The tempo layers an export can draw: the chosen ones (by default the visible ones), top row first. */
export function exportTempoLayers(doc: StrataDocument, layerIds?: string[]): TempoLayer[] {
  return doc.layers
    .filter((l): l is TempoLayer => l.type === 'tempo' && (layerIds ? layerIds.includes(l.id) : l.visibility))
    .sort((a, b) => b.displayOrder - a.displayOrder)
}

/** A scale label on a white tab, as the editor shows it over the drawing. */
function label(text: string, x: number, top: number): string {
  // IBM Plex Sans at 10px is under 5.6px a character; the tab only has to cover the guide line.
  const w = text.length * 5.6 + 4
  return (
    `<rect x="${x}" y="${top}" width="${w}" height="12" fill="#ffffff"/>` +
    `<text x="${x + 2}" y="${top + 9}" font-size="10" fill="${LABEL_COLOR}" style="font-variant-numeric: tabular-nums">${escapeXml(text)}</text>`
  )
}

function scaleLabels(view: TempoView, tempoTop: number | null, devTop: number | null, y0: number): string {
  const out: string[] = []
  if (tempoTop !== null)
    for (const t of view.scale.ticks) out.push(label(t === view.scale.max ? `${t} BPM` : String(t), 2, y0 + tempoY(t, view.scale, tempoTop) - 11))
  if (devTop !== null) out.push(label(`±${deviationRange(view)} ms · scatter ±${Math.round(view.scatterMs)} ms`, 2, y0 + devTop + 3))
  return out.join('')
}

/**
 * The tempo rows for [start, end] at `width` px, in range coordinates. A row
 * whose bar layer is gone, or that has nothing to show, is left out. Null when
 * no row is left.
 */
export async function tempoFigurePart(
  doc: StrataDocument,
  opts: { start: number; end: number; width: number; layerIds?: string[] },
): Promise<FigurePart | null> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const pps = opts.width / (opts.end - opts.start)
  // The drawing is in recording time; shifting it left puts the range at x = 0.
  const shift = -opts.start * pps
  const fullWidth = doc.duration * pps
  const rows: string[] = []
  let y = 0
  for (const layer of exportTempoLayers(doc, opts.layerIds)) {
    // The same corners as on screen ("Tempo-Map Corners on Another Layer").
    const view = tempoView(doc, layer, useUIStore.getState().mapCornerLayerId)
    if (!view.source || !viewHasLines(view)) continue
    const { tempoTop, devTop } = bandTops(layer)
    const lines = renderToStaticMarkup(
      <g>
        {tempoTop !== null && <TempoLines view={view} top={tempoTop} pps={pps} width={fullWidth} theme={PRINT_TEMPO_THEME} />}
        {devTop !== null && <DeviationLines view={view} top={devTop} pps={pps} width={fullWidth} theme={PRINT_TEMPO_THEME} />}
      </g>,
    )
    if (rows.length) y += ROW_GAP
    rows.push(`<g transform="translate(${shift}, ${y})">${lines}</g>`, scaleLabels(view, tempoTop, devTop, y))
    y += tempoRowHeight(layer)
  }
  return rows.length ? { markup: rows.join(''), height: y } : null
}
