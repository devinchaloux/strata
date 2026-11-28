/**
 * SVG export for the Segments block — the widget contract's export definition.
 *
 * Renders the same pure figure the editor draws (./figure.tsx), with the print
 * theme's literal colours, for a chosen time range at a chosen width. The
 * caller chooses the layers (by default the visible ones); a layer with nothing
 * in the range is left out rather than drawn as an empty row. Each layer is cut
 * to the range before it is drawn, so a span that runs past an edge is labelled
 * at the centre of the part that shows (docs/decisions.md, "Export: Choose
 * Layers, Cut Spans at the Range"). ../exportFigure.tsx puts the parts of a
 * figure together into a standalone SVG string: it opens in a browser,
 * Illustrator or Inkscape, and drops into a paper or slide.
 *
 * `react-dom/server` is imported on demand, so the editor's bundle only pays
 * for it when someone actually exports.
 */
import { SegmentationFigure } from './figure'
import { PRINT_THEME } from './theme'
import { safeFill } from '@/lib/palette'
import { stackHeight } from '@/lib/segmentShape'
import { layoutMarkerBand } from '@/lib/markerBand'
import type { StrataDocument, Layer, SegmentationData, Span } from '@/types/strata'

export interface SvgExportOptions {
  /** Range to export, in recording seconds. */
  start: number
  end: number
  /** Width of the diagram itself in px; the time scale follows from it. */
  width: number
  /** Draw the point-marker band under the layers. */
  includeMarkers: boolean
  /** Draw a time axis (m:ss) under everything. */
  includeAxis: boolean
  /** The segmentation layers to draw; the visible ones when absent. */
  layerIds?: string[]
  /** Draw quick fills in their colour-blind safe counterparts, as the editor shows them. */
  colorblindSafe?: boolean
}

/** The layers an export can draw: the chosen segmentation layers (by default
 *  the visible ones), macro on top. */
export function exportLayers(doc: StrataDocument, layerIds?: string[]): Layer[] {
  return doc.layers
    .filter((l) => l.type === 'segmentation' && (layerIds ? layerIds.includes(l.id) : l.visibility))
    .sort((a, b) => b.displayOrder - a.displayOrder)
}

// How far past a cut edge a cut span is drawn, in px: just enough that its
// square tail falls outside the clip, so the top line runs off the edge and
// reads as continuing rather than ending there.
const CUT_OVERHANG_PX = 4

/**
 * One layer cut to [start, end] and moved so the range starts at 0: spans
 * outside are dropped, and a span crossing an edge is trimmed there, its cut
 * end drawn square (and overhanging, see above) whatever its real cap. Null
 * when nothing in the layer falls in the range.
 */
export function cutLayerToRange(layer: Layer, start: number, end: number, pps: number): Layer | null {
  const over = CUT_OVERHANG_PX / pps
  const spans: Span[] = []
  for (const s of (layer.data as SegmentationData).spans) {
    if (s.endTime <= start || s.startTime >= end) continue
    const cutStart = s.startTime < start
    const cutEnd = s.endTime > end
    spans.push({
      ...s,
      startTime: cutStart ? -over : s.startTime - start,
      endTime: cutEnd ? end - start + over : s.endTime - start,
      ...(cutStart ? { startCap: 'square' as const } : {}),
      ...(cutEnd ? { endCap: 'square' as const, endOnTop: undefined } : {}),
    })
  }
  if (!spans.length) return null
  return { ...layer, visibility: true, data: { ...(layer.data as SegmentationData), spans } } as Layer
}

/** One widget's drawing for a figure, in range coordinates (the range starts at x = 0). */
export interface FigurePart {
  markup: string
  height: number
}

/**
 * The Segments block's part of a figure: the chosen layers cut to the range,
 * and the point-marker band under them when asked for. Null when no chosen
 * layer has anything in the range. The figure around it (margins, clip, axis)
 * is ../exportFigure.tsx's.
 */
export async function segmentsFigurePart(
  doc: StrataDocument,
  opts: Pick<SvgExportOptions, 'start' | 'end' | 'width' | 'includeMarkers' | 'layerIds' | 'colorblindSafe'>,
): Promise<FigurePart | null> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const { start, end } = opts
  const pps = opts.width / (end - start)
  const layers = exportLayers(doc, opts.layerIds)
    .map((l) => cutLayerToRange(l, start, end, pps))
    .filter((l): l is Layer => l !== null)
  if (!layers.length) return null

  const markers = doc.pointMarkers
    .filter((m) => m.timestamp >= start && m.timestamp <= end)
    .map((m) => ({ ...m, timestamp: m.timestamp - start }))
  const band = opts.includeMarkers && markers.length
    ? layoutMarkerBand(markers, doc.vocabulary.pointMarkerTypes, pps)
    : { placements: [], height: 0 }

  const markup = renderToStaticMarkup(
    <SegmentationFigure
      layers={layers}
      placements={band.placements}
      pps={pps}
      totalWidth={opts.width}
      showCaptions={doc.showCadenceCaptions ?? true}
      theme={opts.colorblindSafe ? { ...PRINT_THEME, mapFill: safeFill } : PRINT_THEME}
    />,
  )
  return { markup, height: stackHeight(layers) + band.height }
}
