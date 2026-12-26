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
import { blockSteps, findStreamSpan, fromStep, orderedStreams, stepName, streamColor, toStep, touchingSpan } from '@/lib/streams'
import { clearBlock, mergeInStreams, rampBlock, sectionsCrossed, sectionsInside, setBlockLevel, splitBlock, type StreamBlock } from '@/lib/streamBlock'
import { fadesOut, rampDirection, rampRuns, rampTarget, removeSections, sectionLevel, setLevels, type RampDirection, type Stretch } from '@/lib/streamSections'
import { splitStreamSpan } from '@/lib/streamPaint'
import { groupStreams } from '@/lib/streamGroups'
import type { StrataDocument, StreamSpan } from '@/types/strata'

const toast = (text: string, undo = true) => useUIStore.getState().showToast(text, { undo })
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Whether a time falls inside a section, clear of its ends. */
export const holds = (x: Stretch, t: number) => t > x.startTime + 0.05 && t < x.endTime - 0.05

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

/** "Ramp up: Background to Foreground", or where to when it fades out. */
function rampName(doc: StrataDocument, spans: StreamSpan[], way: RampDirection): string {
  const steps = blockSteps(doc).prominence
  const name = (p: number) => stepName('prominence', toStep(p, steps), steps)
  const last = spans[spans.length - 1]
  const from = name(sectionLevel(spans[0]))
  return `Ramp ${way}: ${from} to ${fadesOut(last, touchingSpan(doc, last.id, 'end')) ? 'silence' : name(rampTarget(last) ?? 0)}`
}

/**
 * The selection ramped up or down, or held (null). A block ramps from its
 * start, and is cut at its edges first; sections ramp from the playhead when
 * it is inside them. `from` starts the ramp somewhere else.
 */
export function ramp(way: RampDirection | null, from?: (run: Stretch) => number) {
  const store = useDocumentStore.getState()
  const before = store.document
  if (!before) return
  const { streamSpanIds: ids, currentTime: t } = useUIStore.getState()
  const block = selectedBlock()
  if (!targetSections(before, block, ids).length) return toast(block ? 'Nothing sounds there yet: press a number to fill it' : 'Select a section first', false)
  const start = from ?? (block ? undefined : (run: Stretch) => (holds(run, t) ? t : run.startTime))
  store.applyStreams((d) => (block ? rampBlock(d, block, way, start) : rampRuns(d, ids, way, start)))
  const after = useDocumentStore.getState().document!
  const now = block ? sectionsInside(after, block) : targetSections(after, null, ids)
  const what = block ? named(block) : count(now.length, 'section')
  const streams = new Set(now.map((s) => findStreamSpan(after, s.id)?.layer.id))
  if (way === null) return toast(now.length > 1 ? `No ramp: ${what}` : 'No ramp')
  toast(streams.size === 1 && isRun(now) ? rampName(after, [...now].sort((a, b) => a.startTime - b.startTime), way) : `Ramp ${way}: ${what}`)
}

/** Whether sections follow one another without a gap. */
function isRun(spans: StreamSpan[]): boolean {
  const s = [...spans].sort((a, b) => a.startTime - b.startTime)
  return s.length > 0 && s.every((x, i) => i === 0 || Math.abs(s[i - 1].endTime - x.startTime) < 1e-3)
}

/** The way the whole selection ramps, or null when some of it holds or goes the other way. */
export function rampingNow(doc: StrataDocument, block: StreamBlock | null, ids: string[]): RampDirection | null {
  const spans = targetSections(doc, block, ids)
  if (!spans.length || (block && sectionsInside(doc, block).length !== spans.length)) return null
  const way = rampDirection(spans[0])
  return spans.every((s) => rampDirection(s) === way) ? way : null
}

/** R and Shift+R: a ramp up or down; the same key again takes it away. */
export function toggleRamp(way: RampDirection) {
  const doc = useDocumentStore.getState().document
  if (doc) ramp(rampingNow(doc, selectedBlock(), useUIStore.getState().streamSpanIds) === way ? null : way)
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
