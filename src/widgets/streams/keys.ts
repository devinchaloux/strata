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
 * - 1 to 9 set the selected sections' prominence; with a stretch picked in
 *   the strip, they paint it in every selected stream.
 * - R starts a ramp at the playhead in the selected section, or takes it away.
 * - S splits at the playhead; Delete
 *   removes the selected sections; ⌘J merges them; ⌘G groups the selected
 *   streams; Esc puts a tool away, then lets go of the selection.
 *
 * A key that isn't here falls through to Segments (docs/decisions.md, "Tools
 * Reach Across Widgets"). B, R, S, the arrows and Delete are always Streams';
 * 1 to 9 and ⌘J go to whichever block has the selection.
 *
 * With Guides on, a tapped end lands on a guide line or another stream's end
 * within reach. The player passes its own clock, so a tap lands where it was
 * pressed rather than where the display last drew.
 */
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { snapToActiveGrid } from '@/store/snap'
import { formatClock, isInputFocused } from '@/lib/youtube'
import { addStreamSpan, blockSteps, findStreamSpan, fromStep, moments, orderedStreams, snapToMoment, stepName, streamColor, updateStreamSpan } from '@/lib/streams'
import { guideLines, splitStreamSpan, streamEnds } from '@/lib/streamPaint'
import { endSectionAt, mergeSections, neighbourSection, paintLevel, rampStart, removeSections, sectionAt, setLevels, withRamp } from '@/lib/streamSections'
import { groupStreams } from '@/lib/streamGroups'

/** How close a tapped end must be to a moment to land on it: tight, so a deliberate gap before a drop stays a gap. */
const TAP_SNAP_SEC = 0.12
/** With Guides on, only guide lines and stream ends count, so a tap can be further off and still land on the section's line. */
const GUIDE_TAP_SNAP_SEC = 0.35

/**
 * Handle a key for Streams. Returns true when the key is Streams' own, or
 * belongs to the field or menu that has the keyboard, so it goes no further;
 * false lets it fall through to Segments (store/keyRouter.ts).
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
  const toast = (text: string, undo = true) => ui.showToast(text, { undo })
  // Segments sections are selected and nothing in Streams is, so the keys both use on a selection are Segments'.
  const segmentsHasIt = ui.selectedSpanIds.length > 0 && !ids.length && !ui.streamRange

  // ⌘ / Ctrl keys first: merge and group, as on Segments.
  if ((e.metaKey || e.ctrlKey) && !e.altKey) {
    if (key === 'j' || key === 'J') {
      if (segmentsHasIt) return false
      e.preventDefault()
      if (ids.length < 2) return true
      let kept: string | null = null
      store.applyStreams((d) => {
        const r = mergeSections(d, ids)
        kept = r?.kept ?? null
        return r?.doc ?? null
      })
      const k = kept as string | null
      if (k) {
        ui.selectStream(findStreamSpan(useDocumentStore.getState().document!, k)?.layer.id ?? null, k)
        toast(`Merged ${ids.length} sections`)
      } else toast('These can’t merge: they must touch, one after another, in one stream, with commentary on one at most', false)
      return true
    }
    if (key === 'g' || key === 'G') {
      e.preventDefault()
      if (ui.streamLayerIds.length < 2) {
        toast('Select two or more streams first: Shift-click their names', false)
        return true
      }
      let made: string | null = null
      store.applyStreams((d) => {
        const r = groupStreams(d, ui.streamLayerIds, (id) => { const l = orderedStreams(d).find((x) => x.id === id); return l ? streamColor(d, l) : '#475569' })
        made = r.groupId
        return r.doc
      })
      if (made) toast(`Grouped ${ui.streamLayerIds.length} streams`)
      return true
    }
    return false
  }
  if (e.altKey) return false

  if (key === 'Delete' && ids.length) {
    e.preventDefault()
    store.applyStreams((d) => removeSections(d, ids))
    ui.selectStream(ui.streamLayerId, null)
    toast(ids.length > 1 ? `Deleted ${ids.length} sections` : 'Deleted the section')
    return true
  }

  // Esc puts a tool away first, then a stretch picked in the strip, then the selection.
  if (key === 'Escape') {
    if (ui.streamPaint) ui.setStreamPaint(null)
    else if (ui.streamRange) ui.setStreamRange(null)
    else if (ids.length) ui.selectStream(ui.streamLayerId, null)
    else return false
    e.preventDefault()
    return true
  }

  // 1 to 9: the selected sections' prominence, or a stretch picked in the strip painted in the selected streams.
  if (/^[1-9]$/.test(key) && !e.shiftKey) {
    if (segmentsHasIt) return false
    const steps = blockSteps(doc).prominence
    const i = Number(key) - 1
    if (i >= steps) return true
    e.preventDefault()
    const level = fromStep(i, steps)
    const name = stepName('prominence', i, steps)
    if (ui.streamRange && ui.streamLayerIds.length) {
      const r = ui.streamRange
      store.applyStreams((d) => ui.streamLayerIds.reduce((acc, id) => paintLevel(acc, id, r.from, r.to, level), d))
      toast(`${name} in ${r.label}, ${ui.streamLayerIds.length === 1 ? '1 stream' : `${ui.streamLayerIds.length} streams`}`)
    } else if (ids.length) {
      store.applyStreams((d) => setLevels(d, ids, level))
      toast(ids.length > 1 ? `${name}: ${ids.length} sections` : name)
    } else toast('Select a section first, or pick a stretch in the strip above', false)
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
    ui.showToast(pieces > 1 ? `Split at ${formatClock(now())}` : 'Put the playhead inside the section to split it', { undo: pieces > 1 })
    return true
  }

  if ((key === 'r' || key === 'R') && !e.shiftKey && hit) {
    e.preventDefault()
    const t = now()
    const inside = t > hit.span.startTime + 0.05 && t < hit.span.endTime - 0.05
    const off = rampStart(hit.span) !== null
    store.applyStreams((d) => updateStreamSpan(d, hit.span.id, (x) => withRamp(x, off ? null : inside ? t : x.startTime)))
    toast(off ? 'No ramp' : `Ramp from ${formatClock(inside ? t : hit.span.startTime)}`)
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

  // Delete never reaches across: say so, rather than seem broken beside a selected Segments section.
  if (key === 'Delete' && segmentsHasIt) toast('Delete works in Streams now. Double-click the section to edit Segments', false)

  // These belong to Streams while it is being edited, even with nothing
  // selected, so they never reach Segments behind it.
  if (key.startsWith('Arrow') || key === 'r' || key === 'R' || key === 's' || key === 'S' || key === 'Delete' || /^[1-9]$/.test(key)) {
    e.preventDefault()
    return true
  }
  return false
}
