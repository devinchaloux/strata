/**
 * The Streams block's part of an exported figure: the chosen streams, each
 * drawn as the editor draws it (./figure.tsx) in literal colours, with the
 * stream and group names written at the left edge on a white tab, as the
 * tempo part writes its scale. ../exportFigure.tsx puts it with the others.
 */
import { StreamsFigure } from './figure'
import { escapeXml } from '@/lib/xml'
import { sectionCaption, sectionPattern, streamsLayout, STREAM_GROUP_H } from './theme'
import type { FigurePart } from '../segmentation/exportSvg'
import type { StrataDocument } from '@/types/strata'

const LABEL_COLOR = '#28282b'
const GROUP_COLOR = '#626267'


function tab(text: string, y: number, color: string, weight = 400): string {
  const w = text.length * 5.8 + 6
  return (
    `<rect x="0" y="${y}" width="${w}" height="13" fill="#ffffff" fill-opacity="0.85"/>` +
    `<text x="3" y="${y + 10}" font-size="10" font-weight="${weight}" fill="${color}">${escapeXml(text)}</text>`
  )
}

/** The chosen streams (by default the visible ones) for [start, end] at `width` px, in range coordinates. Null when none has a span in the range. */
export async function streamsFigurePart(
  doc: StrataDocument,
  opts: { start: number; end: number; width: number; layerIds?: string[] },
): Promise<FigurePart | null> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  const pps = opts.width / (opts.end - opts.start)
  const chosen = opts.layerIds
  const shown: StrataDocument = {
    ...doc,
    layers: doc.layers.map((l) =>
      l.type === 'streams' ? { ...l, visibility: chosen ? chosen.includes(l.id) : l.visibility } : l,
    ),
  }
  const inRange = (l: { data: { spans: Array<{ startTime: number; endTime: number }> } }) =>
    l.data.spans.some((s) => s.endTime > opts.start && s.startTime < opts.end)
  const { rows: all } = streamsLayout(shown)
  // Streams with nothing in the range are left out, and so is a group left empty.
  const streams = all.filter((r) => r.kind === 'stream' && inRange(r.layer))
  if (!streams.length) return null
  let y = 0
  const rows = all
    .filter((r) => r.kind !== 'empty')
    .filter((r) => (r.kind === 'stream' ? streams.includes(r) : r.kind === 'group' && streams.some((s) => s.kind === 'stream' && s.layer.data.group === r.group.id)))
    .map((r) => {
      const placed = r.kind === 'group' ? { ...r, y } : { ...r, y, mid: y + (r.mid - r.y) }
      y += r.kind === 'group' ? STREAM_GROUP_H : r.h + 2
      return placed
    })
  // Rendered inside an <svg> so React treats the gradients as SVG, then
  // unwrapped: the figure around it supplies the one root.
  const figure = renderToStaticMarkup(
    <svg>
      <g transform={`translate(${-opts.start * pps}, 0)`}>
        <StreamsFigure rows={rows} pps={pps} idPrefix="streams-export" extent={[opts.start * pps, opts.end * pps]} caption={(s) => sectionCaption(doc, s)} pattern={(s) => sectionPattern(doc, s)} />
      </g>
    </svg>,
  ).replace(/^<svg>|<\/svg>$/g, '')
  const labels = rows
    .map((r) => (r.kind === 'group' ? tab(r.group.label.toUpperCase(), r.y + 5, GROUP_COLOR, 600) : tab(r.layer.label, r.mid - 6, LABEL_COLOR)))
    .join('')
  return { markup: figure + labels, height: y }
}
