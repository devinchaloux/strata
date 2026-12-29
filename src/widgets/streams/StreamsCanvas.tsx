/**
 * StreamsCanvas — the chart's rows on the timeline, and every pointer gesture
 * on them (widgets/streams.md §5; docs/decisions.md, "Streams Is a Chart You
 * Fill In"):
 *
 * - A click on a box, one stream in one column, selects it, and a silent one
 *   starts to sound. A drag takes in more, across streams too; Shift-click
 *   stretches the selection to a box, and Ctrl+click adds or drops a stream,
 *   next to the others or not. A double-click goes inside a box.
 * - An edge, where a stream comes in, goes out or changes, drags freely. It
 *   catches on a column's line only when it is right beside it (Alt: never).
 *   Holding still closes in on it until one pixel is 10 ms, and letting go
 *   zooms back out. An edge that several selected streams share moves in all
 *   of them, and Shift pulls two touching sections apart.
 * - Alt-drag marks a stretch anywhere, with no columns; Shift+Alt-drag moves a
 *   whole strand.
 *
 * With nothing to divide the track by, a drag selects the time it crosses and
 * a click selects a section. What is then done to the selection is the keys',
 * the quick picker's and the menus' business (./actions.ts).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { computePps, scrollableWidth } from '@/lib/timeline'
import { formatTime } from '@/lib/youtube'
import { KEY } from '@/lib/platform'
import { Playhead } from '@/components/Playhead'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu'
import { baseLayer, cellBeside, cellOf, offLine, sameKind, type Cell, type Columns } from '@/lib/streamChart'
import { edgeAfter, edgesAt, moveEdges, reach, sectionsCrossed, setBlockLevel, type StreamBlock } from '@/lib/streamBlock'
import { blockSteps, findStreamSpan, moments, snapToMoment, stepName, updateStreamSpan } from '@/lib/streams'
import { moveStrand, rampStart, sectionAt, strandOf, withRamp } from '@/lib/streamSections'
import { streamEnds } from '@/lib/streamPaint'
import { segmentSpans } from '@/lib/layers'
import { SELECT_BLUE } from '@/lib/palette'
import { clearSelection, copyToSameKind, groupSelection, holds, isSilent, mergeSelection, middleStep, ramp, selectBoxes, selectedBlock, setProminence, splitAt, targetSections, toggleBox } from './actions'
import { closeInOn, goInside, isCoarse } from './view'
import { PICKER_H, QuickPicker } from './QuickPicker'
import { StreamsFigure, type EdgeHit } from './figure'
import { STREAM_ADD_H, STREAM_ROW_GAP, sectionCaption, sectionPattern, type StreamsRow } from './theme'
import type { StrataDocument, StreamSpan, StreamsLayer } from '@/types/strata'

/** How close, in pixels, a time selected or moved without columns comes to a moment before it lands on it. */
const SNAP_PX = 6
/** An edge is meant to be placed freely, so a line catches it only from right beside it, and closer still once zoomed in. */
const EDGE_SNAP_PX = 4
const EDGE_SNAP_FINE_PX = 2
/** How far the pointer moves before a press is a drag, not a click. */
const DRAG_PX = 3
/** How long an edge is held still before the chart closes in on it, and how long it stays close after letting go. */
const HOLD_MS = 450
const RETURN_MS = 700
const DOUBLE_MS = 400

type Drag =
  // A press in the rows until it is a click or a drag. `first` is the press that made Streams the widget being edited.
  | { kind: 'press'; layerId: string; t: number; x0: number; y0: number; first: boolean; mods: { shift: boolean; toggle: boolean; alt: boolean } }
  // The selection growing from where the drag began to the pointer.
  | { kind: 'select'; fromLayer: string; toLayer: string; from: number; t: number; extend: boolean }
  // An edge, in every stream it moves in. `columns` are the ones it was taken hold of among, since closing in changes them.
  | { kind: 'edge'; hit: EdgeHit; layerIds: string[]; t: number; x0: number; moved: boolean; apart: boolean; columns: Columns | null }
  | { kind: 'ramp'; spanId: string; t: number }
  // Alt-drag: a stretch marked freehand.
  | { kind: 'draw'; layerId: string; from: number; t: number }
  // Shift+Alt-drag: a strand moves. `grab` is where in the section the pointer took hold; `start` is where the section would begin.
  | { kind: 'move'; spanId: string; grab: number; start: number }

type StreamRow = Extract<StreamsRow, { kind: 'stream' }>

