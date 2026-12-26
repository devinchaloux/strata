/**
 * What the tools and the keys do in Streams, in one place, so a button and
 * its key always do the same thing (docs/decisions.md, "Drag Selects, Then
 * You Act"). Each acts on the selection: the block of time a drag selected,
 * or else the selected sections. A block stays selected after an action, so
 * several can follow one another: fill it, then ramp it.
 */
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { formatClock } from '@/lib/youtube'
import { blockSteps, findStreamSpan, fromStep, orderedStreams, stepName, streamColor } from '@/lib/streams'
import { clearBlock, isFlatRamp, mergeInStreams, rampBlock, rampSections, sectionsCrossed, sectionsInside, setBlockLevel, splitBlock, type StreamBlock } from '@/lib/streamBlock'
import { rampStart, removeSections, setLevels } from '@/lib/streamSections'
import { splitStreamSpan } from '@/lib/streamPaint'
import { groupStreams } from '@/lib/streamGroups'
import type { StrataDocument, StreamSpan } from '@/types/strata'

const toast = (text: string, undo = true) => useUIStore.getState().showToast(text, { undo })
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Whether a time falls inside a section, clear of its ends. */
export const holds = (x: StreamSpan, t: number) => t > x.startTime + 0.05 && t < x.endTime - 0.05

/** The selected block, or null when the selection is sections (or nothing). */
export function selectedBlock(): StreamBlock | null {
  const { streamRange: r, streamLayerIds } = useUIStore.getState()
  return r && streamLayerIds.length ? { layerIds: streamLayerIds, from: r.from, to: r.to } : null
}

/** The sections the tools would act on: those the block crosses, or the selected ones. */
export function targetSections(doc: StrataDocument, block: StreamBlock | null, ids: string[]): StreamSpan[] {
  return block ? sectionsCrossed(doc, block) : ids.flatMap((id) => findStreamSpan(doc, id)?.span ?? [])
}

/** "Buildup in 2 streams", for the chip and the toasts. */
export const blockName = (label: string, streams: number) => `${label} in ${count(streams, 'stream')}`
const named = (block: StreamBlock) => blockName(useUIStore.getState().streamRange?.label ?? '', block.layerIds.length)

/** 1 to 9, and the names in the bar: the selection at a prominence. In a block, silence starts to sound at it. */
export function setProminence(step: number) {
  const store = useDocumentStore.getState()
  if (!store.document) return
  const steps = blockSteps(store.document).prominence
  const name = stepName('prominence', step, steps)
  const block = selectedBlock()
  const ids = useUIStore.getState().streamSpanIds
  if (block) {
    store.applyStreams((d) => setBlockLevel(d, block, step))
    toast(`${name}: ${named(block)}`)
  } else if (ids.length) {
    store.applyStreams((d) => setLevels(d, ids, fromStep(step, steps)))
    toast(ids.length > 1 ? `${name}: ${ids.length} sections` : name)
  } else toast('Drag over some time first, or click a section', false)
}

/** Delete, and Clear in the bar: the selection silent. */
export function clearSelection() {
  const store = useDocumentStore.getState()
  const ui = useUIStore.getState()
  const block = selectedBlock()
  const ids = ui.streamSpanIds
  if (block) {
    if (!store.document || !sectionsCrossed(store.document, block).length) return toast('Nothing sounds there', false)
    store.applyStreams((d) => clearBlock(d, block))
    toast(`Cleared ${named(block)}`)
  } else if (ids.length) {
    store.applyStreams((d) => removeSections(d, ids))
    ui.selectStream(ui.streamLayerId, null)
    toast(ids.length > 1 ? `Deleted ${ids.length} sections` : 'Deleted the section')
  }
}

