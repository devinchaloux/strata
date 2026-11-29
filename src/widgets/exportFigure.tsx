/**
 * An exported figure: the chosen widgets stacked in their on-screen order over
 * one shared time axis, or each saved alone with the same range, width and
 * margins, so separate files line up when placed one above the other
 * (docs/decisions.md, "Several Widgets in One Figure"). Each widget draws its
 * own part (segmentation/exportSvg.tsx, tempo/exportSvg.tsx); this module adds
 * the margins, the clip to the range, the gaps between parts and the axis.
 */
import { exportLayers, segmentsFigurePart, type FigurePart, type SvgExportOptions } from './segmentation/exportSvg'
import { exportTempoLayers, tempoFigurePart } from './tempo/exportSvg'
import { streamsFigurePart } from './streams/exportSvg'
import { PRINT_THEME } from './segmentation/theme'
import { getTickInterval } from '@/lib/timeline'
import { widgetBlocks } from '@/lib/widgets'
import type { BlockType, StrataDocument } from '@/types/strata'

export interface FigureOptions extends SvgExportOptions {
  /** The widgets to draw, top to bottom as on screen; every shown one when absent. */
  widgets?: BlockType[]
}

/** White margin on each side of the figure (the drawing itself is clipped to the range). */
const SIDE_PAD = 16
const AXIS_HEIGHT = 22
/** Space between two widgets' parts, as between the blocks on screen. */
const PART_GAP = 12
const FONT_STACK = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif"

const WIDGET_NAMES: Record<BlockType, string> = { segmentation: 'Segments', tempo: 'Tempo', streams: 'Streams' }

/**
 * The widgets an export can draw, in on-screen order: every block the
 * document has a layer for. `shown` is whether the editor shows it, so Export
 * can start from the shown ones.
 */
export function exportWidgets(doc: StrataDocument): Array<{ type: BlockType; shown: boolean }> {
  return widgetBlocks(doc)
    .filter((w): w is typeof w & { type: BlockType } => w.type === 'segmentation' || w.type === 'tempo' || w.type === 'streams')
    .filter((w) =>
      w.type === 'segmentation'
        ? exportLayers(doc, doc.layers.map((l) => l.id)).length > 0
        : w.type === 'tempo'
          ? exportTempoLayers(doc, doc.layers.map((l) => l.id)).length > 0
          : doc.layers.some((l) => l.type === 'streams' && l.data.spans.length > 0),
    )
    .map((w) => ({ type: w.type, shown: !w.hidden }))
}

