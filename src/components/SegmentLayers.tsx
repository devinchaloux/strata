/**
 * SegmentLayers — the stack of segmentation layers rendered above the timeline ruler.
 *
 * Interactions:
 *   Click span          → single-select
 *   Shift+click span    → range-select within layer
 *   Ctrl/Cmd+click span → toggle span in/out of selection
 *   Click empty space   → deselect all
 *   Box-drag empty space → select all spans that overlap the rectangle (within the
 *                          layer row where the drag started)
 *   Right-click span    → context menu (Split / Merge / Delete)
 *   Drag boundary handle → move the shared edge between two adjacent spans
 */

import { isDoubleTap, tappedWithFinger } from '@/lib/doubleTap'
import { memo, useCallback, useMemo, useRef, useState, useLayoutEffect } from 'react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { formatClock } from '@/lib/youtube'
import { useMerge } from '@/hooks/useMerge'
import { computePps, totalContentWidth, scrollableWidth, snapTime } from '@/lib/timeline'
import { groupUpTarget } from '@/lib/groupSpans'
import { segmentSpans } from '@/lib/layers'
import { stackHeight, shapeTopY, layerBodyHeight, layerIndexAtY, layerFonts, estimateTextWidth, layerLabelLayout, LABEL_RISE } from '@/lib/segmentShape'
import { layoutMarkerBand, BAND_TOP_GAP, BAND_ROW_HEIGHT, GLYPH_HALF, type MarkerPlacement } from '@/lib/markerBand'
import { MIN_SPAN_WIDTH, MIN_BOUNDARY_DRAG_PX } from '@/lib/spanEdit'
import { newGestureKey, withHistoryGroup } from '@/store/history'
import { gridLines, sortedSegments, barLength, beatLength } from '@/lib/beatGrid'
import { spanTypeName } from '@/lib/vocabulary'
import { QuickEntryBar } from './QuickEntryBar'
import { moveAlone } from '@/lib/linkedBoundaries'
import { nearMisses } from '@/lib/nearMisses'
import { NamedMenu } from '@/components/NamedMenu'
import { snapToActiveGrid } from '@/store/snap'
import { Playhead } from './Playhead'
import { SegmentationFigure, type SpanDecoration } from '@/widgets/segmentation/figure'
import { EDITOR_THEME } from '@/widgets/segmentation/theme'
import { safeFill } from '@/lib/palette'
import type { Layer, Span, SegmentationData, PointMarker, VocabTerm, GridSegment } from '@/types/strata'
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from '@/components/ui/context-menu'

/** The editor's theme with quick fills drawn colour-blind safe (lib/palette.ts). */
const SAFE_EDITOR_THEME = { ...EDITOR_THEME, mapFill: safeFill }

// Stable empty references, so a null document doesn't produce a new array on
// every render (which would defeat the store's identity comparison).
const EMPTY_MARKERS: PointMarker[] = []
const EMPTY_TERMS: VocabTerm[] = []

/** Screen-pixel movement before a marker pointerdown counts as a drag. */
const MARKER_DRAG_THRESHOLD_PX = 3

// Selection styling (BriFormer convention): a light grey box fills the selected
// span's rectangle with a blue outline — the blue reads even when the span
// already has a grey/colored fill. Hover is a fainter grey wash, no outline.
const SELECT_BLUE = '#2563eb'
// Normalize's preview lines: apart from the selection's blue.
const PREVIEW_AMBER = '#d97706'
const SELECT_GREY = '#64748b'


// ---------------------------------------------------------------------------
// Context menu for a single span — used by SpanShape
// ---------------------------------------------------------------------------

// One menu per layer (see LayerInteraction); Radix mounts ContextMenuContent's
// children only while it's open, so the subscriptions below (selection, merge
// eligibility) cost nothing while it's closed. The playback time is read once, when
// the menu opens, rather than subscribed to per frame.
function SpanContextMenuContent({ span, layer }: { span: Span; layer: Layer }) {
  return (
    <ContextMenuContent>
      <SpanMenuItems span={span} layer={layer} />
    </ContextMenuContent>
  )
}

/** Group into the layer above, greyed out with the reason when blocked. */
function GroupUpItem({ label, target, onSelect }: { label: string; target: { blocked: string | null }; onSelect: () => void }) {
  return (
    // stopPropagation: the click would otherwise reach the diagram, which clears
    // the selection the action has just made.
    <ContextMenuItem
      disabled={!!target.blocked}
      onClick={
        target.blocked
          ? undefined
          : (e) => {
              e.stopPropagation()
              onSelect()
            }
      }
    >
      <span className="flex flex-col">
        {label}
        {target.blocked && <span className="text-[11px]">{target.blocked}</span>}
      </span>
    </ContextMenuItem>
  )
}

