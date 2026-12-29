/**
 * The Streams chart's column headings (docs/decisions.md, "Streams Is a Chart
 * You Fill In"): the sections' names, then, under them, bar numbers where the
 * columns start, or the next finer layer's names in a document without a beat
 * grid. A click selects that column in every stream, Shift-click stretches
 * the selection to it, and a double-click goes inside it.
 */
import { useMemo, useRef } from 'react'
import { useUIStore } from '@/store/uiStore'
import { computePps } from '@/lib/timeline'
import { formatClock } from '@/lib/youtube'
import { segmentSpans } from '@/lib/layers'
import { baseLayer, beatsOf, columnLayers, spanName, stretchName, type Cell, type Columns } from '@/lib/streamChart'
import { orderedStreams } from '@/lib/streams'
import { selectBoxes } from './actions'
import { goInside } from './view'
import type { Layer, StrataDocument } from '@/types/strata'

const ROW_H = 20
const DOUBLE_MS = 400

interface Heading {
  cell: Cell
  text: string
}
interface HeadingRow {
  key: string
  name: string
  cells: Heading[]
}

/** A layer's spans and the unnamed stretches between them, so every column has a heading to click. */
function layerRow(doc: StrataDocument, layer: Layer): HeadingRow {
  const cells: Heading[] = []
  let at = 0
  for (const s of segmentSpans(layer)) {
    if (s.startTime > at + 0.05) cells.push({ cell: [at, s.startTime], text: '' })
    cells.push({ cell: [s.startTime, s.endTime], text: spanName(doc, s) })
    at = Math.max(at, s.endTime)
  }
  if (doc.duration > at + 0.05) cells.push({ cell: [at, doc.duration], text: '' })
  return { key: layer.id, name: layer.label || 'Untitled', cells }
}

/** The bar each column starts in: "94", or "94.2" from its second beat on. */
function barRow(doc: StrataDocument, columns: Columns): HeadingRow {
  const beats = beatsOf(doc)
  let i = 0
  const cells = columns.lines.slice(0, -1).map((from, n): Heading => {
    while (i + 1 < beats.length && beats[i + 1].time <= from + 0.03) i++
    const b = beats[i]
    // Before the first bar line there is no bar to name.
    const text = !b || b.time > from + 0.03 ? '' : b.beat === 1 ? String(b.bar) : `${b.bar}.${b.beat}`
    return { cell: [from, columns.lines[n + 1]], text }
  })
  return { key: 'bars', name: 'Bar', cells }
}

function headingRows(doc: StrataDocument, columns: Columns | null): HeadingRow[] {
  const base = baseLayer(doc)
  const rows = base ? [layerRow(doc, base)] : []
  if (beatsOf(doc).length) return columns ? [...rows, barRow(doc, columns)] : rows
  if (!base) return rows
  const layers = columnLayers(doc)
  const current = columns?.kind === 'layer' && columns.layerId !== base.id ? layers.find((l) => l.id === columns.layerId) : undefined
  // Coarsest first, so the layer after the base is the next finer one.
  const under = current ?? layers[layers.findIndex((l) => l.id === base.id) + 1]
  return under ? [...rows, layerRow(doc, under)] : rows
}

export function ChartHeader({ doc, columns, headerWidth }: { doc: StrataDocument; columns: Columns | null; headerWidth: number }) {
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const viewportWidth = useUIStore((s) => s.viewportWidth)
  const range = useUIStore((s) => s.streamRange)
  const rows = useMemo(() => headingRows(doc, columns), [doc, columns])
  const last = useRef<{ at: number; cell: Cell } | null>(null)
  if (!rows.length) return null
  const pps = computePps(zoom)

  const pick = (e: React.MouseEvent, cell: Cell) => {
    const streams = orderedStreams(doc).filter((l) => l.visibility).map((l) => l.id)
    if (!streams.length) return
    // The first click's column, not the one now under the pointer: the first
    // can open the Inspector, which moves the columns.
    const before = last.current
    last.current = null
    if (before && !e.shiftKey && performance.now() - before.at < DOUBLE_MS) return goInside(before.cell[0], before.cell[1])
    const ui = useUIStore.getState()
    const lead = ui.streamLayerId && streams.includes(ui.streamLayerId) ? ui.streamLayerId : streams[0]
    if (e.shiftKey && range) return selectBoxes(ui.streamLayerIds.length ? ui.streamLayerIds : streams, lead, Math.min(range.from, cell[0]), Math.max(range.to, cell[1]), columns)
    last.current = { at: performance.now(), cell }
    selectBoxes(streams, lead, cell[0], cell[1], columns)
  }

  return (
    <div className="flex w-full flex-col border-b" style={{ borderColor: 'var(--ruler)' }}>
      {rows.map((row, i) => (
        <div key={row.key} className="flex w-full" style={{ height: ROW_H }} aria-label={`Columns from ${row.name}`}>
          {/* The row's name, drawn by CSS from data-name, so it isn't a second copy of the name in the page's text. */}
          <div className="shrink-0 truncate border-r pl-2 text-[11px] leading-5 before:content-[attr(data-name)]" style={{ width: headerWidth, color: 'var(--ink-muted)', borderColor: 'var(--hairline)' }} data-name={row.name} title={row.name} />
          <div className="relative min-w-0 flex-1 overflow-hidden">
            {row.cells.map(({ cell: [from, to], text }) => {
              const left = from * pps - scrollOffset
              const width = (to - from) * pps
              if (left + width < 0 || left > viewportWidth) return null
              const on = !!range && from >= range.from - 1e-3 && to <= range.to + 1e-3
              // A long section's name stays in view while the timeline is scrolled into it.
              const inset = Math.max(0, Math.min(width - 40, -left))
              const full = text && row.key !== 'bars' ? text : stretchName(doc, from, to)
              return (
                <button
                  key={from}
                  type="button"
                  data-column-heading={text}
                  className="absolute top-0 truncate border-l text-left text-[11px] tabular-nums hover:bg-accent"
                  style={{ left, width, height: ROW_H, lineHeight: `${ROW_H}px`, paddingLeft: 4 + inset, borderColor: 'var(--ink-faint)', color: i ? 'var(--ink-muted)' : 'var(--ink-primary)', background: on ? 'var(--guide-faint)' : undefined, fontWeight: on ? 600 : undefined }}
                  aria-label={`${full}, in every stream`}
                  title={`${full}, ${formatClock(from)}–${formatClock(to)}. Click to select it in every stream; double-click to go inside.`}
                  // The chart keeps the keyboard, so Enter goes inside rather than pressing this again.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => pick(e, [from, to])}
                >
                  {width >= 14 ? text : ''}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
