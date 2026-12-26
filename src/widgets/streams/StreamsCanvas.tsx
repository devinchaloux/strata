/**
 * StreamsCanvas — the streams' rows on the timeline, and every pointer
 * gesture on them (widgets/streams.md §5; docs/decisions.md, "Streams Are
 * Made of Sections"). Where Streams and Segments do the same thing, they do
 * it the same way:
 *
 * - A click on a section selects it (paused, the playhead goes to its
 *   start); a double-click plays from there. Shift-click selects a run of
 *   sections in the same stream, or adds a section in another; ⌘ / Ctrl-click
 *   adds or takes one away.
 * - A section's edge drags; an edge two sections share moves for both, Alt
 *   moves one alone. The body drags the whole strand. A selected section's
 *   ramp starts at a handle that drags.
 * - Right-click: Split, Merge, Prominence, Playing, Role, Ramp, Leave short,
 *   Delete.
 *
 * Streams' own: the first pass is a grid (docs/decisions.md, "Streams Start
 * as a Grid"). With guides, a click or drag in silence switches streams on,
 * cell by cell and down across rows; a click on a section selects it, and a
 * drag that starts on one selects every section it crosses, down across rows
 * too (Shift adds them). Without guides, a drag draws a section freely and a
 * section's body drags its strand. The tools (a prominence brush, the eraser,
 * Split where I click) each change the pointer while on.
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { computePps, scrollableWidth } from '@/lib/timeline'
import { formatClock } from '@/lib/youtube'
import { Playhead } from '@/components/Playhead'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu'
import { cellAt, cellsBetween, clearStream, fillStream, guideInside, guideLines, splitStreamSpan, streamEnds } from '@/lib/streamPaint'
import {
  addStreamSpan,
  blockSteps,
  findStreamSpan,
  fromStep,
  isAttached,
  moments,
  moveSharedEdge,
  moveStreamEnd,
  nearMoment,
  snapToMoment,
  stepName,
  toStep,
  touchingSpan,
  updateStreamSpan,
} from '@/lib/streams'
import { mergeSections, moveStrand, paintLevel, rampStart, removeSections, sectionLevel, setLevels, strandOf, withRamp } from '@/lib/streamSections'
import { StreamsFigure, type SectionPart, type SpanMark } from './figure'
import { sectionCaption, sectionPattern, type StreamsRow } from './theme'
import type { StrataDocument, StreamSpan, StreamsLayer } from '@/types/strata'

const SNAP_PX = 6
/** With Guides on there are far fewer lines to land on, so they reach further. */
export const GUIDE_SNAP_PX = 12
/** How far the pointer moves before a press on a section is a drag, not a click. */
const DRAG_PX = 3

type Drag =
  | { kind: 'end'; spanId: string; end: 'start' | 'end'; t: number }
  // The edge two touching sections share, moving for both, as a Segments boundary does.
  | { kind: 'edge'; leftId: string; rightId: string; t: number }
  // A press on a section's body: a click selects it; a drag selects the sections it crosses (the grid) or, with no guides, moves its strand.
  // `grab` is where in the section the pointer took hold, `t0` the time there; `start` is where the section would begin.
  | { kind: 'move'; spanId: string; layerId: string; grab: number; t0: number; start: number; from: number; x0: number; moved: boolean; mods: { shift: boolean; toggle: boolean } }
  // The grid: cells from where it began to where the pointer is, in every stream from the first row to the one under the pointer, switched on or off.
  | { kind: 'grid'; fromLayer: string; toLayer: string; from: number; t: number; how: 'on' | 'off' }
  // Selecting: every section between where it began and the pointer, in the rows it covers, added to `keep`.
  | { kind: 'select'; fromLayer: string; toLayer: string; from: number; t: number; keep: string[] }
  | { kind: 'ramp'; spanId: string; t: number }
  | { kind: 'draw'; layerId: string; from: number; t: number }
  // Painting a level by section: cells from where it began to where the pointer is. From silence it fills the gaps too.
  | { kind: 'paint'; layerId: string; from: number; t: number; fill: boolean }

/** The pointer for each tool, so it always shows which one is on. */
const TOOL_CURSOR = { value: 'crosshair', erase: 'cell', split: 'col-resize' } as const