function SpanMenuItems({ span, layer }: { span: Span; layer: Layer }) {
  const selectedIds = useUIStore((s) => s.selectedSpanIds)
  const selectSpan = useUIStore((s) => s.selectSpan)
  const [currentTime] = useState(() => useUIStore.getState().currentTime)
  const removeSpan = useDocumentStore((s) => s.removeSpan)
  const placeBoundary = useDocumentStore((s) => s.placeBoundary)
  const groupIntoLayerAbove = useDocumentStore((s) => s.groupIntoLayerAbove)
  const extendToEnd = useDocumentStore((s) => s.extendToEnd)
  const requestCopyPicker = useUIStore((s) => s.requestCopyPicker)
  const { eligibility, performMerge, neighborId } = useMerge()

  // Group several spans into the layer above, then select the result;
  // offered only where it cuts nothing (groupUpTarget).
  const doc = useDocumentStore.getState().document
  const upTarget = (ids: string[]) => (doc ? groupUpTarget(doc, ids) : { above: null, blocked: 'No document' })
  function groupUp(ids: string[]) {
    const id = groupIntoLayerAbove(ids)
    if (id) selectSpan(id)
  }

  const isInSelection = selectedIds.includes(span.id)
  const isMulti = isInSelection && selectedIds.length > 1

  const prevId = neighborId(span.id, 'prev')
  const nextId = neighborId(span.id, 'next')
  const canSplit = currentTime > span.startTime && currentTime < span.endTime

  function handleDelete() {
    removeSpan(layer.id, span.id)
    selectSpan(null)
    useUIStore.getState().showToast('Deleted 1 span')
  }

  if (isMulti) {
    // Multi-span: show merge (when eligible) + Delete.
    // Merge entry is absent when ineligible (spec §3.3).
    return (
      <>
        {eligibility.ok && (
          <>
            <ContextMenuItem onClick={() => performMerge()}>
              Merge {selectedIds.length} spans
            </ContextMenuItem>
          </>
        )}
        <GroupUpItem label="Group into the layer above" target={upTarget(selectedIds)} onSelect={() => groupUp(selectedIds)} />
        <ContextMenuSeparator />
        <ContextMenuItem
          onClick={handleDelete}
          className="text-destructive focus:text-destructive"
        >
          Delete
        </ContextMenuItem>
      </>
    )
  }

  // Single span: Split / Merge-with-neighbour / Delete.
  return (
    <ContextMenuContent>
      <ContextMenuItem
        disabled={!canSplit}
        onClick={
          canSplit
            ? () => {
                placeBoundary(layer.id, currentTime)
                useUIStore.getState().showToast(`Split at ${formatClock(currentTime)}`)
              }
            : undefined
        }
      >
        <span className="flex flex-col">
          Split at playhead
          {/* A greyed-out item should say why. */}
          {!canSplit && <span className="text-[11px]">Move the playhead into this span first.</span>}
        </span>
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem
        disabled={!prevId}
        onClick={prevId ? () => performMerge([prevId, span.id]) : undefined}
      >
        Merge with previous
      </ContextMenuItem>
      <ContextMenuItem
        disabled={!nextId}
        onClick={nextId ? () => performMerge([span.id, nextId]) : undefined}
      >
        Merge with next
      </ContextMenuItem>
      <ContextMenuItem
        onClick={(e) => {
          // Opens the Inspector's picker, which shows what copying to each layer
          // would do. The click mustn't reach the diagram, which would clear the
          // selection (React events bubble out of the menu's portal).
          e.stopPropagation()
          selectSpan(span.id)
          requestCopyPicker()
        }}
      >
        Copy to layer
      </ContextMenuItem>
      <ContextMenuItem onClick={() => extendToEnd(layer.id, span.id)}>Extend to the end</ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem
        onClick={handleDelete}
        className="text-destructive focus:text-destructive"
      >
        Delete
      </ContextMenuItem>
    </ContextMenuContent>
  )
}

// ---------------------------------------------------------------------------
// Focus dimming — an embed pointed at one span or stretch (lib/embed.ts)
// ---------------------------------------------------------------------------

function FocusDim({ pps, width, height }: { pps: number; width: number; height: number }) {
  const focus = useUIStore((s) => s.focusRange)
  if (!focus || pps <= 0) return null
  const x1 = focus.start * pps
  const x2 = focus.end * pps
  // As a style, not attributes: CSS variables are only reliable in styles.
  const veil = { style: { fill: 'var(--canvas)', fillOpacity: 0.6 }, pointerEvents: 'none' as const }
  return (
    <g aria-hidden>
      {x1 > 0 && <rect x={0} y={0} width={x1} height={height} {...veil} />}
      {x2 < width && <rect x={x2} y={0} width={width - x2} height={height} {...veil} />}
    </g>
  )
}

// ---------------------------------------------------------------------------
// Selection highlight — drawn inside each span by the figure
// ---------------------------------------------------------------------------

// Selection styling (BriFormer convention): a light grey box over the span with
// a blue outline, so the blue reads even on a coloured fill. Hover is a fainter
// wash. The figure draws this between the shape and its text, so text stays
// crisp. Per-span subscriptions: a span re-renders only when its own state flips.
const SelectionHighlight: SpanDecoration = ({ span, width, height }) => {
  const isSelected = useUIStore((s) => s.selectedSpanIds.includes(span.id))
  const isHovered = useUIStore((s) => s.hoveredSpanId === span.id)
  if (!isSelected && !isHovered) return null
  return (
    <rect
      x={-1}
      y={-1}
      width={width + 2}
      height={height + 2}
      rx={3}
      fill={SELECT_GREY}
      fillOpacity={isSelected ? 0.2 : 0.08}
      stroke={isSelected ? SELECT_BLUE : 'none'}
      strokeWidth={isSelected ? 1.5 : 0}
    />
  )
}

/**
 * The label of a hovered or selected span that has no room to show it,
 * drawn over everything on a small card so it can be read where it belongs.
 * Replaces the old "label hidden here" dot (docs/decisions.md, "Hidden Labels
 * Show on Hover and Selection").
 */
