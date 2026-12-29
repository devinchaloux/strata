/**
 * The layer-header column of the Segments block: one row per visible layer,
 * draggable to reorder when expanded, a narrow rail when collapsed.
 * Split out of ../WorkArea.tsx, which assembles the block.
 */
import { useRef, useState } from 'react'
import { KEY } from '@/lib/platform'
import { Eye, GripVertical } from 'lucide-react'
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers'
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { LayerSettingsPopover } from '@/components/LayerSettingsPopover'
import { segmentSpans } from '@/lib/layers'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { STACK_TOP_PAD, layerPitch } from '@/lib/segmentShape'
import type { Layer } from '@/types/strata'

const HOVER_LABEL_DELAY = 400 // ms of hover before the rail reveals a label

/**
 * One draggable layer header row. Extracted as a component so each can call
 * useSortable (hooks can't run inside a map). Owns its own rename + hover state —
 * both are inherently per-row, and only one row edits at a time. Drag is offered
 * only in the expanded state (the rail is too narrow for a handle); in the rail
 * the row keeps click-to-activate and hover-to-reveal.
 */
function SortableLayerHeaderRow({
  layer,
  active,
  collapsed,
  onRequestDelete,
}: {
  layer: Layer
  active: boolean
  collapsed: boolean
  onRequestDelete: () => void
}) {
  const setActiveLayer = useUIStore((s) => s.setActiveLayer)
  const updateLayer = useDocumentStore((s) => s.updateLayer)
  const reading = useUIStore((s) => s.readingView)

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: layer.id })

  // Inline rename (desktop, expanded only — per 0.4 §2/§6): double-click the name
  // to edit; Enter/blur commits, Escape cancels, empty draft is treated as cancel.
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  function startRename() {
    setDraft(layer.label)
    setEditing(true)
  }
  function commitRename() {
    const trimmed = draft.trim()
    if (trimmed) updateLayer(layer.id, { label: trimmed })
    setEditing(false)
  }

  // Hover-intent label reveal for the collapsed rail.
  const [hoverLabel, setHoverLabel] = useState(false)
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  function armHover() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    hoverTimer.current = setTimeout(() => setHoverLabel(true), HOVER_LABEL_DELAY)
  }
  function disarmHover() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current)
    setHoverLabel(false)
  }

  const style: React.CSSProperties = {
    height: layerPitch(layer),
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 10 : undefined,
    position: 'relative',
    // Background tint (in addition to the accent bar below) — a thin 3px
    // edge bar reads as decorative in peripheral vision during fast
    // annotation; a full-row tint is what actually answers "which layer am I
    // about to place a boundary in?" at a glance. Matches the original 0.4 §2
    // spec ("left accent bar, background tint, or similar") — only the bar
    // half of that was built.
    backgroundColor: active ? 'var(--guide-faint)' : undefined,
  }

  // Reading: the level's name, and an eye that hides it from this view only
  // (uiStore.readingHiddenLayers); the file is untouched. On a phone it frees
  // room for the rest.
  if (reading)
    return (
      <div
        ref={setNodeRef}
        style={{ ...style, backgroundColor: undefined }}
        className={`flex items-center ${collapsed ? 'justify-center' : 'gap-1 pl-1.5 pr-2'}`}
      >
        <button
          onClick={() => useUIStore.getState().setReadingLayerHidden(layer.id, true)}
          className="shrink-0 hover:opacity-80"
          style={{ color: 'var(--ink-muted)' }}
          title={`Hide ${layer.label || 'this layer'}`}
          aria-label={`Hide ${layer.label || 'this layer'}`}
        >
          <Eye size={14} />
        </button>
        {!collapsed && (
          <span className="truncate text-xs" style={{ color: 'var(--ink-primary)' }}>
            {layer.label}
          </span>
        )}
      </div>
    )

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={collapsed ? () => setActiveLayer(layer.id) : undefined}
      onMouseEnter={collapsed ? armHover : undefined}
      onMouseLeave={collapsed ? disarmHover : undefined}
      className={`flex items-center ${collapsed ? 'cursor-pointer justify-center' : 'gap-1 pl-1 pr-1.5'}`}
    >
      {/* Active-layer accent bar (load-bearing per 0.4 §2 — boundary-key (B) target) */}
      {active && (
        <span
          aria-hidden
          className="absolute left-0 top-0 h-full w-[3px]"
          style={{ backgroundColor: 'hsl(var(--primary))' }}
        />
      )}

      {/* Hover-reveal label tooltip (collapsed rail only) */}
      {collapsed && hoverLabel && (
        <span
          className="pointer-events-none absolute left-full top-1/2 z-50 ml-1.5 -translate-y-1/2 whitespace-nowrap rounded px-2 py-1 text-xs text-white shadow-md"
          style={{ backgroundColor: 'var(--ink-primary)' }}
          role="tooltip"
        >
          {layer.label}
        </span>
      )}

      {collapsed ? (
        <button
          onClick={(e) => {
            e.stopPropagation()
            updateLayer(layer.id, { visibility: false })
          }}
          className="shrink-0 hover:opacity-80"
          style={{ color: 'var(--ink-muted)' }}
          title="Hide layer"
          aria-label="Hide layer"
        >
          <Eye size={14} />
        </button>
      ) : (
        <>
          {/* Drag handle — reorder by displayOrder. */}
          <button
            {...attributes}
            {...listeners}
            className="shrink-0 touch-none cursor-grab active:cursor-grabbing hover:opacity-100"
            style={{ color: 'var(--ink-muted)' }}
            title="Drag to reorder"
            aria-label="Drag to reorder layer"
          >
            <GripVertical size={13} />
          </button>
          <button
            onClick={() => updateLayer(layer.id, { visibility: false })}
            className="shrink-0 hover:opacity-80"
            style={{ color: 'var(--ink-muted)' }}
            title="Hide layer"
            aria-label="Hide layer"
          >
            <Eye size={14} />
          </button>
          {editing ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={(e) => e.target.select()}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commitRename()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setEditing(false)
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="min-w-0 flex-1 rounded border bg-white px-1 text-xs outline-hidden"
              style={{ borderColor: 'hsl(var(--primary))', color: 'var(--ink-primary)' }}
            />
          ) : (
            <button
              className="min-w-0 flex-1 truncate text-left text-xs"
              style={{ color: 'var(--ink-primary)', fontWeight: active ? 500 : 400 }}
              title={`${layer.label}. Click to make active; double-click to rename.`}
              onClick={() => setActiveLayer(layer.id)}
              onDoubleClick={startRename}
            >
              {layer.label}
            </button>
          )}
          <LayerSettingsPopover layer={layer} onRequestDelete={onRequestDelete} />
        </>
      )}
    </div>
  )
}

