/**
 * Streams' keys, which work only while Streams is the widget being edited
 * (docs/decisions.md, "The Widget You're Editing"; widgets/streams.md §5.6):
 *
 * - ← → ↑ ↓ move from box to box (Shift takes in more). With an edge picked,
 *   ← → move it 10 ms, or 100 ms with Shift.
 * - 0 is silence and 1 to 9 the prominence of what is selected; R makes it
 *   grow and Shift+R fade.
 * - Enter goes inside the selected box, and Esc steps back: it lets go of the
 *   edge, puts the quick picker away, backs out of the box, then deselects.
 * - B inside a section splits it at the playhead; in a silent stretch it
 *   starts a section, and B again ends it (tapping a stream in as it plays).
 *   Shift+B ends the section under the playhead there.
 * - S splits the selection at the playhead; Delete clears it; ⌘J merges its
 *   sections; ⌘G groups the selected streams.
 *
 * A key that isn't here goes on to Segments (docs/decisions.md, "Tools Reach
 * Across Widgets"). B, R, S, the arrows and Delete are always Streams'; 0 to 9
 * and ⌘J go to whichever block has the selection.
 *
 * What each does to the selection is in ./actions.ts, which the pictures and
 * menus share. A tapped end lands on a column's line or another stream's end
 * within reach. The player passes its own clock, so a tap lands where it was
 * pressed rather than where the display last drew.
 */
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { snapToActiveGrid } from '@/store/snap'
import { formatClock, isInputFocused } from '@/lib/youtube'
import { addStreamSpan, blockSteps, findStreamSpan, moments, orderedStreams, snapToMoment } from '@/lib/streams'
import { splitStreamSpan, streamEnds } from '@/lib/streamPaint'
import { endSectionAt, neighbourSection, sectionAt } from '@/lib/streamSections'
import { cellBeside, cellOf, type Cell } from '@/lib/streamChart'
import { clearSelection, groupSelection, holds, mergeSelection, nudgeEdge, selectBoxes, selectedBlock, setProminence, splitAt, targetSections, toggleRamp } from './actions'
import { currentColumns, goBackOut, goInside, reveal } from './view'

/** How close a tapped end must be to a moment to land on it: tight, so a deliberate gap before a drop stays a gap. */
const TAP_SNAP_SEC = 0.12
/** With columns, only their lines and stream ends count, so a tap can be further off and still land on the section's line. */
const COLUMN_TAP_SNAP_SEC = 0.35
/** How far ← and → move a picked edge, in seconds; Shift is the larger step. */
const NUDGE = 0.01
const NUDGE_FAR = 0.1

/**
 * Handle a key for Streams. Returns true when the key is Streams' own, or
 * belongs to the field or menu that has the keyboard, so it goes no further;
 * false lets it go on to Segments (store/keyRouter.ts).
 */