export function StreamsCanvas({ doc, rows, height, reading }: { doc: StrataDocument; rows: StreamsRow[]; height: number; reading: boolean }) {
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const viewportWidth = useUIStore((s) => s.viewportWidth)
  const selectedIds = useUIStore((s) => s.streamSpanIds)
  const selectedLayers = useUIStore((s) => s.streamLayerIds)
  const range = useUIStore((s) => s.streamRange)
  const active = useUIStore((s) => s.activeWidget === 'streams') && !reading
  const guidesOn = useUIStore((s) => s.streamGuides)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const paint = useUIStore((s) => s.streamPaint)
  const paintStep = useUIStore((s) => s.streamPaintStep)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  // In split mode, the guide line a click would cut at, under the pointer.
  const [splitAt, setSplitAt] = useState<number | null>(null)
  const [nearMenu, setNearMenu] = useState<{ spanId: string; end: 'start' | 'end'; moment: number; x: number; y: number } | null>(null)
  // The section the right-click menu is about.
  const [menuId, setMenuId] = useState<string | null>(null)
  const pps = computePps(zoom)
  const width = Math.max(scrollableWidth(doc.duration, zoom), viewportWidth)
  const steps = blockSteps(doc).prominence

  const guideTimes = useMemo(() => guideLines(doc, guideIds), [doc, guideIds])
  const showGuides = guidesOn && !reading
  // The eraser works without guides too; the brush and Split need them.
  const painting = active && paint !== null && (paint === 'erase' || guideTimes.length > 0)
  /**
   * The grid (docs/decisions.md, "Streams Start as a Grid"): with guides, a
   * stream's row is cut into cells at the guide lines, and the first pass is
   * whether each stream sounds in each cell. A click or drag in silence
   * switches cells on, down across rows too; a click or drag on sections
   * selects them for shaping. Taking sound away is the eraser's job.
   */
  const gridOn = active && guidesOn && guideTimes.length > 0 && paint === null
  // The empty cell under the pointer, lit so the rows read as a grid.
  const [hoverCell, setHoverCell] = useState<{ layerId: string; a: number; b: number } | null>(null)
  /**
   * What ends line up with: with Guides on, the guide lines and other
   * streams' ends, so a bar line nearby doesn't win over the section the
   * analyst meant; with Guides off, every moment.
   */
  const targetsFor = useCallback(
    (d: StrataDocument, exceptId?: string) => (showGuides && guideTimes.length ? [...guideTimes, ...streamEnds(d, exceptId)] : moments(d, exceptId)),
    [showGuides, guideTimes],
  )

  /** The document as a paint drag would leave it. */
  const paintResult = useCallback(
    (d: StrataDocument, p: Extract<Drag, { kind: 'paint' }>): StrataDocument => {
      const [a, b] = cellsBetween(guideTimes, p.from, p.t, d.duration)
      const steps = blockSteps(d).prominence
      return paintLevel(p.fill ? fillStream(d, p.layerId, a, b, steps) : d, p.layerId, a, b, fromStep(paintStep, steps))
    },
    [guideTimes, paintStep],
  )

  /** The streams a grid drag covers: from the row it began in to the row under the pointer, as drawn. */
  const layersBetween = useCallback(
    (fromLayer: string, toLayer: string): string[] => {
      const order = rows.filter((r): r is Extract<StreamsRow, { kind: 'stream' }> => r.kind === 'stream').map((r) => r.layer.id)
      const i = order.indexOf(fromLayer)
      const j = order.indexOf(toLayer)
      if (i < 0 || j < 0) return [fromLayer]
      return order.slice(Math.min(i, j), Math.max(i, j) + 1)
    },
    [rows],
  )

  /** The document as a grid drag would leave it: the cells crossed, on or off, in each stream it covers. */
  const gridResult = useCallback(
    (d: StrataDocument, g: Extract<Drag, { kind: 'grid' }>): StrataDocument => {
      // With no guides, the eraser takes exactly what it crossed.
      const [a, b] = showGuides && guideTimes.length ? cellsBetween(guideTimes, g.from, g.t, d.duration) : [Math.min(g.from, g.t), Math.max(g.from, g.t)]
      return layersBetween(g.fromLayer, g.toLayer).reduce((acc, id) => (g.how === 'on' ? fillStream(acc, id, a, b, blockSteps(acc).prominence) : clearStream(acc, id, a, b)), d)
    },
    [guideTimes, layersBetween, showGuides],
  )

  /** The sections a selecting drag has crossed, the one it began on last, so the Inspector leads with it. */
  const selectResult = useCallback(
    (g: Extract<Drag, { kind: 'select' }>): string[] => {
      const [a, b] = [Math.min(g.from, g.t), Math.max(g.from, g.t)]
      const layers = layersBetween(g.fromLayer, g.toLayer)
      const crossed = rows.flatMap((r) => (r.kind === 'stream' && layers.includes(r.layer.id) ? r.layer.data.spans.filter((s) => s.startTime < b && s.endTime > a) : []))
      const first = crossed.filter((s) => s.startTime <= g.from && s.endTime >= g.from && findStreamSpan(doc, s.id)?.layer.id === g.fromLayer)
      return [...new Set([...g.keep, ...crossed.map((s) => s.id)].filter((id) => !first.some((s) => s.id === id))), ...first.map((s) => s.id)]
    },
    [doc, rows, layersBetween],
  )

  // While dragging, draw the document as it would be after the drop.
  const shown = useMemo(() => {
    if (!drag || drag.kind === 'select') return { doc, rows }
    let d = doc
    if (drag.kind === 'end') d = moveStreamEnd(doc, drag.spanId, drag.end, drag.t)
    else if (drag.kind === 'edge') d = moveSharedEdge(doc, drag.leftId, drag.rightId, drag.t)
    else if (drag.kind === 'move') d = drag.moved ? moveStrand(doc, drag.spanId, drag.start) : doc
    else if (drag.kind === 'ramp') d = updateStreamSpan(doc, drag.spanId, (s) => withRamp(s, drag.t))
    else if (drag.kind === 'paint') d = paintResult(doc, drag)
    else if (drag.kind === 'grid') d = gridResult(doc, drag)
    else {
      const made = addStreamSpan(doc, drag.layerId, drag.from, drag.t)
      if (made) d = made.doc
    }
    // Same rows and places; each stream as it would be. A row the drop would
    // open (an overlap) appears when it lands.
    const byId = new Map(d.layers.map((l) => [l.id, l]))
    return { doc: d, rows: rows.map((r) => (r.kind === 'stream' ? { ...r, layer: (byId.get(r.layer.id) as StreamsLayer | undefined) ?? r.layer } : r)) }
  }, [doc, rows, drag, paintResult, gridResult])

  // Attached dots and near misses, while editing only.
  const marks = useMemo(() => {
    if (!active) return undefined
    const out = new Map<string, SpanMark>()
    for (const row of shown.rows) {
      if (row.kind !== 'stream') continue
      for (const s of row.layer.data.spans) {
        const at = targetsFor(shown.doc, s.id)
        const attached = (['start', 'end'] as const).filter((e) => isAttached(e === 'start' ? s.startTime : s.endTime, at))
        const near = (['start', 'end'] as const)
          .filter((e) => !(e === 'start' ? s.startApart : s.endApart))
          // A shared edge is never "near a moment": its neighbour is on it.
          .filter((e) => !touchingSpan(shown.doc, s.id, e))
          .map((e) => ({ end: e, moment: nearMoment(e === 'start' ? s.startTime : s.endTime, at) }))
          .filter((n): n is { end: 'start' | 'end'; moment: number } => n.moment !== null)
        out.set(s.id, { attached, near })
      }
    }
    return out
  }, [active, shown, targetsFor])

  const selected = useMemo(() => new Set(reading ? [] : drag?.kind === 'select' ? selectResult(drag) : selectedIds), [reading, selectedIds, drag, selectResult])
  const timeAt = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect()
    return rect ? Math.max(0, Math.min(doc.duration, (clientX - rect.left + scrollOffset) / pps)) : 0
  }
  const snapped = (t: number, alt: boolean, exceptId?: string) => {
    if (alt) return t
    return snapToMoment(t, targetsFor(doc, exceptId), (showGuides && guideTimes.length ? GUIDE_SNAP_PX : SNAP_PX) / pps)
  }
  const rowAt = (clientY: number) => {
    const rect = ref.current?.getBoundingClientRect()
    const y = rect ? clientY - rect.top : -1
    const r = rows.find((x) => x.kind === 'stream' && y >= x.y && y < x.y + x.h)
    return r && r.kind === 'stream' ? r : null
  }
  const toast = (text: string, undo = false) => useUIStore.getState().showToast(text, { undo })

  // ── Selecting, as on Segments ──

  /** A click on a section: plain selects (and, paused, seeks); Shift selects a run in its stream or adds one in another; ⌘ / Ctrl toggles. */
  const clickSection = (layerId: string, span: StreamSpan, mods: { shift: boolean; toggle: boolean }) => {
    const ui = useUIStore.getState()
    if (mods.toggle) return ui.toggleStreamSpan(layerId, span.id)
    if (mods.shift && ui.streamSpanId) {
      const anchor = findStreamSpan(doc, ui.streamSpanId)
      if (anchor && anchor.layer.id === layerId) {
        const sorted = [...anchor.layer.data.spans].sort((a, b) => a.startTime - b.startTime)
        const i = sorted.findIndex((s) => s.id === anchor.span.id)
        const j = sorted.findIndex((s) => s.id === span.id)
        const run = sorted.slice(Math.min(i, j), Math.max(i, j) + 1).map((s) => s.id)
        const elsewhere = ui.streamSpanIds.filter((id) => findStreamSpan(doc, id)?.layer.id !== layerId)
        return ui.selectStreamSpans([...elsewhere, ...run.filter((id) => id !== anchor.span.id), anchor.span.id], layerId)
      }
      if (!ui.streamSpanIds.includes(span.id)) return ui.toggleStreamSpan(layerId, span.id)
      return
    }
    ui.selectStream(layerId, span.id)
    // Paused, a click also moves the playhead to the section, so pressing play
    // starts there; while playing it only selects (as on Segments).
    if (ui.playbackState !== 'playing') ui.requestSeek(span.startTime)
  }

  // ── Starting a gesture ──

  /** Start a tool's work in a stream's row at the pointer. */
  const startTool = (e: React.PointerEvent, layerId: string, span: StreamSpan | null) => {
    const t = timeAt(e.clientX)
    if (paint === 'split') {
      // Split where you click: at the guide line nearest the click, inside the section.
      if (!span) return toast('Click inside a section to split it at a guide line')
      const at = guideInside(guideTimes, span, t)
      if (at === null) return toast('No guide line inside this section')
      useUIStore.getState().selectStream(layerId, span.id)
      applyStreams((d) => splitStreamSpan(d, span.id, [at]).doc)
      return toast(`Split at ${formatClock(at)}`, true)
    }
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    if (paint === 'value') {
      setHoverCell(null)
      setDrag({ kind: 'paint', layerId, from: t, t, fill: !span })
      return
    }
    // The eraser: the cells crossed, or, with no guides, the time crossed.
    setDrag({ kind: 'grid', fromLayer: layerId, toLayer: layerId, from: t, t, how: 'off' })
  }

  const onSectionPointerDown = (e: React.PointerEvent, layerId: string, span: StreamSpan, part: SectionPart) => {
    if (reading || e.button !== 0) return
    e.stopPropagation()
    // While a tool is on, a section's body takes the tool, but its edges and
    // ramp handle still drag: an edge is never "paint here".
    if (painting && part === 'body') return startTool(e, layerId, span)
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    if (part === 'body') {
      const t = timeAt(e.clientX)
      setDrag({ kind: 'move', spanId: span.id, layerId, grab: t - span.startTime, t0: t, start: span.startTime, from: span.startTime, x0: e.clientX, moved: false, mods: { shift: e.shiftKey, toggle: e.metaKey || e.ctrlKey } })
      return
    }
    // An edge press selects nothing, as a Segments boundary's doesn't: selecting
    // would open the Inspector, which narrows the timeline under the drag.
    if (part === 'ramp') {
      setDrag({ kind: 'ramp', spanId: span.id, t: rampStart(span) ?? span.startTime })
      return
    }
    // Where another section touches this end, the edge they share moves for
    // both; Alt moves this end alone.
    const other = e.altKey ? null : touchingSpan(doc, span.id, part)
    if (other) {
      const [leftId, rightId] = part === 'end' ? [span.id, other.id] : [other.id, span.id]
      setDrag({ kind: 'edge', leftId, rightId, t: part === 'start' ? span.startTime : span.endTime })
      return
    }
    setDrag({ kind: 'end', spanId: span.id, end: part, t: part === 'start' ? span.startTime : span.endTime })
  }

  const onRowPointerDown = (e: React.PointerEvent) => {
    if (reading || e.button !== 0) return
    const row = rowAt(e.clientY)
    if (!row) return
    if (painting) return startTool(e, row.layer.id, null)
    useUIStore.getState().selectStream(row.layer.id, null)
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    // With guides, silence is a grid of cells to switch on; without, a drag draws a section freely.
    if (gridOn) {
      const t = timeAt(e.clientX)
      setHoverCell(null)
      setDrag({ kind: 'grid', fromLayer: row.layer.id, toLayer: row.layer.id, from: t, t, how: 'on' })
      return
    }
    const t = snapped(timeAt(e.clientX), e.altKey)
    setDrag({ kind: 'draw', layerId: row.layer.id, from: t, t })
  }

  // ── Moving ──

  const onPointerMove = (e: React.PointerEvent) => {
    if (painting && paint === 'split' && !drag) {
      // The section under the pointer, and its guide line nearest the pointer.
      const row = rowAt(e.clientY)
      const t = timeAt(e.clientX)
      const span = row?.layer.data.spans.find((sp) => sp.startTime <= t && sp.endTime >= t)
      setSplitAt(span ? guideInside(guideTimes, span, t) : null)
      return
    }
    if (!drag) {
      // Over silence in the grid, light the cell a click would switch on.
      if (!gridOn && !(painting && paint === 'value')) return hoverCell && setHoverCell(null)
      const row = rowAt(e.clientY)
      const t = timeAt(e.clientX)
      const over = row?.layer.data.spans.some((sp) => sp.startTime <= t && sp.endTime > t)
      if (!row || over) return hoverCell && setHoverCell(null)
      const [a, b] = cellAt(guideTimes, t, doc.duration)
      if (!hoverCell || hoverCell.layerId !== row.layer.id || hoverCell.a !== a) setHoverCell({ layerId: row.layer.id, a, b })
      return
    }
    if (drag.kind === 'paint') return setDrag({ ...drag, t: timeAt(e.clientX) })
    if (drag.kind === 'grid' || drag.kind === 'select') return setDrag({ ...drag, t: timeAt(e.clientX), toLayer: rowAt(e.clientY)?.layer.id ?? drag.toLayer })
    if (drag.kind === 'move') {
      if (!drag.moved && Math.abs(e.clientX - drag.x0) < DRAG_PX && !(gridOn && rowAt(e.clientY)?.layer.id !== drag.layerId)) return
      // In the grid, a drag from a section selects what it crosses; Shift, ⌘ or Ctrl adds to what is selected.
      if (gridOn) return setDrag({ kind: 'select', fromLayer: drag.layerId, toLayer: rowAt(e.clientY)?.layer.id ?? drag.layerId, from: drag.t0, t: timeAt(e.clientX), keep: drag.mods.shift || drag.mods.toggle ? selectedIds : [] })
      // The strand keeps its length; whichever of its ends lands nearer a moment snaps to it.
      const strand = strandOf(doc, drag.spanId)
      const hit = findStreamSpan(doc, drag.spanId)
      if (!hit || !strand.length) return
      const lead = hit.span.startTime - strand[0].startTime
      const len = strand[strand.length - 1].endTime - strand[0].startTime
      const raw = timeAt(e.clientX) - drag.grab - lead
      const byStart = snapped(raw, e.altKey, strand[0].id)
      const byEnd = snapped(raw + len, e.altKey, strand[strand.length - 1].id) - len
      const options = [byStart, byEnd].filter((x) => x !== raw)
      const s0 = options.length ? options.reduce((a, c) => (Math.abs(c - raw) < Math.abs(a - raw) ? c : a)) : raw
      return setDrag({ ...drag, moved: true, start: s0 + lead })
    }
    if (drag.kind === 'edge') return setDrag({ ...drag, t: snapped(timeAt(e.clientX), e.altKey, drag.leftId) })
    if (drag.kind === 'ramp') {
      // Snaps to the guides (a bar, a phrase), as the ramp often starts on one.
      const hit = findStreamSpan(doc, drag.spanId)
      if (!hit) return
      const t = snapped(timeAt(e.clientX), e.altKey, drag.spanId)
      return setDrag({ ...drag, t: Math.max(hit.span.startTime, Math.min(hit.span.endTime - 0.05, t)) })
    }
    const t = snapped(timeAt(e.clientX), e.altKey, drag.kind === 'end' ? drag.spanId : undefined)
    setDrag({ ...drag, t })
  }

  const onPointerUp = () => {
    if (!drag) return
    const d = drag
    setDrag(null)
    if (d.kind === 'end') return applyStreams((doc0) => moveStreamEnd(doc0, d.spanId, d.end, d.t))
    if (d.kind === 'edge') return applyStreams((doc0) => moveSharedEdge(doc0, d.leftId, d.rightId, d.t))
    if (d.kind === 'ramp') return applyStreams((doc0) => updateStreamSpan(doc0, d.spanId, (s) => withRamp(s, d.t)))
    if (d.kind === 'paint') return applyStreams((doc0) => paintResult(doc0, d))
    if (d.kind === 'select') return useUIStore.getState().selectStreamSpans(selectResult(d), d.fromLayer)
    if (d.kind === 'grid') {
      // With no guides, a click with the eraser takes the whole section.
      const clicked = d.how === 'off' && !(showGuides && guideTimes.length) && Math.abs(d.t - d.from) * pps < DRAG_PX
      const hit = clicked ? rows.flatMap((r) => (r.kind === 'stream' && r.layer.id === d.fromLayer ? r.layer.data.spans : [])).find((s) => s.startTime <= d.from && s.endTime > d.from) : null
      return applyStreams((doc0) => (clicked ? (hit ? removeSections(doc0, [hit.id]) : null) : gridResult(doc0, d)))
    }
    if (d.kind === 'move') {
      const hit = findStreamSpan(doc, d.spanId)
      if (!d.moved) {
        if (hit) clickSection(hit.layer.id, hit.span, d.mods)
        return
      }
      if (hit && !useUIStore.getState().streamSpanIds.includes(d.spanId)) useUIStore.getState().selectStream(hit.layer.id, d.spanId)
      return applyStreams((doc0) => moveStrand(doc0, d.spanId, d.start))
    }
    // A click without a drag only selects the stream.
    if (Math.abs(d.t - d.from) * pps < 4) return
    let placed: { layerId: string; spanId: string } | null = null
    applyStreams((doc0) => {
      const made = addStreamSpan(doc0, d.layerId, d.from, d.t, blockSteps(doc0).prominence)
      if (!made) return null
      placed = made
      return made.doc
    })
    const p = placed as { layerId: string; spanId: string } | null
    if (p) {
      useUIStore.getState().selectStream(p.layerId, p.spanId)
      if (p.layerId !== d.layerId) toast('It overlapped, so it went on a new row')
    }
  }

  // ── The right-click menu ──

  const onContextMenu = (e: React.MouseEvent) => {
    const id = (e.target as Element).closest('[data-section-body]')?.getAttribute('data-section-body') ?? null
    setMenuId(id)
    if (!id) return
    const ui = useUIStore.getState()
    const hit = findStreamSpan(doc, id)
    // Right-click on an unselected section selects it, so the menu is about it;
    // on a selected one it keeps the selection, so it acts on all of them.
    if (hit && !ui.streamSpanIds.includes(id)) ui.selectStream(hit.layer.id, id)
  }

  const bandRows = range ? rows.filter((r): r is Extract<StreamsRow, { kind: 'stream' }> => r.kind === 'stream' && selectedLayers.includes(r.layer.id)) : []
  const cursor = painting && paint ? TOOL_CURSOR[paint] : gridOn ? 'cell' : undefined

  return (
    <ContextMenu onOpenChange={(open) => !open && setMenuId(null)}>
      <ContextMenuTrigger asChild disabled={reading}>
        <div
          ref={ref}
          className="relative min-w-0 flex-1 overflow-hidden"
          style={{ height, cursor }}
          data-tool={painting ? paint : undefined}
          onPointerDown={onRowPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => setDrag(null)}
          onPointerLeave={() => {
            setSplitAt(null)
            setHoverCell(null)
          }}
          onContextMenu={onContextMenu}
        >
          <svg style={{ position: 'absolute', top: 0, left: -scrollOffset, width, height, display: 'block' }}>
            {showGuides &&
              guideTimes.map((t) => (
                <line key={t} x1={t * pps} x2={t * pps} y1={0} y2={height} stroke="var(--ink-faint)" strokeOpacity={0.5} strokeDasharray="2 3" pointerEvents="none" />
              ))}
            {/* The empty cell a click would switch on. */}
            {hoverCell &&
              rows.map((r) =>
                r.kind === 'stream' && r.layer.id === hoverCell.layerId ? (
                  <rect key="hover-cell" x={hoverCell.a * pps} y={r.y + 2} width={(hoverCell.b - hoverCell.a) * pps} height={r.h - 4} rx={2} fill="var(--ink-primary)" fillOpacity={0.1} stroke="var(--ink-primary)" strokeOpacity={0.45} strokeDasharray="3 3" pointerEvents="none" data-hover-cell />
                ) : null,
              )}
            {/* A stretch picked in the strip, over the selected streams. */}
            {bandRows.map((r) => (
              <rect key={`band-${r.layer.id}`} x={range!.from * pps} y={r.y} width={(range!.to - range!.from) * pps} height={r.h} fill="var(--ink-primary)" fillOpacity={0.08} stroke="var(--ink-primary)" strokeOpacity={0.4} pointerEvents="none" data-range-band />
            ))}
            {/* Split mode: the line a click here would cut at. */}
            {painting && paint === 'split' && splitAt !== null && (
              <line x1={splitAt * pps} x2={splitAt * pps} y1={0} y2={height} stroke="var(--ink-primary)" strokeWidth={2} pointerEvents="none" data-split-target />
            )}
            <StreamsFigure
              rows={shown.rows}
              pps={pps}
              idPrefix="streams-edit"
              selected={selected}
              marks={marks}
              caption={(s) => sectionCaption(shown.doc, s)}
              pattern={(s) => sectionPattern(shown.doc, s)}
              bodyCursor={painting && paint ? TOOL_CURSOR[paint] : 'pointer'}
              onSectionPointerDown={reading ? undefined : onSectionPointerDown}
              onSectionDoubleClick={(_, span) => useUIStore.getState().requestSeek(span.startTime, true)}
              onNearMiss={(e, sid, end, moment) => {
                e.stopPropagation()
                const rect = ref.current?.getBoundingClientRect()
                // Kept inside the canvas: the menu is about 170 px wide.
                if (rect) setNearMenu({ spanId: sid, end, moment, x: Math.max(0, Math.min(e.clientX - rect.left, rect.width - 170)), y: e.clientY - rect.top })
              }}
              hairline="var(--hairline)"
              ink="var(--ink-primary)"
              canvas="var(--canvas)"
            />
          </svg>
          <Playhead height={height} />
          {nearMenu && <NearMenu menu={nearMenu} onClose={() => setNearMenu(null)} />}
        </div>
      </ContextMenuTrigger>
      {menuId && <SectionMenu doc={doc} spanId={menuId} steps={steps} />}
    </ContextMenu>
  )
}

