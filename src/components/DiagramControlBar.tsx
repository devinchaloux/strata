/**
 * The Segments block's tools for boundaries, markers and spans, each with its
 * keyboard shortcut. DiagramControlBar places a Boundary or a Marker at the
 * playhead; SelectionTools splits and merges the selected spans, and greys
 * out while there is nothing it can act on, so the bar never shifts
 * (docs/decisions.md, "Add, Change, View").
 *
 * B places a boundary whether playing or paused; Space plays and pauses
 * (docs/decisions.md, "Space Plays, B Marks a Boundary").
 */

import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { snapToActiveGrid } from '@/store/snap'
import { TOOL } from '@/lib/toolRow'
import { KEY } from '@/lib/platform'
import { formatClock } from '@/lib/youtube'
import { segmentSpans } from '@/lib/layers'
import { useMerge } from '@/hooks/useMerge'

function BarButton({
  label,
  shortcut,
  title,
  disabled,
  onClick,
}: {
  label: string
  shortcut?: string
  title: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={TOOL}
    >
      <span>{label}</span>
      {shortcut && (
        <kbd className="font-sans text-[11px] text-muted-foreground">
          {shortcut}
        </kbd>
      )}
    </button>
  )
}

export function DiagramControlBar() {
  const doc = useDocumentStore((s) => s.document)
  const placeBoundary = useDocumentStore((s) => s.placeBoundary)
  const addPointMarker = useDocumentStore((s) => s.addPointMarker)
  const activeLayerId = useUIStore((s) => s.activeLayerId)
  // A yes/no subscription, not the time: the bar re-renders when the playhead
  // leaves zero, not on every playback frame. Clicks read the live time.
  const playheadMoved = useUIStore((s) => s.currentTime > 0)
  const selectPointMarker = useUIStore((s) => s.selectPointMarker)

  if (!doc) return null

  const canPlaceBoundary = activeLayerId !== null && playheadMoved
  const boundaryTitle = !activeLayerId
    ? 'Choose a layer first'
    : !playheadMoved
      ? 'Move the playhead to place a boundary'
      : 'Add a boundary at the playhead (B)'

  return (
    <div className="flex shrink-0 items-center gap-1">
      <BarButton
        label="Boundary"
        shortcut="B"
        title={boundaryTitle}
        disabled={!canPlaceBoundary}
        onClick={() => activeLayerId && placeBoundary(activeLayerId, snapToActiveGrid(useUIStore.getState().currentTime))}
      />
      <BarButton
        label="Marker"
        shortcut="M"
        title="Place a point marker at the playhead"
        onClick={() => {
          const id = crypto.randomUUID()
          addPointMarker({ id, timestamp: snapToActiveGrid(useUIStore.getState().currentTime) })
          selectPointMarker(id)
        }}
      />
    </div>
  )
}

/** Split and Merge, on the selected spans. The Inspector and the right-click menu have them too. */
export function SelectionTools() {
  const doc = useDocumentStore((s) => s.document)
  const placeBoundary = useDocumentStore((s) => s.placeBoundary)
  const ids = useUIStore((s) => s.selectedSpanIds)
  const { eligibility, performMerge } = useMerge()
  const layer = ids.length === 1 ? doc?.layers.find((l) => l.type === 'segmentation' && segmentSpans(l).some((x) => x.id === ids[0])) : undefined
  const span = layer && segmentSpans(layer).find((x) => x.id === ids[0])
  // Whether the playhead is inside, not the time, so playback doesn't redraw the bar on every frame.
  const inside = useUIStore((s) => !!span && s.currentTime > span.startTime && s.currentTime < span.endTime)
  return (
    <>
      <BarButton
        label="Split"
        title={!span ? 'Select one span first' : inside ? 'Split the selected span at the playhead' : 'Move the playhead inside the selected span first'}
        disabled={!layer || !inside}
        onClick={() => {
          if (!layer) return
          const t = useUIStore.getState().currentTime
          placeBoundary(layer.id, t)
          useUIStore.getState().showToast(`Split at ${formatClock(t)}`)
        }}
      />
      <BarButton
        label="Merge"
        title={eligibility.ok ? `Merge the selected spans (${KEY}J)` : eligibility.reason || 'Select two or more spans first'}
        disabled={!eligibility.ok}
        onClick={() => performMerge()}
      />
    </>
  )
}