function HiddenLabelPeek({ layers, pps, totalWidth }: { layers: Layer[]; pps: number; totalWidth: number }) {
  const hovered = useUIStore((s) => s.hoveredSpanId)
  const selected = useUIStore((s) => s.selectedSpanIds)
  const ids = new Set(selected.length <= 3 ? [...selected] : [])
  if (hovered) ids.add(hovered)
  if (!ids.size) return null
  const peeks: JSX.Element[] = []
  layers.forEach((layer, i) => {
    if (!layer.visibility) return
    const spans = (layer.data as SegmentationData).spans.filter((s) => ids.has(s.id))
    if (!spans.length) return
    const layout = layerLabelLayout(layer, pps, totalWidth)
    const font = layerFonts(layer).label
    for (const span of spans) {
      if (!layout?.get(span.id)?.hidden) continue
      const text = (layer.spanShape === 'bar' ? span.keyArea || span.label : span.label) ?? ''
      const w = estimateTextWidth(text, font) + 10
      const h = font + 6
      const mid = ((span.startTime + span.endTime) / 2) * pps
      const x = Math.max(0, Math.min(mid - w / 2, totalWidth - w))
      const y = shapeTopY(layers, i) - LABEL_RISE - h + 3
      peeks.push(
        <g key={span.id} pointerEvents="none">
          <rect x={x} y={y} width={w} height={h} rx={3} fill="hsl(var(--card))" stroke={SELECT_BLUE} strokeWidth={1} />
          <text x={x + w / 2} y={y + h / 2 + font * 0.35} textAnchor="middle" fontSize={font} fontWeight={500} fill="var(--ink-primary)">
            {text}
          </text>
        </g>,
      )
    }
  })
  return <>{peeks}</>
}

// ---------------------------------------------------------------------------
// Interaction layer — invisible targets laid over the figure
// ---------------------------------------------------------------------------

/** Begins a boundary drag for the shared edge between two adjacent spans. */
type BoundaryDragStart = (
  layerId: string,
  leftSpanId: string,
  rightSpanId: string,
) => (e: React.PointerEvent) => void

/**
 * A span's click target: selection gestures, hover, the right-click menu and
 * the native tooltip. Covers the whole body, so open brackets are as easy to
 * click as filled ones.
 */
function SpanHitTarget({
  span,
  layer,
  pps,
  dragCommittedRef,
}: {
  span: Span
  layer: Layer
  pps: number
  /** True while a box-drag was just committed — suppresses the click that follows. */
  dragCommittedRef: React.RefObject<boolean>
}) {
  const selectSpan = useUIStore((s) => s.selectSpan)
  const toggleSpan = useUIStore((s) => s.toggleSpan)
  const setSelection = useUIStore((s) => s.setSelection)
  const hoverSpan = useUIStore((s) => s.hoverSpan)
  const spanTypes = useDocumentStore((s) => s.document?.vocabulary.spanTypes ?? EMPTY_TERMS)

  // A double-click plays from the span's start, and makes Segments the widget
  // being edited: a single click leaves Streams the one ("Tools Reach Across Widgets").
  function handleDoubleClick() {
    const ui = useUIStore.getState()
    if (!ui.readingView && ui.activeWidget === 'streams') {
      ui.setActiveWidget('segmentation')
      ui.selectSpan(span.id)
    }
    ui.requestSeek(span.startTime, true)
  }

  // Modifier-aware selection (Merge UX §1): plain click single-selects;
  // ctrl/cmd-click toggles; shift-click selects the range from the anchor.
  function handleClick(e: React.MouseEvent) {
    // A box-drag just finished; let the click bubble so the container resets.
    if (dragCommittedRef.current) return
    e.stopPropagation()
    // A double tap plays from the span's start, as a double-click does.
    if (tappedWithFinger(e) && isDoubleTap(`span:${span.id}`)) {
      handleDoubleClick()
      return
    }
    if (e.shiftKey) {
      const anchorId = useUIStore.getState().selectionAnchorId
      const sorted = [...(layer.data as SegmentationData).spans].sort((a, b) => a.startTime - b.startTime)
      const anchorIdx = sorted.findIndex((s) => s.id === anchorId)
      // No anchor, or the anchor is in another layer: treat as a plain click.
      if (anchorIdx === -1) {
        selectSpan(span.id)
        return
      }
      const clickedIdx = sorted.findIndex((s) => s.id === span.id)
      const [lo, hi] = anchorIdx < clickedIdx ? [anchorIdx, clickedIdx] : [clickedIdx, anchorIdx]
      setSelection(sorted.slice(lo, hi + 1).map((s) => s.id), anchorId)
    } else if (e.metaKey || e.ctrlKey) {
      toggleSpan(span.id)
    } else {
      selectSpan(span.id)
      // Paused, a click also moves the playhead to the span, so pressing play
      // starts there. While playing it only selects: a click to edit shouldn't
      // pull the analyst out of what they're hearing.
      if (useUIStore.getState().playbackState !== 'playing') useUIStore.getState().requestSeek(span.startTime)
    }
  }

  const x = span.startTime * pps
  const width = (span.endTime - span.startTime) * pps
  if (width <= 0) return null
  const displayLabel = layer.spanShape === 'bar' ? span.keyArea || span.label : span.label
  const titleText = [displayLabel, spanTypeName(span.type, spanTypes)].filter(Boolean).join(' · ')

  return (
    <rect
      data-span-id={span.id}
      x={x}
      y={0}
      width={width}
      height={layerBodyHeight(layer)}
      fill="transparent"
      style={{ cursor: 'pointer' }}
      onMouseEnter={() => hoverSpan(span.id)}
      onMouseLeave={() => hoverSpan(null)}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
    >
      {titleText && <title>{titleText}</title>}
    </rect>
  )
}