/** The selection's sections given a ramp where `at` says (lib/streamBlock.ts rampBlock). `done` is the toast. */
export function ramp(at: (s: StreamSpan) => number | null | undefined, done: string) {
  const store = useDocumentStore.getState()
  const before = store.document
  if (!before) return
  const block = selectedBlock()
  const ids = useUIStore.getState().streamSpanIds
  if (!targetSections(before, block, ids).length) return toast(block ? 'Nothing sounds there yet: press a number to fill it' : 'Select a section first', false)
  store.applyStreams((d) => (block ? rampBlock(d, block, at) : rampSections(d, ids, at)))
  const after = useDocumentStore.getState().document!
  const now = block ? sectionsInside(after, block) : targetSections(after, null, ids)
  const ramped = now.filter((s) => at(s) !== undefined && at(s) !== null)
  // A ramp runs to what follows, so where that is just as prominent there is nothing to see yet.
  toast(ramped.length && ramped.every(isFlatRamp) ? 'Ramp set, but flat for now: it ends at the prominence it starts from' : done)
}

/** R: a ramp across a block, or from the playhead (else the start) of the selected sections; again takes it away. */
export function toggleRamp(t: number) {
  const doc = useDocumentStore.getState().document
  if (!doc) return
  const block = selectedBlock()
  const ids = useUIStore.getState().streamSpanIds
  const spans = targetSections(doc, block, ids)
  // A block that ramps already, all of it, loses its ramps; else the section clicked last says which way the key goes.
  const inside = block ? sectionsInside(doc, block).length === spans.length : true
  const off = inside && spans.length > 0 && (block ? spans : spans.slice(-1)).every((s) => rampStart(s) !== null)
  const what = block ? named(block) : ids.length > 1 ? count(ids.length, 'section') : ''
  if (off) return ramp(() => null, what ? `No ramp: ${what}` : 'No ramp')
  const from = (s: StreamSpan) => (!block && holds(s, t) ? t : s.startTime)
  ramp(from, what ? `Ramp: ${what}` : spans.length ? `Ramp from ${formatClock(from(spans[0]))}` : 'Ramp')
}

/** The selection's sections cut at each of the times that falls inside them. */
export function splitAt(times: number[]) {
  const store = useDocumentStore.getState()
  const doc = store.document
  if (!doc) return
  const block = selectedBlock()
  const ids = useUIStore.getState().streamSpanIds
  const targets = targetSections(doc, block, ids)
  const cuts = targets.reduce((n, s) => n + times.filter((t) => holds(s, t)).length, 0)
  if (!cuts) return toast(targets.length ? 'Nothing to split there' : 'Select a section first', false)
  store.applyStreams((d) => (block ? splitBlock(d, block, times) : ids.reduce((acc, id) => splitStreamSpan(acc, id, times).doc, d)))
  toast(cuts === 1 ? `Split at ${formatClock(times.find((t) => targets.some((s) => holds(s, t)))!)}` : `Split ${count(targets.length, 'section')} into ${targets.length + cuts}`)
}

/** Ctrl+J: the selected sections of each stream into one. */
export function mergeSelection() {
  const store = useDocumentStore.getState()
  const ui = useUIStore.getState()
  const ids = ui.streamSpanIds
  if (ids.length < 2) return
  let kept: string[] = []
  let merged = 0
  store.applyStreams((d) => {
    const r = mergeInStreams(d, ids)
    kept = r?.kept ?? []
    merged = r?.merged ?? 0
    return r?.doc ?? null
  })
  if (!kept.length) return toast('These can’t merge: they must touch, one after another, in one stream, with commentary on one at most', false)
  if (!selectedBlock()) {
    if (kept.length === 1) ui.selectStream(findStreamSpan(useDocumentStore.getState().document!, kept[0])?.layer.id ?? null, kept[0])
    else ui.selectStreamSpans(kept)
  }
  toast(`Merged ${merged} sections`)
}

/** Ctrl+G: the selected streams into a new group. */
export function groupSelection() {
  const ids = useUIStore.getState().streamLayerIds
  if (ids.length < 2) return toast('Select two or more streams first: Shift-click their names', false)
  let made: string | null = null
  useDocumentStore.getState().applyStreams((d) => {
    const r = groupStreams(d, ids, (id) => {
      const l = orderedStreams(d).find((x) => x.id === id)
      return l ? streamColor(d, l) : '#475569'
    })
    made = r.groupId
    return r.doc
  })
  if (made) toast(`Grouped ${ids.length} streams`)
}