/** m:ss for axis labels (the export's audience reads minutes, not milliseconds). */
function axisLabel(t: number): string {
  const m = Math.floor(t / 60)
  const s = Math.round(t - m * 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

const escapeXml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** The range clamped to the track, never empty. */
function clampRange(doc: StrataDocument, opts: SvgExportOptions): [number, number] {
  const start = Math.max(0, Math.min(opts.start, doc.duration))
  return [start, Math.max(start + 0.001, Math.min(opts.end, doc.duration))]
}

async function partOf(doc: StrataDocument, type: BlockType, opts: SvgExportOptions, start: number, end: number): Promise<FigurePart | null> {
  if (type === 'segmentation') return segmentsFigurePart(doc, { ...opts, start, end })
  if (type === 'streams') return streamsFigurePart(doc, { start, end, width: opts.width, layerIds: opts.layerIds })
  return tempoFigurePart(doc, { start, end, width: opts.width, layerIds: opts.layerIds })
}

/** Parts stacked into one standalone SVG, with the axis under the last. */
function compose(doc: StrataDocument, parts: Array<{ type: BlockType; part: FigurePart }>, opts: SvgExportOptions, start: number, end: number): string {
  const pps = opts.width / (end - start)
  const groups: string[] = []
  let y = 0
  for (const { part } of parts) {
    if (groups.length) y += PART_GAP
    groups.push(`<g transform="translate(0, ${y})">${part.markup}</g>`)
    y += part.height
  }
  const axisTop = y
  const height = Math.ceil(axisTop + (opts.includeAxis ? AXIS_HEIGHT : 0))
  const width = Math.ceil(opts.width + SIDE_PAD * 2)

  // Axis: ticks at a round interval, at least ~60px apart at this scale.
  let axis = ''
  if (opts.includeAxis) {
    const interval = getTickInterval(pps)
    const ticks: string[] = [
      `<line x1="${SIDE_PAD}" x2="${SIDE_PAD + opts.width}" y1="${axisTop + 0.5}" y2="${axisTop + 0.5}" stroke="${PRINT_THEME.inkFaint}" stroke-width="1"/>`,
    ]
    for (let t = Math.ceil(start / interval) * interval; t <= end + 1e-6; t += interval) {
      const x = SIDE_PAD + (t - start) * pps
      ticks.push(
        `<line x1="${x}" x2="${x}" y1="${axisTop}" y2="${axisTop + 5}" stroke="${PRINT_THEME.inkFaint}" stroke-width="1"/>`,
        `<text x="${x}" y="${axisTop + 16}" text-anchor="middle" font-size="10" fill="${PRINT_THEME.caption}">${axisLabel(t)}</text>`,
      )
    }
    axis = `<g>${ticks.join('')}</g>`
  }

  const title = [doc.title, doc.artist.join(', ')].filter(Boolean).join(' — ')
  const what = parts.map((p) => WIDGET_NAMES[p.type]).join(' and ') || 'Figure'
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="${FONT_STACK}">`,
    `<title>${escapeXml(title)}</title>`,
    `<desc>${escapeXml(`${what}, ${axisLabel(start)}–${axisLabel(end)}. Made with Strata.`)}</desc>`,
    // Clip to exactly the chosen range, so no sliver of a neighbouring span
    // shows in the side margins; the margins stay as white space.
    `<defs><clipPath id="range"><rect x="${SIDE_PAD}" y="0" width="${opts.width}" height="${axisTop}"/></clipPath></defs>`,
    `<rect width="100%" height="100%" fill="${PRINT_THEME.canvas}"/>`,
    `<g clip-path="url(#range)"><g transform="translate(${SIDE_PAD}, 0)">${groups.join('')}</g></g>`,
    axis,
    '</svg>',
  ].join('')
}

/** The chosen widgets as one figure. A widget with nothing in the range is left out. */
export async function exportFigureSvg(doc: StrataDocument, opts: FigureOptions): Promise<string> {
  const [start, end] = clampRange(doc, opts)
  const types = opts.widgets ?? exportWidgets(doc).filter((w) => w.shown).map((w) => w.type)
  const order = exportWidgets(doc).map((w) => w.type)
  const parts: Array<{ type: BlockType; part: FigurePart }> = []
  for (const type of order.filter((t) => types.includes(t))) {
    const part = await partOf(doc, type, opts, start, end)
    if (part) parts.push({ type, part })
  }
  return compose(doc, parts, opts, start, end)
}

/**
 * The chosen widgets as separate figures, one per widget, each with the same
 * range, width and margins (and its own axis, when asked for), so they line
 * up when placed one above the other. A widget with nothing in the range
 * gives no file.
 */
export async function exportFigureFiles(doc: StrataDocument, opts: FigureOptions): Promise<Array<{ type: BlockType; svg: string }>> {
  const [start, end] = clampRange(doc, opts)
  const types = opts.widgets ?? exportWidgets(doc).filter((w) => w.shown).map((w) => w.type)
  const out: Array<{ type: BlockType; svg: string }> = []
  for (const type of exportWidgets(doc).map((w) => w.type).filter((t) => types.includes(t))) {
    const part = await partOf(doc, type, opts, start, end)
    if (part) out.push({ type, svg: compose(doc, [{ type, part }], opts, start, end) })
  }
  return out
}

/** The Segments block alone, as a standalone SVG. */
export function exportSegmentsSvg(doc: StrataDocument, opts: SvgExportOptions): Promise<string> {
  return exportFigureSvg(doc, { ...opts, widgets: ['segmentation'] })
}