export function LayerHeaders({ layers, collapsed, width }: { layers: Layer[]; collapsed: boolean; width: number }) {
  const activeLayerId = useUIStore((s) => s.activeLayerId)
  const removeLayer = useDocumentStore((s) => s.removeLayer)
  const reorderLayers = useDocumentStore((s) => s.reorderLayers)

  // Delete confirmation is owned here, not inside each layer's settings popover:
  // confirming removes the layer, which would unmount a dialog nested in that row
  // mid-close (Radix throws). One hoisted dialog, keyed by the pending layer.
  const [pendingDelete, setPendingDelete] = useState<Layer | null>(null)
  const pendingSpanCount = pendingDelete ? segmentSpans(pendingDelete).length : 0
  function confirmDelete() {
    if (pendingDelete) removeLayer(pendingDelete.id)
    setPendingDelete(null)
  }

  // A small distance threshold so a click on the grip doesn't register as a drag.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const ids = layers.map((l) => l.id) // current top-to-bottom order
    const from = ids.indexOf(String(active.id))
    const to = ids.indexOf(String(over.id))
    if (from === -1 || to === -1) return
    reorderLayers(arrayMove(ids, from, to))
  }

  return (
    <div className="shrink-0 border-r" style={{ width, borderColor: 'var(--hairline)' }}>
      {/* Top headroom matching the stack so header rows align with the shapes */}
      <div style={{ height: STACK_TOP_PAD }} />

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis, restrictToParentElement]}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={layers.map((l) => l.id)} strategy={verticalListSortingStrategy}>
          {layers.map((layer) => (
            <SortableLayerHeaderRow
              key={layer.id}
              layer={layer}
              active={layer.id === activeLayerId}
              collapsed={collapsed}
              onRequestDelete={() => setPendingDelete(layer)}
            />
          ))}
        </SortableContext>
      </DndContext>

      {/* Single delete-confirm dialog, hoisted out of the per-layer popovers so
          removing the layer never unmounts an open dialog's own subtree. */}
      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(o) => !o && setPendingDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{pendingDelete?.label}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This deletes the layer and its {pendingSpanCount}{' '} {pendingSpanCount === 1 ? 'span' : 'spans'}. Undo with {KEY}Z.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className={cn(buttonVariants({ variant: 'destructive', size: 'sm' }))}
            >
              Delete layer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