/** The box an edge belongs to: the one its section fills there, not one it only reaches a little way into. */
function boxOfEdge(columns: Columns, s: StreamSpan, t: number): Cell {
  const isEnd = Math.abs(s.endTime - t) < 2e-3
  const cell = cellOf(columns, isEnd ? t - 2e-3 : t + 2e-3)
  const inside = Math.min(cell[1], s.endTime) - Math.max(cell[0], s.startTime)
  const further = isEnd ? s.startTime < cell[0] - 1e-3 : s.endTime > cell[1] + 1e-3
  return (further && inside < (cell[1] - cell[0]) / 2 && cellBeside(columns, cell[0], cell[1], isEnd ? -1 : 1)) || cell
}

const toMs = (t: number) => Math.round(t * 1000) / 1000

export function StreamsCanvas({ doc, rows, height, reading, columns }: { doc: StrataDocument; rows: StreamsRow[]; height: number; reading: boolean; columns: Columns | null }) {
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const viewportWidth = useUIStore((s) => s.viewportWidth)
  const selectedIds = useUIStore((s) => s.streamSpanIds)
  const selectedLayers = useUIStore((s) => s.streamLayerIds)
  const range = useUIStore((s) => s.streamRange)
  const edge = useUIStore((s) => s.streamEdge)
  const active = useUIStore((s) => s.activeWidget === 'streams') && !reading
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [hoverCell, setHoverCell] = useState<{ layerId: string; cell: Cell } | null>(null)
  const pps = computePps(zoom)
  const width = Math.max(scrollableWidth(doc.duration, zoom), viewportWidth)
  const steps = blockSteps(doc).prominence
  // Where the last click landed, for Shift-click and for telling a double-click.
  const anchor = useRef<{ layerId: string; cell: Cell } | null>(null)
  const tapped = useRef<{ at: number; x: number; y: number; layerId: string; cell: Cell; filled: StrataDocument | null } | null>(null)
  // Closing in on a held edge: the wait before it, where the pointer rests and last was, and the way back.
  const close = useRef<{ hold?: number; leave?: number; restX: number; last: { x: number; t: number }; back: (() => void) | null }>({ restX: 0, last: { x: 0, t: 0 }, back: null })
  useEffect(() => {
    const c = close.current
    return () => {
      window.clearTimeout(c.hold)
      window.clearTimeout(c.leave)
    }
  }, [])

  const streamRows = useMemo(() => rows.filter((r): r is StreamRow => r.kind === 'stream'), [rows])
  const layersBetween = useCallback(
    (a: string, b: string): string[] => {
      const order = streamRows.map((r) => r.layer.id)
      const [i, j] = [order.indexOf(a), order.indexOf(b)]
      return i < 0 || j < 0 ? [b] : order.slice(Math.min(i, j), Math.max(i, j) + 1)
    },
    [streamRows],
  )

  /** The boxes a drag covers: whole columns, or the time crossed without any; with Shift, stretched from what was selected. */
  const covered = useCallback(
    (g: Extract<Drag, { kind: 'select' }>): StreamBlock => {
      let [from, to] = columns ? [cellOf(columns, Math.min(g.from, g.t))[0], cellOf(columns, Math.max(g.from, g.t))[1]] : [Math.min(g.from, g.t), Math.max(g.from, g.t)]
      let layerIds = layersBetween(g.fromLayer, g.toLayer)
      if (g.extend && range && selectedLayers.length) {
        ;[from, to] = [Math.min(from, range.from), Math.max(to, range.to)]
        const at = streamRows.flatMap((r, i) => (layerIds.includes(r.layer.id) || selectedLayers.includes(r.layer.id) ? [i] : []))
        layerIds = streamRows.slice(Math.min(...at), Math.max(...at) + 1).map((r) => r.layer.id)
      }
      return { layerIds, from, to, cuts: columns ? [] : undefined }
    },
    [columns, layersBetween, range, selectedLayers, streamRows],
  )

  // The boxes to draw: the ones a press or a drag is making, or the ones selected.
  const block = useMemo((): StreamBlock | null => {
    if (reading) return null
    if (drag?.kind === 'select') return covered(drag)
    if (drag?.kind === 'press' && columns && !drag.mods.shift && !drag.mods.toggle && !drag.mods.alt) {
      const [from, to] = cellOf(columns, drag.t)
      return { layerIds: [drag.layerId], from, to, cuts: [] }
    }
    return range ? { layerIds: selectedLayers, from: range.from, to: range.to, cuts: range.cuts } : null
  }, [reading, drag, covered, columns, range, selectedLayers])

  /** A stretch marked freehand, at the middle step. */
  const drawn = useCallback((d: StrataDocument, g: Extract<Drag, { kind: 'draw' }>) => setBlockLevel(d, { layerIds: [g.layerId], from: Math.min(g.from, g.t), to: Math.max(g.from, g.t) }, middleStep(blockSteps(d).prominence)), [])

  // While dragging, draw the document as it would be after the drop.
  const shown = useMemo(() => {
    const d =
      drag?.kind === 'edge' && drag.moved ? moveEdges(doc, drag.layerIds, drag.hit.t, drag.t, drag.apart)
      : drag?.kind === 'move' ? moveStrand(doc, drag.spanId, drag.start)
      : drag?.kind === 'ramp' ? updateStreamSpan(doc, drag.spanId, (s) => withRamp(s, drag.t))
      : drag?.kind === 'draw' ? drawn(doc, drag)
      : doc
    if (d === doc) return { doc, rows }
    const byId = new Map(d.layers.map((l) => [l.id, l]))
    return { doc: d, rows: rows.map((r) => (r.kind === 'stream' ? { ...r, layer: (byId.get(r.layer.id) as StreamsLayer | undefined) ?? r.layer } : r)) }
  }, [doc, rows, drag, drawn])

  // The edge in hand, or the one last picked, and where it is now.
  const held = useMemo(() => {
    if (!active) return null
    if (drag?.kind === 'edge') return { layerIds: drag.layerIds, lead: drag.hit.layerId, t: drag.moved ? edgeAfter(doc, shown.doc, drag.hit.layerId, drag.hit.t) : drag.hit.t }
    return edge && !drag ? { layerIds: edge.layerIds, lead: edge.layerIds[0], t: edge.t } : null
  }, [active, drag, doc, shown, edge])

  // ── Where the pointer is ──

  const timeAt = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect()
    const ui = useUIStore.getState()
    return rect ? Math.max(0, Math.min(doc.duration, (clientX - rect.left + ui.scrollOffset) / computePps(ui.zoom))) : 0
  }
  const rowAt = (clientY: number): StreamRow | null => {
    const rect = ref.current?.getBoundingClientRect()
    const y = rect ? clientY - rect.top : -1
    // The hairline between two rows belongs to the one above it.
    return streamRows.find((r) => y >= r.y && y < r.y + r.h + 2) ?? null
  }
  /** A time without columns, on a moment when it is near one. */
  const landed = (t: number, exceptId?: string) => snapToMoment(t, columns ? [...columns.lines, ...streamEnds(doc, exceptId)] : moments(doc, exceptId), SNAP_PX / pps)

  // ── Clicks ──

  const seekTo = (t: number) => {
    const ui = useUIStore.getState()
    const x = t * computePps(ui.zoom) - ui.scrollOffset
    // Paused, the playhead goes where the box starts, so pressing play starts
    // there; not when that would scroll the chart away from the click.
    if (ui.playbackState !== 'playing' && x >= 0 && x <= ui.viewportWidth) ui.requestSeek(t)
  }

  const click = (d: Extract<Drag, { kind: 'press' }>, e: React.PointerEvent) => {
    const { layerId, mods } = d
    const cell = columns ? cellOf(columns, d.t) : null
    const last = tapped.current
    tapped.current = null
    if (mods.alt) return
    if (mods.toggle) {
      if (cell) anchor.current = { layerId, cell }
      return toggleBox(layerId, cell, columns)
    }
    if (!columns || !cell) {
      const layer = streamRows.find((r) => r.layer.id === layerId)?.layer
      const s = layer && sectionAt(layer, d.t)
      if (!s) return useUIStore.getState().selectStream(layerId, null)
      selectBoxes([layerId], layerId, s.startTime, s.endTime, null)
      return seekTo(s.startTime)
    }
    if (mods.shift && range) {
      const from = anchor.current ?? { layerId: selectedLayers[0] ?? layerId, cell: [range.from, range.to] as Cell }
      return selectBoxes(layersBetween(from.layerId, layerId), from.layerId, Math.min(from.cell[0], cell[0]), Math.max(from.cell[1], cell[1]), columns)
    }
    // The second click of two is told by where the pointer is, not by the box
    // under it: the first can open the Inspector, which moves the boxes.
    if (last && performance.now() - last.at < DOUBLE_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 6) {
      const store = useDocumentStore.getState()
      // Going in isn't a wish to fill the box, so the first click's fill goes.
      if (last.filled && store.document === last.filled) useDocumentStore.temporal.getState().undo()
      return goInside(last.cell[0], last.cell[1])
    }
    anchor.current = { layerId, cell }
    selectBoxes([layerId], layerId, cell[0], cell[1], columns)
    let filled: StrataDocument | null = null
    // The click that starts editing Streams only selects.
    if (!d.first && isSilent(doc, { layerIds: [layerId], from: cell[0], to: cell[1], cuts: [] })) {
      setProminence(middleStep(steps))
      filled = useDocumentStore.getState().document
    }
    tapped.current = { at: performance.now(), x: e.clientX, y: e.clientY, layerId, cell, filled }
    seekTo(cell[0])
  }

  // ── Starting a gesture ──

  // The canvas keeps the pointer: what it was pressed on can be redrawn while it drags.
  const keepPointer = (e: React.PointerEvent) => ref.current?.setPointerCapture?.(e.pointerId)

  const onRowPointerDown = (e: React.PointerEvent) => {
    if (reading || e.button !== 0) return
    const row = rowAt(e.clientY)
    if (!row) return
    keepPointer(e)
    setHoverCell(null)
    setDrag({ kind: 'press', layerId: row.layer.id, t: timeAt(e.clientX), x0: e.clientX, y0: e.clientY, first: !active, mods: { shift: e.shiftKey, toggle: e.metaKey || e.ctrlKey, alt: e.altKey } })
  }

  const onEdgePointerDown = (e: React.PointerEvent, hit: EdgeHit) => {
    // With a modifier held, a press here is about the box, as it is beside it.
    if (reading || e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey) return
    e.stopPropagation()
    keepPointer(e)
    setHoverCell(null)
    window.clearTimeout(close.current.leave)
    close.current.restX = e.clientX
    const own = selectedBlock()
    const layer = streamRows.find((r) => r.layer.id === hit.layerId)?.layer
    const at = own && layer && own.layerIds.includes(hit.layerId) ? reach(layer, own) : null
    const together = own && at && hit.t >= at[0] - 1e-3 && hit.t <= at[1] + 1e-3 ? edgesAt(doc, own.layerIds, hit.t) : []
    setDrag({ kind: 'edge', hit, layerIds: [hit.layerId, ...together.filter((id) => id !== hit.layerId)], t: hit.t, x0: e.clientX, moved: false, apart: e.shiftKey, columns })
  }

  const onRampPointerDown = (e: React.PointerEvent, span: StreamSpan) => {
    if (reading || e.button !== 0) return
    e.stopPropagation()
    keepPointer(e)
    setDrag({ kind: 'ramp', spanId: span.id, t: rampStart(span) ?? span.startTime })
  }

  // ── Moving ──

  /** An edge that rests while it is dragged closes in, once per drag. */
  const waitToCloseIn = (clientX: number) => {
    const c = close.current
    window.clearTimeout(c.hold)
    c.restX = clientX
    if (c.back || !isCoarse(useUIStore.getState().zoom)) return
    c.hold = window.setTimeout(() => {
      const rect = ref.current?.getBoundingClientRect()
      // Where the pointer is by now: a small drift doesn't start the wait again, but it counts.
      if (rect) c.back = closeInOn(c.last.t, c.last.x - rect.left)
    }, HOLD_MS)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) {
      // Over a silent box, light it: a click there makes it sound.
      const row = active && columns ? rowAt(e.clientY) : null
      if (!row || !columns) return hoverCell && setHoverCell(null)
      const cell = cellOf(columns, timeAt(e.clientX))
      if (!isSilent(doc, { layerIds: [row.layer.id], from: cell[0], to: cell[1], cuts: [] })) return hoverCell && setHoverCell(null)
      if (hoverCell?.layerId !== row.layer.id || hoverCell.cell[0] !== cell[0] || hoverCell.cell[1] !== cell[1]) setHoverCell({ layerId: row.layer.id, cell })
      return
    }
    const t = timeAt(e.clientX)
    if (drag.kind === 'press') {
      const row = rowAt(e.clientY)
      const elsewhere = !!row && row.layer.id !== drag.layerId
      if (!elsewhere && Math.abs(e.clientX - drag.x0) < DRAG_PX) return
      if (drag.mods.alt) {
        const layer = streamRows.find((r) => r.layer.id === drag.layerId)?.layer
        const s = drag.mods.shift && layer ? sectionAt(layer, drag.t) : undefined
        if (s) return setDrag({ kind: 'move', spanId: s.id, grab: drag.t - s.startTime, start: s.startTime })
        return setDrag({ kind: 'draw', layerId: drag.layerId, from: toMs(drag.t), t: toMs(t) })
      }
      // A finger drags the diagram sideways, and taps to select.
      if (e.pointerType === 'touch' || drag.mods.toggle) return
      // Within its own box a press is still a click, however unsteady.
      if (columns && !elsewhere && cellOf(columns, drag.t)[0] === cellOf(columns, t)[0]) return
      return setDrag({ kind: 'select', fromLayer: drag.layerId, toLayer: row?.layer.id ?? drag.layerId, from: columns ? drag.t : landed(drag.t), t: columns ? t : landed(t), extend: drag.mods.shift })
    }
    if (drag.kind === 'select') return setDrag({ ...drag, t: columns ? t : landed(t), toLayer: rowAt(e.clientY)?.layer.id ?? drag.toLayer })
    if (drag.kind === 'edge') {
      if (!drag.moved && Math.abs(e.clientX - drag.x0) < DRAG_PX) return
      const line = columns ? columns.lines.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a)) : null
      const catches = close.current.back ? EDGE_SNAP_FINE_PX : EDGE_SNAP_PX
      const to = line !== null && !e.altKey && Math.abs(line - t) * pps < catches ? line : toMs(t)
      close.current.last = { x: e.clientX, t: to }
      if (!drag.moved || Math.abs(e.clientX - close.current.restX) > 4) waitToCloseIn(e.clientX)
      return setDrag({ ...drag, moved: true, t: to, apart: e.shiftKey })
    }
    if (drag.kind === 'move') {
      // The strand keeps its length; whichever of its ends is nearer a line lands on it.
      const strand = strandOf(doc, drag.spanId)
      const hit = findStreamSpan(doc, drag.spanId)
      if (!hit || !strand.length) return
      const lead = hit.span.startTime - strand[0].startTime
      const len = strand[strand.length - 1].endTime - strand[0].startTime
      const raw = t - drag.grab - lead
      const options = [landed(raw, strand[0].id), landed(raw + len, strand[strand.length - 1].id) - len].filter((x) => x !== raw)
      const s0 = options.length ? options.reduce((a, c) => (Math.abs(c - raw) < Math.abs(a - raw) ? c : a)) : raw
      return setDrag({ ...drag, start: s0 + lead })
    }
    if (drag.kind === 'ramp') {
      const hit = findStreamSpan(doc, drag.spanId)
      if (hit) setDrag({ ...drag, t: Math.max(hit.span.startTime, Math.min(hit.span.endTime - 0.05, e.altKey ? toMs(t) : landed(t, drag.spanId))) })
      return
    }
    setDrag({ ...drag, t: toMs(t) })
  }

  /** An edge let go of: moved, picked for ← and →, and its box selected if it wasn't. */
  const dropEdge = (d: Extract<Drag, { kind: 'edge' }>) => {
    const c = close.current
    window.clearTimeout(c.hold)
    if (c.back) {
      const back = c.back
      c.leave = window.setTimeout(() => {
        c.back = null
        back()
      }, RETURN_MS)
    }
    if (d.moved) applyStreams((doc0) => moveEdges(doc0, d.layerIds, d.hit.t, d.t, d.apart))
    const after = useDocumentStore.getState().document ?? doc
    const t = d.moved ? edgeAfter(doc, after, d.hit.layerId, d.hit.t) : d.hit.t
    const own = selectedBlock()
    // An edge of something selected leaves the selection as it is, however far it went.
    const selected = own && own.layerIds.includes(d.hit.layerId) && sectionsCrossed(after, { ...own, layerIds: [d.hit.layerId] }).some((s) => Math.abs(s.startTime - t) < 2e-3 || Math.abs(s.endTime - t) < 2e-3)
    const s = findStreamSpan(after, d.hit.spanId)?.span
    if (!selected && s) {
      const [from, to] = d.columns ? boxOfEdge(d.columns, s, t) : [s.startTime, s.endTime]
      selectBoxes([d.hit.layerId], d.hit.layerId, from, to, d.columns)
    }
    useUIStore.getState().setStreamEdge({ t, layerIds: d.layerIds })
  }

  const onPointerUp = (e: React.PointerEvent) => {
    if (!drag) return
    const d = drag
    setDrag(null)
    if (d.kind === 'press') return click(d, e)
    if (d.kind === 'edge') return dropEdge(d)
    if (d.kind === 'ramp') return applyStreams((doc0) => updateStreamSpan(doc0, d.spanId, (s) => withRamp(s, d.t)))
    if (d.kind === 'select') {
      const b = covered(d)
      if (b.to - b.from < 0.05) return
      if (columns && !d.extend) anchor.current = { layerId: d.fromLayer, cell: cellOf(columns, d.from) }
      return selectBoxes(b.layerIds, d.fromLayer, b.from, b.to, columns)
    }
    if (d.kind === 'move') {
      applyStreams((doc0) => moveStrand(doc0, d.spanId, d.start))
      const hit = findStreamSpan(useDocumentStore.getState().document ?? doc, d.spanId)
      return hit && selectBoxes([hit.layer.id], hit.layer.id, hit.span.startTime, hit.span.endTime, null)
    }
    if (Math.abs(d.t - d.from) * pps < DRAG_PX) return
    applyStreams((doc0) => drawn(doc0, d))
    selectBoxes([d.layerId], d.layerId, Math.min(d.from, d.t), Math.max(d.from, d.t), null)
    if (edgesAt(useDocumentStore.getState().document ?? doc, [d.layerId], d.t).length) useUIStore.getState().setStreamEdge({ t: d.t, layerIds: [d.layerId] })
  }

  const onPointerCancel = () => {
    window.clearTimeout(close.current.hold)
    close.current.back?.()
    close.current.back = null
    setDrag(null)
  }

  /** Right-click is about what is selected; on another box, it selects that one first. */
  const onContextMenu = (e: React.MouseEvent) => {
    const row = rowAt(e.clientY)
    const t = timeAt(e.clientX)
    if (range && row && selectedLayers.includes(row.layer.id) && t >= range.from && t <= range.to) return
    const s = row && sectionAt(row.layer, t)
    const cell = columns ? cellOf(columns, t) : s ? ([s.startTime, s.endTime] as Cell) : null
    // Nothing here to act on: no menu, not an empty one.
    if (!row || !cell) return e.preventDefault()
    selectBoxes([row.layer.id], row.layer.id, cell[0], cell[1], columns)
  }

  // ── Drawing ──

  const inView = (t: number) => t * pps >= scrollOffset - 1 && t * pps <= scrollOffset + viewportWidth + 1
  // Among bars or beats, the sections' lines are the stronger ones.
  const strong = useMemo(() => {
    const base = columns && (columns.kind !== 'layer' || columns.layerId !== baseLayer(doc)?.id) ? baseLayer(doc) : null
    return new Set(base ? segmentSpans(base).flatMap((s) => [s.startTime, s.endTime]) : [])
  }, [columns, doc])
  const bandRows = block ? streamRows.filter((r) => block.layerIds.includes(r.layer.id)) : []
  // Streams added one by one can leave one out between them, so each run of neighbors gets its own outline.
  const bandRuns = bandRows.reduce<StreamRow[][]>((runs, r) => {
    const last = runs[runs.length - 1]
    if (last && streamRows.indexOf(r) === streamRows.indexOf(last[last.length - 1]) + 1) last.push(r)
    else runs.push([r])
    return runs
  }, [])
  // Sections selected without a box (by a tap, or from the commentary) are outlined themselves.
  const loose = useMemo(() => (reading || block ? [] : streamRows.flatMap((r) => r.layer.data.spans.filter((s) => selectedIds.includes(s.id)).map((s) => ({ r, s })))), [reading, block, streamRows, selectedIds])
  const grips = useCallback(
    (layerId: string): [number, number] | null => {
      if (!active || drag?.kind === 'press' || drag?.kind === 'select') return null
      if (block) {
        const layer = block.layerIds.includes(layerId) && streamRows.find((r) => r.layer.id === layerId)?.layer
        return layer ? reach(layer, block) : null
      }
      const own = loose.filter((x) => x.r.layer.id === layerId).map((x) => x.s)
      return own.length ? [Math.min(...own.map((s) => s.startTime)), Math.max(...own.map((s) => s.endTime))] : null
    },
    [active, drag, block, streamRows, loose],
  )

  const heldRows = held ? streamRows.filter((r) => held.layerIds.includes(r.layer.id)) : []
  const heldRow = held && streamRows.find((r) => r.layer.id === held.lead)
  const pickerRow = block ? bandRows[bandRows.length - 1] : loose[loose.length - 1]?.r
  const pickerFrom = block?.from ?? Math.min(...loose.map((x) => x.s.startTime))
  const pickerTo = block?.to ?? Math.max(...loose.map((x) => x.s.endTime))
  const pickerShows = active && !drag && !edge && !!pickerRow && pickerTo * pps > scrollOffset && pickerFrom * pps < scrollOffset + viewportWidth

  return (
    <div className="relative min-w-0 flex-1" style={{ height: reading ? height : height + STREAM_ADD_H }}>
      <ContextMenu>
        <ContextMenuTrigger asChild disabled={reading}>
          <div
            ref={ref}
            data-streams-chart
            className="relative w-full overflow-hidden"
            style={{ height, cursor: active ? (columns ? 'cell' : 'crosshair') : undefined }}
            onPointerDown={onRowPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            onPointerLeave={() => setHoverCell(null)}
            onContextMenu={onContextMenu}
          >
            <svg style={{ position: 'absolute', top: 0, left: -scrollOffset, width, height, display: 'block' }}>
              {!reading &&
                streamRows.map((r) => <line key={`row-${r.layer.id}`} x1={0} x2="100%" y1={r.y + r.h + 1.5} y2={r.y + r.h + 1.5} stroke="var(--hairline)" strokeOpacity={0.6} pointerEvents="none" />)}
              {!reading &&
                columns?.lines.slice(1, -1).filter(inView).map((t) => (
                  <line key={t} x1={t * pps} x2={t * pps} y1={0} y2={height} stroke={strong.has(t) ? 'var(--ink-faint)' : 'var(--hairline)'} pointerEvents="none" data-column-line />
                ))}
              {/* The silent box a click would fill. */}
              {hoverCell &&
                streamRows.filter((r) => r.layer.id === hoverCell.layerId).map((r) => (
                  <rect key="hover-cell" x={hoverCell.cell[0] * pps} y={r.y + 1} width={(hoverCell.cell[1] - hoverCell.cell[0]) * pps} height={r.h - 1} fill="var(--ink-primary)" fillOpacity={0.06} pointerEvents="none" data-hover-cell />
                ))}
              <StreamsFigure
                rows={shown.rows}
                pps={pps}
                idPrefix="streams-edit"
                caption={(s) => sectionCaption(shown.doc, s)}
                pattern={(s) => sectionPattern(shown.doc, s)}
                grips={grips}
                onEdgePointerDown={active ? onEdgePointerDown : undefined}
                onRampPointerDown={onRampPointerDown}
                hairline="var(--hairline)"
                ink="var(--ink-primary)"
                accent={SELECT_BLUE}
                canvas="var(--canvas)"
              />
              {bandRuns.map((run) => (
                <rect
                  key={`outline-${run[0].layer.id}`}
                  x={block!.from * pps}
                  y={run[0].y + 0.5}
                  width={(block!.to - block!.from) * pps}
                  height={run[run.length - 1].y + run[run.length - 1].h - run[0].y}
                  fill={SELECT_BLUE}
                  fillOpacity={0.08}
                  stroke={SELECT_BLUE}
                  strokeWidth={1.5}
                  pointerEvents="none"
                  data-selection
                />
              ))}
              {loose.map(({ r, s }) => (
                <rect key={`loose-${s.id}`} x={s.startTime * pps} y={r.y + 0.5} width={(s.endTime - s.startTime) * pps} height={r.h} fill={SELECT_BLUE} fillOpacity={0.08} stroke={SELECT_BLUE} strokeWidth={1.5} pointerEvents="none" data-selection />
              ))}
              {held &&
                heldRows.map((r) => (
                  <g key={`held-${r.layer.id}`} pointerEvents="none" data-held-edge>
                    <line x1={held.t * pps} x2={held.t * pps} y1={r.y} y2={r.y + r.h} stroke={SELECT_BLUE} strokeWidth={2} />
                    <rect x={held.t * pps - 4} y={r.mid - 10} width={8} height={20} rx={4} fill={SELECT_BLUE} stroke="var(--canvas)" />
                  </g>
                ))}
            </svg>
            <Playhead height={height} />
          </div>
        </ContextMenuTrigger>
        <SelectionMenu doc={doc} columns={columns} />
      </ContextMenu>
      {pickerShows && <QuickPicker doc={doc} block={block} from={pickerFrom * pps - scrollOffset} to={pickerTo * pps - scrollOffset} y={pickerRow.y + pickerRow.h + STREAM_ROW_GAP} bottom={height + STREAM_ADD_H - PICKER_H} width={viewportWidth} />}
      {held && heldRow && (
        <EdgeReadout
          text={`${formatTime(held.t)}${offLine(doc, held.t) && `, ${offLine(doc, held.t)}`}${drag?.kind === 'edge' && drag.moved && isCoarse(zoom) ? '. Hold still to zoom in' : ''}`}
          x={held.t * pps - scrollOffset}
          y={heldRow.y + heldRow.h + 4}
          width={viewportWidth}
        />
      )}
    </div>
  )
}