/**
 * One layer's targets: a click target per span, then a drag handle at each
 * shared edge (after the targets, so the handle wins at the edge). Locked
 * layers get no handles. Memoized like the figure's layers.
 */
const LayerInteraction = memo(function LayerInteraction({
  layer,
  topY,
  pps,
  onBoundaryDragStart,
  dragCommittedRef,
}: {
  layer: Layer
  topY: number
  pps: number
  onBoundaryDragStart: BoundaryDragStart
  dragCommittedRef: React.RefObject<boolean>
}) {
  // One right-click menu for the whole layer, told which span was clicked when
  // it opens. A menu per span meant hundreds of menu components re-rendering on
  // every edit of a large analysis.
  const [menuSpanId, setMenuSpanId] = useState<string | null>(null)
  // Reading view: spans still select and seek, but nothing edits.
  const reading = useUIStore((s) => s.readingView)
  if (!layer.visibility) return null
  const spans = (layer.data as SegmentationData).spans
  const bodyHeight = layerBodyHeight(layer)
  const menuSpan = menuSpanId ? spans.find((s) => s.id === menuSpanId) : undefined

  // Right-click on an unselected span selects it, so the menu reflects it; on a
  // selected span it keeps the selection, so multi-merge still works.
  function handleContextMenu(e: React.MouseEvent) {
    const id = (e.target as Element).closest('[data-span-id]')?.getAttribute('data-span-id') ?? null
    setMenuSpanId(id)
    if (id && !useUIStore.getState().selectedSpanIds.includes(id)) useUIStore.getState().selectSpan(id)
  }

  if (reading)
    return (
      <g transform={`translate(0, ${topY})`}>
        {spans.map((span) => (
          <SpanHitTarget key={span.id} span={span} layer={layer} pps={pps} dragCommittedRef={dragCommittedRef} />
        ))}
      </g>
    )

  return (
    <g transform={`translate(0, ${topY})`}>
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <g onContextMenu={handleContextMenu}>
            {spans.map((span) => (
              <SpanHitTarget key={span.id} span={span} layer={layer} pps={pps} dragCommittedRef={dragCommittedRef} />
            ))}
          </g>
        </ContextMenuTrigger>
        {menuSpan && <SpanContextMenuContent span={menuSpan} layer={layer} />}
      </ContextMenu>
      {!layer.locked &&
        spans.map((span, i) => {
          const next = spans[i + 1]
          if (!next || Math.abs(span.endTime - next.startTime) > 1e-6) return null
          return (
            <rect
              key={`bound-${span.id}`}
              x={span.endTime * pps - 3}
              y={-2}
              width={6}
              height={bodyHeight + 4}
              fill="transparent"
              style={{ cursor: 'ew-resize' }}
              onPointerDown={onBoundaryDragStart(layer.id, span.id, next.id)}
              onClick={(e) => e.stopPropagation()}
            />
          )
        })}
    </g>
  )
})

/**
 * The beat grid behind the diagram: bar lines, and beat lines once they're far
 * enough apart to read. Zoomed out, bar lines thin to every 2nd, 4th… bar. Free
 * stretches between grid segments get no lines at all.
 */
const BeatGridLines = memo(function BeatGridLines({
  grid,
  duration,
  pps,
  height,
}: {
  grid: GridSegment[] | undefined
  duration: number
  pps: number
  height: number
}) {
  const segs = sortedSegments(grid)
  if (!segs.length || pps <= 0) return null
  const minBar = Math.min(...segs.map(barLength)) * pps
  const minBeat = Math.min(...segs.map(beatLength)) * pps
  const showBeats = minBeat >= 6
  let every = 1
  while (minBar * every < 8) every *= 2
  const lines = gridLines(segs, duration, 0, duration)
  return (
    <g aria-hidden pointerEvents="none">
      {lines.map((l) =>
        l.bar !== null ? (
          (l.bar - 1) % every === 0 && (
            <line key={l.time} x1={l.time * pps} x2={l.time * pps} y1={0} y2={height} stroke="var(--ruler)" strokeOpacity={0.45} />
          )
        ) : (
          showBeats && (
            <line key={l.time} x1={l.time * pps} x2={l.time * pps} y1={0} y2={height} stroke="var(--hairline)" strokeOpacity={0.6} />
          )
        ),
      )}
    </g>
  )
})

/** A marker's target: covers its glyph and caption, for select and drag. */
function MarkerHitTarget({
  placement,
  bandTop,
  onPointerDown,
}: {
  placement: MarkerPlacement
  bandTop: number
  onPointerDown: (e: React.PointerEvent) => void
}) {
  const { marker, x, row, caption } = placement
  const left = Math.min(placement.left, x - GLYPH_HALF - 2)
  const right = Math.max(placement.right, x + GLYPH_HALF + 2)
  return (
    <rect
      x={left}
      y={bandTop + BAND_TOP_GAP}
      width={right - left}
      height={(row + 1) * BAND_ROW_HEIGHT}
      fill="transparent"
      style={{ cursor: 'ew-resize' }}
      onPointerDown={onPointerDown}
      onDoubleClick={() => useUIStore.getState().requestSeek(marker.timestamp, true)}
      // The container's click clears the selection, and a marker click bubbles
      // to it; stopping it here keeps the selection the pointerup just made.
      // A double tap plays from the marker, as a double-click does.
      onClick={(e) => {
        e.stopPropagation()
        if (tappedWithFinger(e) && isDoubleTap(`marker:${marker.id}`)) useUIStore.getState().requestSeek(marker.timestamp, true)
      }}
      role="presentation"
    >
      <title>{marker.label || caption || `Marker at ${marker.timestamp.toFixed(2)}s`}</title>
    </rect>
  )
}

