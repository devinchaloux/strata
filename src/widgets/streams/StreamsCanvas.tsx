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
 * - A drag across the rows selects a block of time across streams, from guide
 *   line to guide line (docs/decisions.md, "Drag Selects, Then You Act"),
 *   blank or not. Shift-drag stretches the block. What to do with it is the
 *   tools' and the keys' business (./actions.ts).
 * - A section's edge drags; an edge two sections share moves for both, Alt
 *   moves one alone. A section's ramp starts at a handle that drags.
 * - Right-click: on a section, Split, Merge, Prominence, Playing, Role, Ramp,
 *   Leave short, Delete; on a block, what the tools do to it.
 *
 * Streams' own: with guides, a click in silence switches the stream on in
 * that cell (docs/decisions.md, "Streams Start as a Grid"). Alt-drag works
 * freehand, off the guides' cells: in silence it draws a section, and on a
 * section it moves the whole strand.
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { computePps, scrollableWidth } from '@/lib/timeline'
import { formatClock } from '@/lib/youtube'
import { Playhead } from '@/components/Playhead'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuTrigger } from '@/components/ui/context-menu'
import { cellAt, cellsBetween, fillStream, guideInside, guideLines, splitStreamSpan, streamEnds } from '@/lib/streamPaint'
import { sectionsInside, stretchLabel } from '@/lib/streamBlock'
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
import { mergeSections, moveStrand, rampStart, removeSections, sectionLevel, setLevels, strandOf, withRamp } from '@/lib/streamSections'
import { SELECT_BLUE } from '@/lib/palette'
import { clearSelection, ramp, setProminence, splitAt } from './actions'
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
  // A press in the rows, on a section or in silence, until it is a click or a drag. `first` is the press that made Streams the widget being edited.
  | { kind: 'press'; layerId: string; spanId: string | null; t: number; x0: number; first: boolean; mods: { shift: boolean; toggle: boolean; alt: boolean } }
  // Alt-drag on a section: its strand moves. `grab` is where in the section the pointer took hold; `start` is where the section would begin.
  | { kind: 'move'; spanId: string; grab: number; start: number }
  // A drag across the rows: the block of time from where it began to the pointer, in every stream from the first row to the one under the pointer.
  | { kind: 'select'; fromLayer: string; toLayer: string; from: number; t: number; extend: boolean }
  | { kind: 'ramp'; spanId: string; t: number }
  // Alt-drag in silence: a section drawn freehand.
  | { kind: 'draw'; layerId: string; from: number; t: number }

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
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [nearMenu, setNearMenu] = useState<{ spanId: string; end: 'start' | 'end'; moment: number; x: number; y: number } | null>(null)
  // What the right-click menu is about: a section, and the time pointed at, or the block.
  const [menu, setMenu] = useState<{ spanId: string; t: number } | 'block' | null>(null)
  const pps = computePps(zoom)
  const width = Math.max(scrollableWidth(doc.duration, zoom), viewportWidth)
  const steps = blockSteps(doc).prominence

  const guideTimes = useMemo(() => guideLines(doc, guideIds), [doc, guideIds])
  const showGuides = guidesOn && !reading
  /**
   * The grid (docs/decisions.md, "Streams Start as a Grid"): with guides, a
   * stream's row is cut into cells at the guide lines. A click in silence
   * switches a cell on, and a drag selects whole cells.
   */
  const gridOn = active && guidesOn && guideTimes.length > 0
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

  /** The streams a drag covers: from the row it began in to the row under the pointer, as drawn. */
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

  /** The block a selecting drag covers, whole cells with guides on; with Shift, stretched from the block already there. */
  const blockOf = useCallback(
    (g: Extract<Drag, { kind: 'select' }>) => {
      let [from, to] = gridOn ? cellsBetween(guideTimes, g.from, g.t, doc.duration) : [Math.min(g.from, g.t), Math.max(g.from, g.t)]
      let layerIds = layersBetween(g.fromLayer, g.toLayer)
      if (g.extend && range) {
        from = Math.min(from, range.from)
        to = Math.max(to, range.to)
        const order = rows.flatMap((r) => (r.kind === 'stream' ? [r.layer.id] : []))
        const at = [...layerIds, ...selectedLayers].map((id) => order.indexOf(id)).filter((i) => i >= 0)
        layerIds = order.slice(Math.min(...at), Math.max(...at) + 1)
      }
      return { layerIds, from, to }
    },
    [gridOn, guideTimes, doc.duration, layersBetween, range, rows, selectedLayers],
  )
  // The block to draw: the one a drag is making, or the one selected.
  const block = useMemo(
    () => (reading ? null : drag?.kind === 'select' ? blockOf(drag) : range ? { layerIds: selectedLayers, from: range.from, to: range.to } : null),
    [reading, drag, blockOf, range, selectedLayers],
  )

  // While dragging, draw the document as it would be after the drop.
  const shown = useMemo(() => {
    if (!drag || drag.kind === 'select' || drag.kind === 'press') return { doc, rows }
    let d = doc
    if (drag.kind === 'end') d = moveStreamEnd(doc, drag.spanId, drag.end, drag.t)
    else if (drag.kind === 'edge') d = moveSharedEdge(doc, drag.leftId, drag.rightId, drag.t)
    else if (drag.kind === 'move') d = moveStrand(doc, drag.spanId, drag.start)
    else if (drag.kind === 'ramp') d = updateStreamSpan(doc, drag.spanId, (s) => withRamp(s, drag.t))
    else {
      const made = addStreamSpan(doc, drag.layerId, drag.from, drag.t)
      if (made) d = made.doc
    }
    // Same rows and places; each stream as it would be. A row the drop would
    // open (an overlap) appears when it lands.
    const byId = new Map(d.layers.map((l) => [l.id, l]))
    return { doc: d, rows: rows.map((r) => (r.kind === 'stream' ? { ...r, layer: (byId.get(r.layer.id) as StreamsLayer | undefined) ?? r.layer } : r)) }
  }, [doc, rows, drag])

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

  const selected = useMemo(
    () => new Set(reading ? [] : drag?.kind === 'select' && block ? sectionsInside(doc, block).map((s) => s.id) : selectedIds),
    [reading, selectedIds, drag, block, doc],
  )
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

  const clickOn = (d: Extract<Drag, { kind: 'press' }>) => {
    const hit = d.spanId ? findStreamSpan(doc, d.spanId) : null
    if (hit) clickSection(hit.layer.id, hit.span, d.mods)
  }

  /**
   * A click in silence. With a block selected it lets go of the block, as a
   * click away does on Segments, so a stray click adds nothing (Shift
   * stretches the block instead). Otherwise the grid switches the cell on.
   */
  const clickSilence = (d: Extract<Drag, { kind: 'press' }>) => {
    const ui = useUIStore.getState()
    if (ui.streamRange && d.mods.shift && gridOn) {
      const b = blockOf({ kind: 'select', fromLayer: d.layerId, toLayer: d.layerId, from: d.t, t: d.t, extend: true })
      return ui.selectStreamBlock({ from: b.from, to: b.to, label: stretchLabel(doc, b.from, b.to, guideIds) }, b.layerIds, d.layerId)
    }
    const letGo = !!ui.streamRange
    ui.selectStream(d.layerId, null)
    // The click that starts editing Streams only does that.
    if (letGo || d.first || !gridOn) return
    const [a, b] = cellAt(guideTimes, d.t, doc.duration)
    applyStreams((doc0) => fillStream(doc0, d.layerId, a, b, blockSteps(doc0).prominence))
  }

  // ── Starting a gesture ──

  const press = (e: React.PointerEvent, layerId: string, spanId: string | null) => {
    setHoverCell(null)
    setDrag({ kind: 'press', layerId, spanId, t: timeAt(e.clientX), x0: e.clientX, first: !active, mods: { shift: e.shiftKey, toggle: e.metaKey || e.ctrlKey, alt: e.altKey } })
  }

  const onSectionPointerDown = (e: React.PointerEvent, layerId: string, span: StreamSpan, part: SectionPart) => {
    if (reading || e.button !== 0) return
    e.stopPropagation()
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    if (part === 'body') return press(e, layerId, span.id)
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
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    press(e, row.layer.id, null)
  }

  // ── Moving ──

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag) {
      // Over silence in the grid, light the cell a click would switch on. With
      // a block selected a click only lets go of it, so nothing lights.
      if (!gridOn || range) return hoverCell && setHoverCell(null)
      const row = rowAt(e.clientY)
      const t = timeAt(e.clientX)
      const over = row?.layer.data.spans.some((sp) => sp.startTime <= t && sp.endTime > t)
      if (!row || over) return hoverCell && setHoverCell(null)
      const [a, b] = cellAt(guideTimes, t, doc.duration)
      if (!hoverCell || hoverCell.layerId !== row.layer.id || hoverCell.a !== a) setHoverCell({ layerId: row.layer.id, a, b })
      return
    }
    if (drag.kind === 'press') {
      const row = rowAt(e.clientY)
      if (Math.abs(e.clientX - drag.x0) < DRAG_PX && (!row || row.layer.id === drag.layerId)) return
      if (drag.mods.alt) {
        const hit = drag.spanId ? findStreamSpan(doc, drag.spanId) : null
        if (hit) return setDrag({ kind: 'move', spanId: hit.span.id, grab: drag.t - hit.span.startTime, start: hit.span.startTime })
        return setDrag({ kind: 'draw', layerId: drag.layerId, from: snapped(drag.t, false), t: snapped(timeAt(e.clientX), false) })
      }
      const from = gridOn ? drag.t : snapped(drag.t, false)
      return setDrag({ kind: 'select', fromLayer: drag.layerId, toLayer: row?.layer.id ?? drag.layerId, from, t: gridOn ? timeAt(e.clientX) : snapped(timeAt(e.clientX), false), extend: drag.mods.shift })
    }
    if (drag.kind === 'select') return setDrag({ ...drag, t: gridOn ? timeAt(e.clientX) : snapped(timeAt(e.clientX), false), toLayer: rowAt(e.clientY)?.layer.id ?? drag.toLayer })
    if (drag.kind === 'move') {
      // The strand keeps its length; whichever of its ends lands nearer a moment snaps to it.
      const strand = strandOf(doc, drag.spanId)
      const hit = findStreamSpan(doc, drag.spanId)
      if (!hit || !strand.length) return
      const lead = hit.span.startTime - strand[0].startTime
      const len = strand[strand.length - 1].endTime - strand[0].startTime
      const raw = timeAt(e.clientX) - drag.grab - lead
      const byStart = snapped(raw, false, strand[0].id)
      const byEnd = snapped(raw + len, false, strand[strand.length - 1].id) - len
      const options = [byStart, byEnd].filter((x) => x !== raw)
      const s0 = options.length ? options.reduce((a, c) => (Math.abs(c - raw) < Math.abs(a - raw) ? c : a)) : raw
      return setDrag({ ...drag, start: s0 + lead })
    }
    if (drag.kind === 'edge') return setDrag({ ...drag, t: snapped(timeAt(e.clientX), e.altKey, drag.leftId) })
    if (drag.kind === 'ramp') {
      // Snaps to the guides (a bar, a phrase), as the ramp often starts on one.
      const hit = findStreamSpan(doc, drag.spanId)
      if (!hit) return
      const t = snapped(timeAt(e.clientX), e.altKey, drag.spanId)
      return setDrag({ ...drag, t: Math.max(hit.span.startTime, Math.min(hit.span.endTime - 0.05, t)) })
    }
    const t = drag.kind === 'end' ? snapped(timeAt(e.clientX), e.altKey, drag.spanId) : snapped(timeAt(e.clientX), false)
    setDrag({ ...drag, t })
  }

  const onPointerUp = () => {
    if (!drag) return
    const d = drag
    setDrag(null)
    if (d.kind === 'end') return applyStreams((doc0) => moveStreamEnd(doc0, d.spanId, d.end, d.t))
    if (d.kind === 'edge') return applyStreams((doc0) => moveSharedEdge(doc0, d.leftId, d.rightId, d.t))
    if (d.kind === 'ramp') return applyStreams((doc0) => updateStreamSpan(doc0, d.spanId, (s) => withRamp(s, d.t)))
    if (d.kind === 'select') {
      const b = blockOf(d)
      if (b.to - b.from < 0.05) return
      return useUIStore.getState().selectStreamBlock({ from: b.from, to: b.to, label: stretchLabel(doc, b.from, b.to, guideIds) }, b.layerIds, d.fromLayer)
    }
    if (d.kind === 'press') return d.spanId ? clickOn(d) : clickSilence(d)
    if (d.kind === 'move') {
      const hit = findStreamSpan(doc, d.spanId)
      if (hit && !useUIStore.getState().streamSpanIds.includes(d.spanId)) useUIStore.getState().selectStream(hit.layer.id, d.spanId)
      return applyStreams((doc0) => moveStrand(doc0, d.spanId, d.start))
    }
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
    const ui = useUIStore.getState()
    const t = timeAt(e.clientX)
    // Inside the block, the menu is about the block, blank or not.
    const row = rowAt(e.clientY)
    if (range && row && selectedLayers.includes(row.layer.id) && t >= range.from && t <= range.to) return setMenu('block')
    if (!id) {
      // Nothing here to act on: no menu, not an empty one.
      e.preventDefault()
      return setMenu(null)
    }
    setMenu({ spanId: id, t })
    const hit = findStreamSpan(doc, id)
    // Right-click on an unselected section selects it, so the menu is about it;
    // on a selected one it keeps the selection, so it acts on all of them.
    if (hit && !ui.streamSpanIds.includes(id)) ui.selectStream(hit.layer.id, id)
  }

  const streamRows = rows.filter((r): r is Extract<StreamsRow, { kind: 'stream' }> => r.kind === 'stream')
  const bandRows = block ? streamRows.filter((r) => block.layerIds.includes(r.layer.id)) : []
  // Streams picked by name can leave one out between them, so each run of neighbours gets its own outline.
  const bandRuns = bandRows.reduce<Array<typeof bandRows>>((runs, r) => {
    const last = runs[runs.length - 1]
    if (last && streamRows.indexOf(r) === streamRows.indexOf(last[last.length - 1]) + 1) last.push(r)
    else runs.push([r])
    return runs
  }, [])

  return (
    <ContextMenu onOpenChange={(open) => !open && setMenu(null)}>
      <ContextMenuTrigger asChild disabled={reading}>
        <div
          ref={ref}
          className="relative min-w-0 flex-1 overflow-hidden"
          style={{ height, cursor: active ? (gridOn ? 'cell' : 'crosshair') : undefined }}
          onPointerDown={onRowPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => setDrag(null)}
          onPointerLeave={() => setHoverCell(null)}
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
            <StreamsFigure
              rows={shown.rows}
              pps={pps}
              idPrefix="streams-edit"
              selected={selected}
              marks={marks}
              caption={(s) => sectionCaption(shown.doc, s)}
              pattern={(s) => sectionPattern(shown.doc, s)}
              bodyCursor="pointer"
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
            {/* The block, drawn over the sections as Segments draws a selecting drag. */}
            {block &&
              bandRows.map((r) => (
                <rect key={`band-${r.layer.id}`} x={block.from * pps} y={r.y} width={(block.to - block.from) * pps} height={r.h} fill={SELECT_BLUE} fillOpacity={0.12} pointerEvents="none" data-range-band />
              ))}
            {bandRuns.map((run) => (
              <rect
                key={`outline-${run[0].layer.id}`}
                x={block!.from * pps}
                y={run[0].y}
                width={(block!.to - block!.from) * pps}
                height={run[run.length - 1].y + run[run.length - 1].h - run[0].y}
                fill="none"
                stroke={SELECT_BLUE}
                strokeWidth={1.5}
                strokeDasharray={drag?.kind === 'select' ? '3 2' : undefined}
                pointerEvents="none"
              />
            ))}
          </svg>
          <Playhead height={height} />
          {nearMenu && <NearMenu menu={nearMenu} onClose={() => setNearMenu(null)} />}
        </div>
      </ContextMenuTrigger>
      {menu === 'block' && <BlockMenu steps={steps} lines={(showGuides ? guideTimes : []).filter((t) => range && t >= range.from && t <= range.to)} />}
      {menu && menu !== 'block' && <SectionMenu doc={doc} spanId={menu.spanId} steps={steps} lines={showGuides ? guideTimes : []} at={menu.t} />}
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

/** The block's right-click menu: what the tools in the bar do to it, blank or not. */
function BlockMenu({ steps, lines }: { steps: number; lines: number[] }) {
  return (
    <ContextMenuContent onClick={(e) => e.stopPropagation()}>
      <ContextMenuLabel className="text-[11px] font-normal text-muted-foreground">Prominence</ContextMenuLabel>
      {Array.from({ length: steps }, (_, i) => (
        <ContextMenuItem key={i} onClick={() => setProminence(i)}>
          <span className="flex w-full items-center justify-between gap-4">
            <span>{stepName('prominence', i, steps)}</span>
            {i < 9 && <kbd className="text-[11px] text-muted-foreground">{i + 1}</kbd>}
          </span>
        </ContextMenuItem>
      ))}
      <ContextMenuSeparator />
      <ContextMenuItem onClick={() => ramp((s) => s.startTime, 'Ramped the selection')}>Ramp across it</ContextMenuItem>
      <ContextMenuItem onClick={() => ramp(() => null, 'No ramp')}>No ramp</ContextMenuItem>
      <ContextMenuItem disabled={!lines.length} onClick={() => splitAt(lines)}>
        Split at every guide line
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onClick={clearSelection}>
        <span className="flex w-full items-center justify-between gap-4">
          <span>Clear</span>
          <kbd className="text-[11px] text-muted-foreground">Del</kbd>
        </span>
      </ContextMenuItem>
    </ContextMenuContent>
  )
}

/**
 * A section's right-click menu, as a Segments span's is. With several
 * selected, it acts on all of them: Merge (when they touch, one after
 * another), Prominence, Playing, Role and Delete.
 */
function SectionMenu({ doc, spanId, steps, lines, at }: { doc: StrataDocument; spanId: string; steps: number; lines: number[]; at: number }) {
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
  // The guide line nearest where the menu was opened, inside the section.
  const guideLine = lines.length ? guideInside(lines, span, at) : null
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
          {guideLine !== null && (
            <ContextMenuItem
              onClick={() => {
                applyStreams((d) => splitStreamSpan(d, span.id, [guideLine]).doc)
                toast(`Split at ${formatClock(guideLine)}`)
              }}
            >
              Split at the guide line here ({formatClock(guideLine)})
            </ContextMenuItem>
          )}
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