/** Where the edge in hand is, to the millisecond, and how far that is from the bar. */
function EdgeReadout({ text, x, y, width }: { text: string; x: number; y: number; width: number }) {
  if (x < 0 || x > width) return null
  // About 6 px a letter: near enough to keep it inside the chart without measuring.
  const half = (text.length * 6 + 16) / 2
  return (
    <div role="status" data-edge-readout className="pointer-events-none absolute z-20 -translate-x-1/2 whitespace-nowrap rounded px-2 py-0.5 text-[12px] tabular-nums" style={{ left: Math.max(half, Math.min(width - half, x)), top: y, background: 'var(--ink-primary)', color: 'var(--canvas)' }}>
      {text}
    </div>
  )
}

/** The selection's right-click menu: everything that can be done to it, with its keys. */
function SelectionMenu({ doc, columns }: { doc: StrataDocument; columns: Columns | null }) {
  const range = useUIStore((s) => s.streamRange)
  const layerIds = useUIStore((s) => s.streamLayerIds)
  const steps = blockSteps(doc).prominence
  // The playhead as the menu opened: it keeps moving while a menu is read.
  const [now] = useState(() => useUIStore.getState().currentTime)
  if (!range) return null
  const block: StreamBlock = { layerIds, from: range.from, to: range.to, cuts: range.cuts }
  const sections = targetSections(doc, block, [])
  const lines = columns ? columns.lines.filter((t) => t >= range.from - 1e-3 && t <= range.to + 1e-3) : []
  const same = sameKind(doc, range.from, range.to)
  const mergeable = layerIds.some((id) => sectionsCrossed(doc, { ...block, layerIds: [id] }).length > 1)
  const item = (name: string, onSelect: () => void, keys?: string, disabled = false) => (
    <ContextMenuItem key={name} disabled={disabled} onClick={onSelect}>
      <span className="flex w-full items-center justify-between gap-4">
        <span>{name}</span>
        {keys && <kbd className="text-[11px] text-muted-foreground">{keys}</kbd>}
      </span>
    </ContextMenuItem>
  )
  const ask = (which: 'playing' | 'role') => () => useUIStore.getState().setStreamPickerRequest(which)
  return (
    <ContextMenuContent onClick={(e) => e.stopPropagation()}>
      {/* Loudest at the top, as a fader reads. */}
      {Array.from({ length: steps }, (_, i) => item(stepName('prominence', i, steps), () => setProminence(i), i < 9 ? String(i + 1) : undefined)).reverse()}
      {item('Silent', clearSelection, '0', !sections.length)}
      <ContextMenuSeparator />
      {item('Steady', () => ramp(null), undefined, !sections.length)}
      {item('Grows', () => ramp('up'), 'R')}
      {item('Fades', () => ramp('down'), 'Shift+R')}
      <ContextMenuSeparator />
      {same && item(`Copy to ${same.label}`, copyToSameKind)}
      {item('Go inside', () => goInside(range.from, range.to), 'Enter')}
      <ContextMenuSeparator />
      {item('Playing', ask('playing'), undefined, !sections.length)}
      {item('Role', ask('role'), undefined, !sections.length)}
      <ContextMenuSeparator />
      {item('Split at the playhead', () => splitAt([now]), 'S', !sections.some((s) => holds(s, now)))}
      {columns && item(`Split at ${columns.kind === 'layer' ? `“${columns.name}” lines` : columns.name.toLowerCase()}`, () => splitAt(lines), undefined, !sections.some((s) => lines.some((t) => holds(s, t))))}
      {item('Merge', mergeSelection, `${KEY}J`, !mergeable)}
      {item('Group the streams', groupSelection, `${KEY}G`, layerIds.length < 2)}
    </ContextMenuContent>
  )
}
