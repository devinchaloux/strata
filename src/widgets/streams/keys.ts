/**
 * Streams' keys, which work only while Streams is the widget being edited
 * (docs/decisions.md, "The Widget You're Editing"; widgets/streams.md §5.6).
 * B starts a span in the selected stream at the playhead and B again ends it,
 * so a stream can be tapped in while it plays; ↑/↓ step prominence (and
 * Shift+↑/↓ depth, while depth shows) at the playhead; R turns a ramp on or
 * off; S splits the selected span at the playhead; P turns painting spans by
 * section on or off; Delete removes the selected span. With Guides on, a
 * tapped end lands on a guide line or another stream's end within reach. The player passes its own clock, so a tap lands where it
 * was pressed rather than where the display last drew.
 */
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { snapToActiveGrid } from '@/store/snap'
import { formatClock, isInputFocused } from '@/lib/youtube'
import {
  DEPTH_SHOWN,
  addStreamSpan,
  blockSteps,
  findStreamSpan,
  moments,
  snapToMoment,
  stepName,
  stepValueAt,
  toStep,
  toggleRampAt,
  updateStreamSpan,
  valueAt,
} from '@/lib/streams'
import { guideLines, splitStreamSpan, streamEnds } from '@/lib/streamPaint'

/** How close a tapped end must be to a moment to land on it: tight, so a deliberate gap before a drop stays a gap. */
const TAP_SNAP_SEC = 0.12
/** With Guides on, only guide lines and stream ends count, so a tap can be further off and still land on the section's line. */
const GUIDE_TAP_SNAP_SEC = 0.35

/**
 * Handle a key for Streams. Returns true when it was Streams' key and was
 * handled, so the caller stops there.
 */
export function handleStreamsKey(e: KeyboardEvent, now: () => number): boolean {
  const ui = useUIStore.getState()
  if (ui.activeWidget !== 'streams' || ui.readingView) return false
  if (e.metaKey || e.ctrlKey || e.altKey) return false
  if (isInputFocused()) return false
  const el = e.target as HTMLElement | null
  if (el?.closest('[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"]')) return false
  const store = useDocumentStore.getState()
  const doc = store.document
  if (!doc) return false
  const key = e.key

  if (key === 'b' || key === 'B') {
    e.preventDefault()
    if (!ui.streamLayerId) {
      ui.showToast('Choose a stream first: click its name', { undo: false })
      return true
    }
    const guided = ui.streamGuides && guideLines(doc, ui.streamGuideLayerIds).length > 0
    const at = guided ? [...guideLines(doc, ui.streamGuideLayerIds), ...streamEnds(doc)] : moments(doc)
    const t = guided ? snapToMoment(now(), at, GUIDE_TAP_SNAP_SEC) : snapToMoment(snapToActiveGrid(now()), at, TAP_SNAP_SEC)
    if (ui.streamPendingStart === null) {
      ui.setStreamPendingStart(t)
      ui.showToast(`Started at ${formatClock(t)}. Press B again where it stops`, { undo: false })
      return true
    }
    const start = ui.streamPendingStart
    ui.setStreamPendingStart(null)
    let placed: { layerId: string; spanId: string } | null = null
    store.applyStreams((d) => {
      const made = addStreamSpan(d, ui.streamLayerId!, start, t, blockSteps(d).prominence)
      if (!made) return null
      placed = made
      return made.doc
    })
    const done = placed as { layerId: string; spanId: string } | null
    if (!done) ui.showToast('Too short to keep: press B, then B again later', { undo: false })
    else {
      ui.selectStream(done.layerId, done.spanId)
      if (done.layerId !== ui.streamLayerId) ui.showToast('It overlapped, so it went on a new row')
    }
    return true
  }

  const hit = ui.streamSpanId ? findStreamSpan(doc, ui.streamSpanId) : null

  if (key === 'Delete' && hit) {
    e.preventDefault()
    store.applyStreams((d) => updateStreamSpan(d, hit.span.id, () => null))
    ui.selectStream(hit.layer.id, null)
    ui.showToast('Deleted the span')
    return true
  }

  if ((key === 'p' || key === 'P') && !e.shiftKey) {
    e.preventDefault()
    ui.setStreamPaint(ui.streamPaint === 'spans' ? null : 'spans')
    ui.showToast(ui.streamPaint === 'spans' ? 'Painting off' : 'Painting spans: click or drag along a stream', { undo: false })
    return true
  }

  if (key === 'Escape' && ui.streamPaint) {
    e.preventDefault()
    ui.setStreamPaint(null)
    return true
  }

  if ((key === 's' || key === 'S') && !e.shiftKey && hit) {
    e.preventDefault()
    let pieces = 1
    store.applyStreams((d) => {
      const r = splitStreamSpan(d, hit.span.id, [now()])
      pieces = r.pieces
      return r.pieces > 1 ? r.doc : null
    })
    ui.showToast(pieces > 1 ? 'Split at the playhead' : 'Put the playhead inside the span to split it', { undo: pieces > 1 })
    return true
  }

  if ((key === 'ArrowUp' || key === 'ArrowDown') && hit && (DEPTH_SHOWN || !e.shiftKey)) {
    e.preventDefault()
    const kind = e.shiftKey ? 'depth' : 'prominence'
    const steps = blockSteps(doc)[kind]
    const t = Math.max(hit.span.startTime, Math.min(hit.span.endTime, now()))
    store.applyStreams((d) => updateStreamSpan(d, hit.span.id, (s) => stepValueAt(s, t, kind, key === 'ArrowUp' ? 1 : -1, steps)))
    const after = findStreamSpan(useDocumentStore.getState().document!, hit.span.id)
    if (after) {
      const v = valueAt(after.span, t)[kind]
      ui.showToast(`${kind === 'depth' ? 'Depth' : 'Prominence'}: ${stepName(kind, toStep(v, steps), steps)} at ${formatClock(t)}`, { undo: false })
    }
    return true
  }

  if ((key === 'r' || key === 'R') && !e.shiftKey && hit) {
    e.preventDefault()
    const t = Math.max(hit.span.startTime, Math.min(hit.span.endTime, now()))
    const next = toggleRampAt(hit.span, t)
    if (!next) {
      ui.showToast('A ramp needs a later keyframe: set a value further on first', { undo: false })
      return true
    }
    store.applyStreams((d) => updateStreamSpan(d, hit.span.id, () => next))
    return true
  }

  // The arrows and R belong to Streams while it is being edited, even with
  // nothing selected, so they never reach Segments behind it.
  if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight' || key === 'r' || key === 'R' || key === 's' || key === 'S' || key === 'Delete') {
    if (key === 'Delete' || key.startsWith('Arrow')) e.preventDefault()
    return true
  }
  return false
}