/** The amber mark's menu: move the end onto the moment, or leave it short on purpose. */
function NearMenu({ menu, onClose }: { menu: { spanId: string; end: 'start' | 'end'; moment: number; x: number; y: number }; onClose: () => void }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  return (
    <div role="menu" className="absolute z-10 flex flex-col rounded border bg-popover p-1 text-[12px] shadow-md" style={{ left: menu.x, top: menu.y + 6, borderColor: 'var(--hairline)' }} onPointerDown={(e) => e.stopPropagation()}>
      <button
        role="menuitem"
        type="button"
        className="rounded px-2 py-1 text-left hover:bg-accent"
        onClick={() => {
          applyStreams((d) => moveStreamEnd(d, menu.spanId, menu.end, menu.moment))
          onClose()
        }}
      >
        Move onto the line
      </button>
      <button
        role="menuitem"
        type="button"
        className="rounded px-2 py-1 text-left hover:bg-accent"
        onClick={() => {
          applyStreams((d) => updateStreamSpan(d, menu.spanId, (s) => ({ ...s, ...(menu.end === 'start' ? { startApart: true } : { endApart: true }) })))
          onClose()
        }}
      >
        Leave it short
      </button>
      <button role="menuitem" type="button" className="rounded px-2 py-1 text-left text-muted-foreground hover:bg-accent" onClick={onClose}>
        Cancel
      </button>
    </div>
  )
}