export function handleStreamsKey(e: KeyboardEvent, now: () => number): boolean {
  const ui = useUIStore.getState()
  if (ui.activeWidget !== 'streams' || ui.readingView) return false
  if (isInputFocused()) return true
  const el = e.target as HTMLElement | null
  if (el?.closest('[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"]')) return true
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
    const columns = currentColumns()
    // Never more than a third of a column, so among beats a tap still lands where it was heard.
    const width = (c: Cell) => c[1] - c[0]
    const t = columns
      ? snapToMoment(now(), [...columns.lines, ...streamEnds(doc)], Math.min(COLUMN_TAP_SNAP_SEC, width(cellOf(columns, now())) / 3))
      : snapToMoment(snapToActiveGrid(now()), moments(doc), TAP_SNAP_SEC)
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
  // Sections are selected in Segments and nothing is in Streams, so the keys both use on a selection are Segments'.
  const segmentsHasIt = ui.selectedSpanIds.length > 0 && !ids.length && !ui.streamRange

  // ⌘ / Ctrl keys first: merge and group, as on Segments.
  if ((e.metaKey || e.ctrlKey) && !e.altKey) {
    if (key === 'j' || key === 'J') {
      if (segmentsHasIt) return false
      mergeSelection()
    }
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
    if (ui.streamEdge) ui.setStreamEdge(null)
    else if (ui.streamPicker && (block || ids.length)) ui.setStreamPicker(false)
    else if (!goBackOut()) {
      if (!ui.streamRange && !ids.length) return false
      ui.selectStream(ui.streamLayerId, null)
    }
    e.preventDefault()
    return true
  }

  // Enter on a button presses the button.
  if (key === 'Enter' && (block || hit) && !el?.closest('button, a, summary')) {
    e.preventDefault()
    if (block) goInside(block.from, block.to)
    else if (hit) goInside(hit.span.startTime, hit.span.endTime)
    return true
  }

  if (/^[0-9]$/.test(key) && segmentsHasIt) return false

  if (key === '0' && !e.shiftKey) {
    e.preventDefault()
    clearSelection()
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
    else ui.showToast('Put the playhead inside what is selected to split it', { undo: false })
    return true
  }

  if ((key === 'r' || key === 'R') && (block || hit)) {
    e.preventDefault()
    toggleRamp(e.shiftKey ? 'down' : 'up')
    return true
  }

  if (ui.streamEdge && (key === 'ArrowLeft' || key === 'ArrowRight')) {
    e.preventDefault()
    nudgeEdge((key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? NUDGE_FAR : NUDGE))
    return true
  }

  if (key.startsWith('Arrow') && currentColumns()) {
    e.preventDefault()
    moveBox(key, e.shiftKey, now())
    return true
  }

  // With no columns, ← → go along the stream's sections, and ↑ ↓ to the stream above or below at the same time.
  if ((key === 'ArrowLeft' || key === 'ArrowRight') && hit) {
    e.preventDefault()
    const to = neighbourSection(doc, hit.span.id, key === 'ArrowLeft' ? -1 : 1)
    if (to) selectBoxes([hit.layer.id], hit.layer.id, to.startTime, to.endTime, null)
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
    if (s) selectBoxes([layer.id], layer.id, s.startTime, s.endTime, null)
    else ui.selectStream(layer.id, null)
    return true
  }

  // Delete never reaches across: say so, rather than seem broken beside a selected Segments section.
  if (key === 'Delete' && segmentsHasIt) ui.showToast('Delete works in Streams now. Double-click the section to edit Segments', { undo: false })

  // These belong to Streams while it is being edited, even with nothing
  // selected, so they never reach Segments behind it.
  if (key.startsWith('Arrow') || key === 'r' || key === 'R' || key === 's' || key === 'S' || key === 'Delete' || /^[1-9]$/.test(key)) {
    e.preventDefault()
    return true
  }
  return false
}

/** The arrows: the next box in that direction, or, with Shift, the selection taking it in. */
function moveBox(key: string, extend: boolean, playhead: number): void {
  const doc = useDocumentStore.getState().document
  const columns = currentColumns()
  if (!doc || !columns) return
  const ui = useUIStore.getState()
  const order = orderedStreams(doc).filter((l) => l.visibility).map((l) => l.id)
  if (!order.length) return
  const block = selectedBlock()
  const rows = (block?.layerIds ?? [ui.streamLayerId]).map((id) => order.indexOf(id ?? '')).filter((i) => i >= 0)
  if (!block || !rows.length) {
    // Nothing selected yet: the box at the playhead, in the stream last used.
    const lead = order[rows[0] ?? 0]
    const [from, to] = cellOf(columns, playhead)
    return selectBoxes([lead], lead, from, to, columns)
  }
  let [top, bottom] = [Math.min(...rows), Math.max(...rows)]
  let [from, to] = [block.from, block.to]
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const next = Math.max(0, Math.min(order.length - 1, key === 'ArrowUp' ? top - 1 : bottom + 1))
    if (!extend) top = bottom = next
    else if (key === 'ArrowUp') top = next
    else bottom = next
  } else {
    const cell = cellBeside(columns, from, to, key === 'ArrowLeft' ? -1 : 1)
    if (cell && extend) [from, to] = [Math.min(from, cell[0]), Math.max(to, cell[1])]
    else if (cell) [from, to] = cell
  }
  // Moving sideways keeps the streams that were picked, neighbors or not.
  const sideways = key === 'ArrowLeft' || key === 'ArrowRight'
  const ids = sideways ? block.layerIds : order.slice(top, bottom + 1)
  selectBoxes(ids, ids.includes(ui.streamLayerId ?? '') ? ui.streamLayerId! : ids[0], from, to, columns)
  reveal(from, to)
}
