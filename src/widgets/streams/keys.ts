/**
 * Streams' keys, which work only while Streams is the widget being edited
 * (docs/decisions.md, "The Widget You're Editing"; widgets/streams.md §5.6).
 * Where Segments has the same key, it does the same thing ("Streams Are Made
 * of Sections"):
 *
 * - ← → the previous and next section in the stream (Shift extends the
 *   selection); ↑ ↓ the section at the same time in the stream above or below.
 * - B inside a section splits it at the playhead; in a silent stretch it
 *   starts a section, and B again ends it (tapping a stream in as it plays).
 *   Shift+B ends the section under the playhead there.
 * - 1 to 9 set the selection's prominence. The selection is the block of time
 *   a drag selected (silence in it starts to sound), or the selected sections.
 * - R ramps it, or takes its ramps away; S splits it at the playhead; Delete
 *   clears it; ⌘J merges its sections; ⌘G groups the selected streams; Esc
 *   lets go of it. What each does is in ./actions.ts, which the tools share.
 *
 * With Guides on, a tapped end lands on a guide line or another stream's end
 * within reach. The player passes its own clock, so a tap lands where it was
 * pressed rather than where the display last drew.
 */
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { snapToActiveGrid } from '@/store/snap'
import { formatClock, isInputFocused } from '@/lib/youtube'
import { addStreamSpan, blockSteps, findStreamSpan, moments, orderedStreams, snapToMoment } from '@/lib/streams'
import { guideLines, splitStreamSpan, streamEnds } from '@/lib/streamPaint'
import { endSectionAt, neighbourSection, sectionAt } from '@/lib/streamSections'
import { clearSelection, groupSelection, holds, mergeSelection, selectedBlock, setProminence, splitAt, targetSections, toggleRamp } from './actions'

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
  if (isInputFocused()) return false
  const el = e.target as HTMLElement | null
  if (el?.closest('[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"]')) return false
  const store = useDocumentStore.getState()
  const doc = store.document
  if (!doc) return false
  const key = e.key

  if ((key === 'b' || key === 'B') && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault()
    if (!ui.streamLayerId) {
      ui.showToast('Choose a stream first: click its name', { undo: false })
      return true
    }
    const layer = doc.layers.find((l) => l.id === ui.streamLayerId)
    if (!layer || layer.type !== 'streams') return true
    const guided = ui.streamGuides && guideLines(doc, ui.streamGuideLayerIds).length > 0
    const at = guided ? [...guideLines(doc, ui.streamGuideLayerIds), ...streamEnds(doc)] : moments(doc)
    const t = guided ? snapToMoment(now(), at, GUIDE_TAP_SNAP_SEC) : snapToMoment(snapToActiveGrid(now()), at, TAP_SNAP_SEC)
    const inside = ui.streamPendingStart === null ? sectionAt(layer, t) : undefined
    // Shift+B ends the section under the playhead there, as on Segments.
    if (e.shiftKey) {
      const next = endSectionAt(doc, layer.id, t)
      if (next) store.applyStreams(() => next)
      ui.showToast(next ? `Ended at ${formatClock(t)}` : 'Put the playhead inside a section to end it there', { undo: !!next })
      return true
    }
    // Inside a section, B splits it at the playhead, as on Segments.
    if (inside && t > inside.startTime + 0.05 && t < inside.endTime - 0.05) {
      store.applyStreams((d) => splitStreamSpan(d, inside.id, [t]).doc)
      ui.selectStream(layer.id, inside.id)
      return true
    }
    // In a silent stretch, B starts a section and B again ends it.
    if (ui.streamPendingStart === null) {
      ui.setStreamPendingStart(t)
      ui.showToast(`Started at ${formatClock(t)}. Press B again where it stops`, { undo: false })
      return true
    }
    const start = ui.streamPendingStart
    ui.setStreamPendingStart(null)
    let placed: { layerId: string; spanId: string } | null = null
    store.applyStreams((d) => {
      const made = addStreamSpan(d, layer.id, start, t, blockSteps(d).prominence)
      if (!made) return null
      placed = made
      return made.doc
    })
    const done = placed as { layerId: string; spanId: string } | null
    if (!done) ui.showToast('Too short to keep: press B, then B again later', { undo: false })
    else {
      ui.selectStream(done.layerId, done.spanId)
      if (done.layerId !== layer.id) ui.showToast('It overlapped, so it went on a new row')
    }
    return true
  }

  const hit = ui.streamSpanId ? findStreamSpan(doc, ui.streamSpanId) : null
  const ids = ui.streamSpanIds
  const block = selectedBlock()

  // ⌘ / Ctrl keys first: merge and group, as on Segments.
  if ((e.metaKey || e.ctrlKey) && !e.altKey) {
    if (key === 'j' || key === 'J') mergeSelection()
    else if (key === 'g' || key === 'G') groupSelection()
    else return false
    e.preventDefault()
    return true
  }
  if (e.altKey) return false

  if (key === 'Delete' && (block || ids.length)) {
    e.preventDefault()
    clearSelection()
    return true
  }

  if (key === 'Escape') {
    if (!ui.streamRange && !ids.length) return false
    e.preventDefault()
    ui.selectStream(ui.streamLayerId, null)
    return true
  }

  if (/^[1-9]$/.test(key) && !e.shiftKey) {
    const step = Number(key) - 1
    if (step >= blockSteps(doc).prominence) return true
    e.preventDefault()
    setProminence(step)
    return true
  }

  if ((key === 's' || key === 'S') && !e.shiftKey && (block || hit)) {
    e.preventDefault()
    const t = now()
    if (targetSections(doc, block, ids).some((s) => holds(s, t))) splitAt([t])
    else ui.showToast('Put the playhead inside the section to split it', { undo: false })
    return true
  }

  if ((key === 'r' || key === 'R') && (block || hit)) {
    e.preventDefault()
    toggleRamp(e.shiftKey ? 'down' : 'up')
    return true
  }

  // ← → along the stream; ↑ ↓ to the stream above or below, at the same time.
  if ((key === 'ArrowLeft' || key === 'ArrowRight') && hit) {
    e.preventDefault()
    const to = neighbourSection(doc, hit.span.id, key === 'ArrowLeft' ? -1 : 1)
    if (!to) return true
    if (e.shiftKey) ui.selectStreamSpans([...ids.filter((x) => x !== to.id), to.id], hit.layer.id)
    else ui.selectStream(hit.layer.id, to.id)
    return true
  }
  if ((key === 'ArrowUp' || key === 'ArrowDown') && (hit || ui.streamLayerId)) {
    e.preventDefault()
    const order = orderedStreams(doc).filter((l) => l.visibility)
    const from = hit?.layer.id ?? ui.streamLayerId
    const i = order.findIndex((l) => l.id === from)
    const layer = order[i + (key === 'ArrowUp' ? -1 : 1)]
    if (!layer) return true
    const t = hit ? (hit.span.startTime + hit.span.endTime) / 2 : now()
    const s = sectionAt(layer, t) ?? [...layer.data.spans].sort((a, b) => Math.abs((a.startTime + a.endTime) / 2 - t) - Math.abs((b.startTime + b.endTime) / 2 - t))[0]
    ui.selectStream(layer.id, s?.id ?? null)
    return true
  }

  // These belong to Streams while it is being edited, even with nothing
  // selected, so they never reach Segments behind it.
  if (key.startsWith('Arrow') || key === 'r' || key === 'R' || key === 's' || key === 'S' || key === 'Delete' || /^[1-9]$/.test(key)) {
    e.preventDefault()
    return true
  }
  return false
}
