/**
 * Inspector — the app-level right-hand detail panel.
 *
 * A persistent, full-height, collapsible column to the right of the work area; it
 * pushes the diagram, transport, and video to the left. Its CONTENT is contextual:
 * for v1 it hosts the segmentation's span MetadataPanel. As more widgets arrive,
 * the host mounts the active widget's contextual edit UI here instead.
 *
 * The Inspector owns the chrome — width, border, full height, internal scroll, and
 * the collapse toggle, and the left edge that drags to widen it. The content component (MetadataPanel) renders only fields,
 * so the panel can never overrun the shell and collide with the player again.
 */

import { PanelRightClose, PanelRightOpen, X } from 'lucide-react'
import { INSPECTOR_RANGE, INSPECTOR_WIDTH, useUIStore } from '@/store/uiStore'
import { MetadataPanel } from './MetadataPanel'
import { PointMarkerPanel } from './PointMarkerPanel'
import { StreamBlockPanel, StreamSpanPanel } from '@/widgets/streams/StreamSpanPanel'

const RAIL_WIDTH = 32

/**
 * The Inspector's left edge: drag it to widen the panel (docs/decisions.md,
 * "Round Buttons, and What Sticks"). Double-click goes back to the usual width.
 */
function WidthHandle() {
  const width = useUIStore((s) => s.inspectorWidth)
  const setWidth = useUIStore((s) => s.setInspectorWidth)
  // Never more than half the window, so the diagram keeps the larger share.
  const set = (w: number) => setWidth(Math.min(w, Math.max(INSPECTOR_WIDTH, window.innerWidth / 2)))
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Inspector width"
      aria-valuenow={width}
      aria-valuemin={INSPECTOR_RANGE[0]}
      aria-valuemax={INSPECTOR_RANGE[1]}
      tabIndex={0}
      title="Drag to widen; double-click to reset"
      className="group absolute inset-y-0 -left-1 z-20 flex w-2 cursor-col-resize touch-none items-center justify-center focus-visible:outline-hidden"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        // No text selected along the way.
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) set(e.currentTarget.parentElement!.getBoundingClientRect().right - e.clientX)
      }}
      onDoubleClick={() => setWidth(INSPECTOR_WIDTH)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        // The arrows would otherwise also move the selection.
        e.preventDefault()
        e.stopPropagation()
        set(width + (e.key === 'ArrowLeft' ? 16 : -16))
      }}
    >
      <span aria-hidden className="h-8 w-1 rounded-full bg-(--ruler) transition-colors group-hover:bg-(--head) group-focus-visible:bg-(--head)" />
    </div>
  )
}

export function Inspector({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const count = useUIStore((s) => s.selectedSpanIds.length)
  const selectedMarkerId = useUIStore((s) => s.selectedPointMarkerId)
  const clearSelection = useUIStore((s) => s.clearSelection)
  const selectPointMarker = useUIStore((s) => s.selectPointMarker)
  const width = useUIStore((s) => s.inspectorWidth)
  const hasMarkerSelection = selectedMarkerId !== null
  // A stream span, while Streams is the widget being edited.
  const streamSpanId = useUIStore((s) => (s.activeWidget === 'streams' ? s.streamSpanId : null))
  const streamCount = useUIStore((s) => (s.activeWidget === 'streams' ? s.streamSpanIds.length : 0))
  const streamIds = useUIStore((s) => s.streamSpanIds)
  const streamsActive = useUIStore((s) => s.activeWidget === 'streams')
  // A block of time across streams, which may hold no whole section yet.
  const streamBlock = useUIStore((s) => s.activeWidget === 'streams' && !!s.streamRange)
  const hasSelection = count > 0 || hasMarkerSelection || !!streamSpanId || streamBlock
  const title = streamBlock && !streamSpanId
    ? 'Selection'
    : streamSpanId
    ? streamCount > 1
      ? `${streamCount} sections`
      : 'Section'
    : hasMarkerSelection
    ? 'Marker'
    : count === 0
      ? 'Inspector'
      : count === 1
        ? 'Span'
        : `${count} spans`

  if (collapsed) {
    return (
      <div
        className="flex shrink-0 flex-col items-center border-l bg-card pt-2"
        style={{ width: RAIL_WIDTH, borderColor: 'var(--hairline)' }}
      >
        <button
          onClick={onToggle}
          className="rounded p-1 hover:bg-accent"
          style={{ color: 'var(--ink-muted)' }}
          title="Expand inspector"
          aria-label="Expand inspector"
        >
          <PanelRightOpen size={16} />
        </button>
      </div>
    )
  }

  return (
    <aside
      data-keeps-selection
      className="relative flex shrink-0 flex-col border-l"
      style={{ width, borderColor: 'var(--hairline)', background: 'var(--panel)' }}
    >
      <WidthHandle />
      {/* Single header — collapse toggle, contextual title, and deselect. */}
      <div
        className="flex shrink-0 items-center gap-2 border-b px-2 py-2"
        style={{ borderColor: 'var(--hairline)' }}
      >
        <button
          onClick={onToggle}
          className="rounded p-0.5 hover:bg-accent"
          style={{ color: 'var(--ink-muted)' }}
          title="Collapse inspector"
          aria-label="Collapse inspector"
        >
          <PanelRightClose size={16} />
        </button>
        <span className="ink-heading">{title}</span>
        <span className="flex-1" />
        {hasSelection && (
          <button
            onClick={() => {
              clearSelection()
              selectPointMarker(null)
              onToggle()
            }}
            className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            title="Deselect and collapse"
            aria-label="Deselect and collapse"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* Contextual content — owns the scroll so it can be arbitrarily long. */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {streamSpanId ? (
          <StreamSpanPanel key={streamIds.join(',')} spanIds={streamIds.length ? streamIds : [streamSpanId]} />
        ) : streamBlock ? (
          <StreamBlockPanel />
        ) : hasMarkerSelection ? (
          <PointMarkerPanel />
        ) : hasSelection ? (
          <MetadataPanel />
        ) : (
          <div className="flex h-full items-center justify-center px-6 text-center">
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              {streamsActive ? 'Select a section of a stream to see and edit it.' : 'Select a span to see and edit its details.'}
            </p>
          </div>
        )}
      </div>
    </aside>
  )
}