// ---------------------------------------------------------------------------
// SegmentLayers
// ---------------------------------------------------------------------------

/** Box-drag state — tracked while the user drags on empty canvas space. */
interface BoxDragState {
  /** Content-space x at drag start (matches SVG coordinates). */
  startX: number
  /** Content-space x at current pointer position. */
  endX: number
  /** Container-local y at drag start. */
  startY: number
  /** Index of the layer row where the drag began. */
  layerIdx: number
  /** True once the pointer has moved more than the commit threshold. */
  committed: boolean
}

// Minimum pointer movement (px) before a pointerdown is treated as a drag
// rather than a click. Keeps accidental micro-drags from overriding clicks.
const BOX_DRAG_THRESHOLD = 4

/**
 * A small amber mark over each boundary that is near another layer's line but
 * not on it, so it won't move with it (docs/decisions.md, "Shared Moments Move
 * Together"). Its menu moves it onto the line, or lines up the whole layer;
 * or the other way, the line onto it, for a layer marked more carefully than
 * the one under it ("Lining Up Either Way").
 */
function NearMissMarks({ layers, pps, scrollOffset }: { layers: Layer[]; pps: number; scrollOffset: number }) {
  const doc = useDocumentStore((s) => s.document)
  const moveBoundaryTo = useDocumentStore((s) => s.moveBoundaryTo)
  const lineUpWith = useDocumentStore((s) => s.lineUpWith)
  const lineUpOnto = useDocumentStore((s) => s.lineUpOnto)
  const showToast = useUIStore((s) => s.showToast)
  const misses = useMemo(() => (doc ? nearMisses(doc) : []), [doc])
  if (!doc || !misses.length) return null
  const name = (id: string) => doc.layers.find((l) => l.id === id)?.label || 'Untitled'
  const count = new Map<string, number>()
  for (const m of misses) count.set(`${m.layerId}|${m.ontoLayerId}`, (count.get(`${m.layerId}|${m.ontoLayerId}`) ?? 0) + 1)
  return (
    <>
      {misses.map((m) => {
        const i = layers.findIndex((l) => l.id === m.layerId)
        if (i < 0) return null
        const x = m.time * pps - scrollOffset
        const ms = Math.round(Math.abs(m.time - m.ontoTime) * 1000)
        const side = m.time > m.ontoTime ? 'after' : 'before'
        const here = name(m.layerId)
        const onto = name(m.ontoLayerId)
        const all = count.get(`${m.layerId}|${m.ontoLayerId}`) ?? 1
        const ontoLocked = !!doc.layers.find((l) => l.id === m.ontoLayerId)?.locked
        return (
          <NamedMenu
            key={`${m.layerId}-${m.time}`}
            trigger={
              <button
                type="button"
                className="absolute z-10 h-2.5 w-2.5 -translate-x-1/2 rotate-45 rounded-[1px] border border-white"
                style={{ left: x, top: shapeTopY(layers, i) - 9, background: PREVIEW_AMBER }}
                aria-label={`${here} boundary ${ms} ms ${side} the ${onto} line`}
                title={`${ms} ms ${side} the ${onto} line. It won't move with it.`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              />
            }
            rest={`${ms} ms ${side} the ${onto} line. It won't move with that line.`}
            items={[
              {
                name: `Move onto the ${onto} line`,
                hint: `It moves ${ms} ms ${side === 'after' ? 'earlier' : 'later'}. Boundaries that share it move too.`,
                onSelect: () => {
                  if (moveBoundaryTo(m.layerId, m.time, m.ontoTime)) showToast(`Moved onto the ${onto} line`)
                  else showToast('It would squeeze a span too small. Nothing moved.', { undo: false })
                },
              },
              {
                name: `Line up ${here} with ${onto} (${all})`,
                hint: `Every ${here} boundary within half a second of a ${onto} line moves onto it.`,
                onSelect: () => {
                  const n = lineUpWith(m.layerId, m.ontoLayerId)
                  showToast(n ? `Lined up ${n} ${n === 1 ? 'boundary' : 'boundaries'} with ${onto}` : 'Nothing could move without squeezing a span.', { undo: n > 0 })
                },
              },
              // The other way: the finer layer's line comes here. Not offered
              // when that layer is locked, since it would not move.
              ...(ontoLocked
                ? []
                : [
                    {
                      name: `Move the ${onto} line here`,
                      hint: `The ${onto} line moves ${ms} ms ${side === 'after' ? 'later' : 'earlier'}, onto this ${here} boundary. Boundaries that share it move too.`,
                      onSelect: () => {
                        if (moveBoundaryTo(m.ontoLayerId, m.ontoTime, m.time)) showToast(`Moved the ${onto} line onto ${here}`)
                        else showToast('It would squeeze a span too small. Nothing moved.', { undo: false })
                      },
                    },
                    {
                      name: `Line up ${onto} with ${here} (${all})`,
                      hint: `Every ${onto} line within half a second of a ${here} boundary moves onto it.`,
                      onSelect: () => {
                        const n = lineUpOnto(m.layerId, m.ontoLayerId)
                        showToast(n ? `Lined up ${n} ${onto} ${n === 1 ? 'line' : 'lines'} with ${here}` : 'Nothing could move without squeezing a span.', { undo: n > 0 })
                      },
                    },
                  ]),
            ]}
          />
        )
      })}
    </>
  )
}

export function SegmentLayers({ layers }: { layers: Layer[] }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const viewportWidth = useUIStore((s) => s.viewportWidth)
  const clearSelection = useUIStore((s) => s.clearSelection)
  const setSelection = useUIStore((s) => s.setSelection)
  const reading = useUIStore((s) => s.readingView)
  const setAdjacentBoundary = useDocumentStore((s) => s.setAdjacentBoundary)
  const duration = useDocumentStore((s) => s.document?.duration ?? 0)

  // Marker band state. Selected via the whole document object rather than
  // `?? []` selectors, which would return a fresh array on every render.
  const doc = useDocumentStore((s) => s.document)
  const normalizePreview = useUIStore((s) => s.normalizePreview)
  const gridShown = useUIStore((s) => s.gridShown)
  const updatePointMarker = useDocumentStore((s) => s.updatePointMarker)
  const selectedMarkerId = useUIStore((s) => s.selectedPointMarkerId)
  const colorblindSafe = useUIStore((s) => s.colorblindSafe)
  const selectPointMarker = useUIStore((s) => s.selectPointMarker)
  const pointMarkers = doc?.pointMarkers ?? EMPTY_MARKERS
  const markerTypes = doc?.vocabulary.pointMarkerTypes ?? EMPTY_TERMS
  const showCaptions = doc?.showCadenceCaptions ?? true

  const pps = computePps(zoom)
  const totalWidth = totalContentWidth(duration, zoom)
  const svgWidth = Math.max(scrollableWidth(duration, zoom), viewportWidth)
  // Every layer keeps a slot (hidden ones render empty) so the header column and
  // the canvas stay row-aligned; SegmentLayerGroup draws nothing for hidden layers.
  const stackH = stackHeight(layers)

  // Marker band — document-level point markers live inside the diagram (so
  // they export with it), in a band below the layer stack.
  const bandLayout = layoutMarkerBand(pointMarkers, markerTypes, pps)
  const svgHeight = stackH + bandLayout.height


  // Box-drag selection state.
  const [boxDrag, setBoxDrag] = useState<BoxDragState | null>(null)
  // True when a drag was committed on this pointer sequence — used to suppress
  // the subsequent onClick from clearing the selection we just built.
  const dragCommittedRef = useRef(false)

  // Convert a screen x to a timeline content-space position (SVG x coordinate).
  function clientXToContent(clientX: number): number {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect || pps <= 0) return 0
    return scrollOffset + (clientX - rect.left)
  }

  // Convert a screen x to a timeline time, accounting for the container's left
  // edge and the horizontal scroll. (A span at time t is painted at
  // containerLeft - scrollOffset + t*pps.)
  function clientXToTime(clientX: number): number {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect || pps <= 0) return 0
    return (scrollOffset + (clientX - rect.left)) / pps
  }

  // Boundary drag: while the pointer moves, push the shared boundary to the
  // store (which clamps it). Captured pps/scrollOffset are stable for the drag.
  // Stable across renders (so memoized layer groups aren't invalidated by a new
  // function each time); reads the live zoom and scroll through a ref.
  // A tempo-map corner being dragged in Normalize's preview: which one, and where it is now.
  const [cornerDrag, setCornerDrag] = useState<{ i: number; t: number } | null>(null)
  const viewRef = useRef({ pps, clientXToTime })
  // Written once the render commits, not while it runs (react-hooks/refs).
  useLayoutEffect(() => { viewRef.current = { pps, clientXToTime } })
  const beginCornerDrag = useCallback((i: number, t0: number) => (e: React.PointerEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const preview = useUIStore.getState().normalizePreview
    if (!preview) return
    // Corners sit on the run's boundaries; drop on the nearest one.
    const nearest = (t: number) => preview.times.reduce((best, x, k) => (Math.abs(x - t) < Math.abs(preview.times[best] - t) ? k : best), 0)
    let t = t0
    setCornerDrag({ i, t })
    const move = (ev: PointerEvent) => {
      t = viewRef.current.clientXToTime(ev.clientX)
      setCornerDrag({ i, t: preview.times[nearest(t)] })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setCornerDrag(null)
      useUIStore.getState().requestNormalizeCornerMove(i, nearest(t))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }, [])
  const beginBoundaryDrag: BoundaryDragStart = useCallback(
    (layerId, leftId, rightId) => (e) => {
      const { pps, clientXToTime } = viewRef.current
      e.preventDefault()
      e.stopPropagation()
      // Zoom-aware floor: a neighbor can't be squeezed below MIN_BOUNDARY_DRAG_PX
      // on screen, so a drag never produces an invisibly-small span.
      const minWidth = pps > 0 ? MIN_BOUNDARY_DRAG_PX / pps : MIN_SPAN_WIDTH
      // Every move of one drag joins a single undo step.
      const gesture = newGestureKey('boundary-drag')
      // A boundary moves with every layer's edge at the same moment; with Alt
      // held it moves alone (docs/decisions.md, "Shared Moments Move Together").
      const onMove = (ev: PointerEvent) =>
        withHistoryGroup(gesture, () => {
          const move = () => setAdjacentBoundary(layerId, leftId, rightId, snapToActiveGrid(clientXToTime(ev.clientX)), minWidth)
          if (ev.altKey) moveAlone(move)
          else move()
        })
      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    },
    [setAdjacentBoundary],
  )

  // Box-drag: start on pointerdown on empty canvas space (spans and boundary
  // handles stop propagation so this only fires on truly empty areas).
  function handleContainerPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return // left button only
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect || pps <= 0 || layers.length === 0) return

    // Below the layer stack is the marker band, which owns its own gestures.
    // layerIndexAtY clamps, so without this guard a band pointerdown would
    // start a box-drag on the bottom layer.
    if (e.clientY - rect.top >= stackH) return

    e.preventDefault() // prevent text-selection cursor during drag

    const startX = clientXToContent(e.clientX)
    const startY = e.clientY - rect.top
    // Capture the scroll offset at drag start so the rect stays anchored to
    // content even if the analyst scrolls (consistent with boundary drag).
    const capturedScrollOffset = scrollOffset
    const layerIdx = layerIndexAtY(layers, startY)

    dragCommittedRef.current = false
    setBoxDrag({ startX, endX: startX, startY, layerIdx, committed: false })

    const onMove = (ev: PointerEvent) => {
      const endX = capturedScrollOffset + (ev.clientX - rect.left)
      const dx = endX - startX
      const dy = (ev.clientY - rect.top) - startY
      const committed = Math.abs(dx) > BOX_DRAG_THRESHOLD || Math.abs(dy) > BOX_DRAG_THRESHOLD
      setBoxDrag({ startX, endX, startY, layerIdx, committed })
    }

    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)

      // Read the current drag state from the setter to avoid stale closure.
      setBoxDrag((prev) => {
        if (prev?.committed) {
          dragCommittedRef.current = true
          const lo = Math.min(prev.startX, prev.endX)
          const hi = Math.max(prev.startX, prev.endX)
          const layer = layers[prev.layerIdx]
          if (layer?.type === 'segmentation') {
            const spans = (layer.data as SegmentationData).spans
            const overlapping = spans
              .filter((s) => s.startTime * pps < hi && s.endTime * pps > lo)
              .map((s) => s.id)
            if (overlapping.length > 0) setSelection(overlapping)
            else clearSelection()
          }
        }
        return null
      })
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  // --- Marker band gestures -------------------------------------------------
  // Click a marker to select it, drag one to reposition. A click on empty band
  // clears the selection like empty canvas does — it no longer places a marker
  // (Devin, 2026-09-27: a stray click wrote data). Markers are placed with M or
  // the control bar's Marker button, at the playhead, so the analyst can keep
  // listening; they drag it afterwards if it needs to move. A pointerdown that
  // landed on a marker suppresses the band's click, since stopPropagation on
  // pointerdown does not stop the click that follows.
  const pointerDownOnMarkerRef = useRef(false)

  // Span boundaries in every visible form layer, and the other markers.
  function markerSnapCandidates(excludeId?: string): number[] {
    return [
      ...layers.filter((l) => l.visibility).flatMap((l) => segmentSpans(l).flatMap((s) => [s.startTime, s.endTime])),
      ...pointMarkers.filter((m) => m.id !== excludeId).map((m) => m.timestamp),
    ]
  }

  function clampToTrack(t: number): number {
    return Math.max(0, Math.min(duration, t))
  }

  function handleBandClick(e: React.MouseEvent) {
    e.stopPropagation()
    if (pointerDownOnMarkerRef.current) return // the marker's own pointerup selected it
    clearSelection()
  }

  function beginMarkerDrag(marker: PointMarker) {
    return (e: React.PointerEvent) => {
      e.stopPropagation()
      pointerDownOnMarkerRef.current = true
      if (pps <= 0) return
      const startClientX = e.clientX
      let dragged = false
      const candidates = markerSnapCandidates(marker.id)
      const gesture = newGestureKey('marker-drag') // one drag = one undo step

      const onMove = (ev: PointerEvent) => {
        if (!dragged && Math.abs(ev.clientX - startClientX) > MARKER_DRAG_THRESHOLD_PX) {
          dragged = true
        }
        if (!dragged) return
        const t = clampToTrack(clientXToTime(ev.clientX))
        withHistoryGroup(gesture, () =>
          updatePointMarker(marker.id, {
            // The beat grid wins when snapping is on and the time is inside it;
            // otherwise markers snap to nearby boundaries and markers as before.
            timestamp: snapToActiveGrid(t) !== t ? snapToActiveGrid(t) : snapTime(t, candidates, pps),
          }),
        )
      }
      const onUp = () => {
        window.removeEventListener('pointermove', onMove)
        window.removeEventListener('pointerup', onUp)
        if (!dragged) {
          selectPointMarker(marker.id)
          if (useUIStore.getState().playbackState !== 'playing') useUIStore.getState().requestSeek(marker.timestamp)
        }
      }
      window.addEventListener('pointermove', onMove)
      window.addEventListener('pointerup', onUp)
    }
  }

  function handleContainerClick() {
    // Skip clearSelection when this click is the tail of a committed box-drag.
    if (dragCommittedRef.current) {
      dragCommittedRef.current = false
      return
    }
    clearSelection()
  }

  // Selection rectangle rendered during an active box-drag.
  const selRect = boxDrag?.committed
    ? {
        x: Math.min(boxDrag.startX, boxDrag.endX),
        y: shapeTopY(layers, boxDrag.layerIdx),
        width: Math.abs(boxDrag.endX - boxDrag.startX),
        height: layerBodyHeight(layers[boxDrag.layerIdx]),
      }
    : null

  return (
    <div
      ref={containerRef}
      className="relative min-w-0 flex-1 overflow-hidden"
      style={{ background: 'var(--canvas)', height: svgHeight }}
      onPointerDown={handleContainerPointerDown}
      onClick={handleContainerClick}
    >
      <svg
        style={{
          position: 'absolute',
          top: 0,
          left: -scrollOffset,
          width: svgWidth,
          height: svgHeight,
          display: 'block',
        }}
      >

        {/* The beat grid, behind everything (editor only for now). */}
        <BeatGridLines grid={gridShown ? doc?.beatGrid : undefined} duration={duration} pps={pps} height={svgHeight} />

        {/* The drawing itself: the same pure figure that export uses. */}
        {pps > 0 && (
          <SegmentationFigure
            layers={layers}
            placements={bandLayout.placements}
            pps={pps}
            totalWidth={totalWidth}
            showCaptions={showCaptions}
            theme={colorblindSafe ? SAFE_EDITOR_THEME : EDITOR_THEME}
            selectedMarkerId={selectedMarkerId}
            Decoration={SelectionHighlight}
          />
        )}

        {/* The interaction layer: invisible targets over the drawing. */}
        {pps > 0 &&
          layers.map((layer, i) => (
            <LayerInteraction
              key={layer.id}
              layer={layer}
              topY={shapeTopY(layers, i)}
              pps={pps}
              onBoundaryDragStart={beginBoundaryDrag}
              dragCommittedRef={dragCommittedRef}
            />
          ))}

        {/* Normalize's preview: where each inner boundary of the run would go. */}
        {pps > 0 && normalizePreview && (() => {
          const i = layers.findIndex((l) => l.id === normalizePreview.layerId)
          if (i < 0) return null
          const top = shapeTopY(layers, i)
          const h = layerBodyHeight(layers[i])
          return (
            <g aria-hidden>
              <g pointerEvents="none">
                {normalizePreview.times.slice(1, -1).map((t, k) => (
                  <line key={k} x1={t * pps} x2={t * pps} y1={top - 4} y2={top + h + 2} stroke={PREVIEW_AMBER} strokeWidth={1.5} strokeDasharray="3 2" />
                ))}
              </g>
              {/* Steady between ramps: a corner, where one stretch of the tempo map meets the next.
                  Drag it to another bar line (docs/decisions.md, "Normalize Reads in BPM"). */}
              {normalizePreview.corners?.map((t0, k) => {
                const t = cornerDrag?.i === k ? cornerDrag.t : t0
                return (
                  <g key={`c${k}`} data-normalize-corner={k} style={{ cursor: 'ew-resize' }} onPointerDown={beginCornerDrag(k, t0)}>
                    <rect x={t * pps - 6} y={top - 16} width={12} height={h + 18} fill="transparent" />
                    <line x1={t * pps} x2={t * pps} y1={top - 10} y2={top + h + 2} stroke={PREVIEW_AMBER} strokeWidth={2.5} pointerEvents="none" />
                    <path d={`M ${t * pps - 5} ${top - 14} h 10 l -5 6 z`} fill={PREVIEW_AMBER} pointerEvents="none" />
                  </g>
                )
              })}
            </g>
          )
        })()}

        {pps > 0 && <HiddenLabelPeek layers={layers} pps={pps} totalWidth={totalWidth} />}

        {/* Marker band: empty band clears the selection; markers select and drag. */}
        {pps > 0 && (
          <g>
            <rect
              x={0}
              y={stackH}
              width={svgWidth}
              height={bandLayout.height}
              fill="transparent"
              onPointerDown={() => {
                pointerDownOnMarkerRef.current = false
              }}
              onClick={handleBandClick}
            />
            {bandLayout.placements.map((p) => (
              <MarkerHitTarget key={p.marker.id} placement={p} bandTop={stackH} onPointerDown={reading ? () => undefined : beginMarkerDrag(p.marker)} />
            ))}
          </g>
        )}

        {/* Box-drag selection rectangle */}
        {selRect && (
          <rect
            x={selRect.x}
            y={selRect.y}
            width={selRect.width}
            height={selRect.height}
            fill={SELECT_BLUE}
            fillOpacity={0.08}
            stroke={SELECT_BLUE}
            strokeWidth={1}
            strokeDasharray="3 2"
            pointerEvents="none"
          />
        )}

        {/* An embed's focus: everything outside it is dimmed. */}
        <FocusDim pps={pps} width={svgWidth} height={svgHeight} />
      </svg>

      {/* Playback cursor — mirrors the ruler cursor so the two read as one line */}
      <Playhead height={svgHeight} opacity={0.5} />

      {/* Near misses: boundaries just off another layer's line (lib/nearMisses.ts); not while reading. */}
      {!reading && pps > 0 && <NearMissMarks layers={layers} pps={pps} scrollOffset={scrollOffset} />}

      {/* Quick entry for the selection, on number keys (QuickEntryBar.tsx); not while reading. */}
      {!reading && <QuickEntryBar containerRef={containerRef} layers={layers} pps={pps} scrollOffset={scrollOffset} />}
    </div>
  )
}