/**
 * A section's right-click menu, as a Segments span's is. With several
 * selected, it acts on all of them: Merge (when they touch, one after
 * another), Prominence, Playing, Role and Delete.
 */
function SectionMenu({ doc, spanId, steps }: { doc: StrataDocument; spanId: string; steps: number }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const ids = useUIStore((s) => (s.streamSpanIds.includes(spanId) ? s.streamSpanIds : [spanId]))
  const [now] = useState(() => useUIStore.getState().currentTime)
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return null
  const { span, layer } = hit
  const many = ids.length > 1
  const toast = (text: string, undo = true) => useUIStore.getState().showToast(text, { undo })
  const inside = now > span.startTime + 0.05 && now < span.endTime - 0.05
  const prev = touchingSpan(doc, span.id, 'start')
  const next = touchingSpan(doc, span.id, 'end')
  const level = toStep(sectionLevel(span), steps)
  const allAt = (i: number) => ids.every((id) => {
    const h = findStreamSpan(doc, id)
    return h && toStep(sectionLevel(h.span), steps) === i
  })
  const merge = (which: string[]) => {
    let kept: string | null = null
    applyStreams((d) => {
      const r = mergeSections(d, which)
      kept = r?.kept ?? null
      return r?.doc ?? null
    })
    if (kept) {
      useUIStore.getState().selectStream(layer.id, kept)
      toast(`Merged ${which.length} sections`)
    } else toast('These can’t merge: they must touch, one after another, in one stream, with commentary on one at most', false)
  }
  const stop = (e: React.MouseEvent) => e.stopPropagation()
  return (
    <ContextMenuContent onClick={stop}>
      {!many && (
        <>
          <ContextMenuItem
            disabled={!inside}
            onClick={() => {
              applyStreams((d) => splitStreamSpan(d, span.id, [now]).doc)
              toast(`Split at ${formatClock(now)}`)
            }}
          >
            Split at the playhead
          </ContextMenuItem>
          <ContextMenuItem disabled={!prev} onClick={() => prev && merge([prev.id, span.id])}>
            Merge with the previous
          </ContextMenuItem>
          <ContextMenuItem disabled={!next} onClick={() => next && merge([span.id, next.id])}>
            Merge with the next
          </ContextMenuItem>
        </>
      )}
      {many && <ContextMenuItem onClick={() => merge(ids)}>Merge {ids.length} sections</ContextMenuItem>}
      <ContextMenuSeparator />
      <ContextMenuLabel className="text-[11px] font-normal text-muted-foreground">Prominence</ContextMenuLabel>
      {Array.from({ length: steps }, (_, i) => (
        <ContextMenuItem key={i} onClick={() => applyStreams((d) => setLevels(d, ids, fromStep(i, steps)))}>
          <span className="flex w-full items-center justify-between gap-4">
            <span>{(many ? allAt(i) : level === i) ? '✓ ' : ''}{stepName('prominence', i, steps)}</span>
            {i < 9 && <kbd className="text-[11px] text-muted-foreground">{i + 1}</kbd>}
          </span>
        </ContextMenuItem>
      ))}
      <ContextMenuSeparator />
      <ContextMenuItem onClick={() => useUIStore.getState().setStreamPickerRequest('playing')}>Playing…</ContextMenuItem>
      <ContextMenuItem onClick={() => useUIStore.getState().setStreamPickerRequest('role')}>Role…</ContextMenuItem>
      {!many && (
        <>
          <ContextMenuSeparator />
          {rampStart(span) === null ? (
            <ContextMenuItem onClick={() => applyStreams((d) => updateStreamSpan(d, span.id, (s) => withRamp(s, inside ? now : s.startTime)))}>
              {inside ? 'Ramp from the playhead' : 'Ramp from the start'}
            </ContextMenuItem>
          ) : (
            <ContextMenuItem onClick={() => applyStreams((d) => updateStreamSpan(d, span.id, (s) => withRamp(s, null)))}>No ramp</ContextMenuItem>
          )}
          {!prev && (
            <ContextMenuItem onClick={() => applyStreams((d) => updateStreamSpan(d, span.id, (s) => ({ ...s, startApart: !s.startApart || undefined })))}>
              {span.startApart ? '✓ ' : ''}Starts short on purpose
            </ContextMenuItem>
          )}
          {!next && (
            <ContextMenuItem onClick={() => applyStreams((d) => updateStreamSpan(d, span.id, (s) => ({ ...s, endApart: !s.endApart || undefined })))}>
              {span.endApart ? '✓ ' : ''}Ends short on purpose
            </ContextMenuItem>
          )}
        </>
      )}
      <ContextMenuSeparator />
      <ContextMenuItem
        onClick={() => {
          applyStreams((d) => removeSections(d, ids))
          useUIStore.getState().selectStream(layer.id, null)
          toast(many ? `Deleted ${ids.length} sections` : 'Deleted the section')
        }}
      >
        <span className="flex w-full items-center justify-between gap-4">
          <span>{many ? `Delete ${ids.length} sections` : 'Delete'}</span>
          <kbd className="text-[11px] text-muted-foreground">Del</kbd>
        </span>
      </ContextMenuItem>
    </ContextMenuContent>
  )
}

