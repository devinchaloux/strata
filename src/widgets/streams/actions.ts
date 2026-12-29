/**
 * What a click, a key, the quick picker, the Inspector and the right-click
 * menu do in Streams, in one place, so a picture and its key always do the
 * same thing (docs/decisions.md, "Drag Selects, Then You Act" and "Streams Is
 * a Chart You Fill In"). Each acts on the selection: the boxes a click or a
 * drag selected, or else the selected sections. Boxes stay selected after an
 * action, so several can follow one another: fill them, then make them grow.
 */
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { formatClock } from '@/lib/youtube'
import { blockSteps, findStreamSpan, fromStep, orderedStreams, streamColor, toStep } from '@/lib/streams'
import { boxesOf, clearBlock, copyBlock, cutToBlock, edgeAfter, mergeInStreams, moveEdges, rampBlock, sectionsCrossed, sectionsInside, setBlockLevel, splitBlock, type StreamBlock } from '@/lib/streamBlock'
import { rampDirection, rampRuns, removeSections, sectionLevel, setLevels, type RampDirection, type Stretch } from '@/lib/streamSections'
import { splitStreamSpan } from '@/lib/streamPaint'
import { groupStreams } from '@/lib/streamGroups'
import { cutsBetween, sameKind, stretchName, type Cell, type Columns } from '@/lib/streamChart'
import type { StrataDocument, StreamSpan } from '@/types/strata'

const toast = (text: string, undo = true) => useUIStore.getState().showToast(text, { undo })
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** Whether a time falls inside a section, clear of its ends. */
export const holds = (x: Stretch, t: number) => t > x.startTime + 0.05 && t < x.endTime - 0.05

/** The step a silent box starts at. */
export const middleStep = (steps: number): number => Math.floor((steps - 1) / 2)

// ── What is selected ──

/** The selected boxes, or null when the selection is sections (or nothing). */
export function selectedBlock(): StreamBlock | null {
  const { streamRange: r, streamLayerIds } = useUIStore.getState()
  return r && streamLayerIds.length ? { layerIds: streamLayerIds, from: r.from, to: r.to, cuts: r.cuts } : null
}

/** The sections an action would reach: those the boxes cross, or the selected ones. */
export function targetSections(doc: StrataDocument, block: StreamBlock | null, ids: string[]): StreamSpan[] {
  return block ? sectionsCrossed(doc, block) : ids.flatMap((id) => findStreamSpan(doc, id)?.span ?? [])
}

/**
 * The keyboard back to the chart once something on it is selected: a button
 * pressed on the way there, such as Add stream or a stream's name, would
 * otherwise take the next Enter. A heading reached with Tab keeps its place.
 */
export function keysToChart(): void {
  const el = document.activeElement
  if (el instanceof HTMLButtonElement && !el.hasAttribute('data-column-heading')) el.blur()
}

/** Boxes selected: the given streams, over whole columns, or exactly from one time to another without any. */
export function selectBoxes(layerIds: string[], lead: string, from: number, to: number, columns: Columns | null): void {
  const doc = useDocumentStore.getState().document
  if (!doc || !layerIds.length) return
  keysToChart()
  useUIStore.getState().selectStreamBlock({ from, to, label: stretchName(doc, from, to), ...(columns ? { cuts: cutsBetween(columns, from, to) } : {}) }, layerIds, lead)
}

/**
 * Ctrl+click: one stream added to the boxes, or dropped from them. A box in
 * another column widens them to reach it. The last stream stays.
 */
export function toggleBox(layerId: string, cell: Cell | null, columns: Columns | null): void {
  const ui = useUIStore.getState()
  const range = ui.streamRange
  if (!range) return cell ? selectBoxes([layerId], layerId, cell[0], cell[1], columns) : ui.toggleStreamLayer(layerId)
  const wide = !!cell && (cell[0] < range.from - 1e-3 || cell[1] > range.to + 1e-3)
  const has = ui.streamLayerIds.includes(layerId)
  const ids = !has ? [...ui.streamLayerIds, layerId] : !wide && ui.streamLayerIds.length > 1 ? ui.streamLayerIds.filter((id) => id !== layerId) : ui.streamLayerIds
  const lead = ids.includes(layerId) ? layerId : ids[ids.length - 1]
  if (wide) return selectBoxes(ids, lead, Math.min(range.from, cell[0]), Math.max(range.to, cell[1]), columns)
  ui.selectStreamBlock(range, ids, lead)
}

/** Whether every selected box is silent. */
export const isSilent = (doc: StrataDocument, block: StreamBlock): boolean => sectionsCrossed(doc, block).length === 0

// ── Prominence and shape ──

/** 1 to 9, and the shapes: the selection at a prominence. A silent box starts to sound at it. */
export function setProminence(step: number) {
  const store = useDocumentStore.getState()
  if (!store.document) return
  const steps = blockSteps(store.document).prominence
  const block = selectedBlock()
  const ids = useUIStore.getState().streamSpanIds
  if (block) store.applyStreams((d) => setBlockLevel(d, block, step))
  else if (ids.length) store.applyStreams((d) => setLevels(d, ids, fromStep(step, steps)))
  else toast('Click a box first, or drag over several', false)
}

/** 0 and Delete: the selection silent. */
export function clearSelection() {
  const store = useDocumentStore.getState()
  const ui = useUIStore.getState()
  const block = selectedBlock()
  const ids = ui.streamSpanIds
  if (block) {
    if (!store.document || isSilent(store.document, block)) return
    store.applyStreams((d) => clearBlock(d, block))
    ui.setStreamEdge(null)
  } else if (ids.length) {
    store.applyStreams((d) => removeSections(d, ids))
    ui.selectStream(ui.streamLayerId, null)
    toast(ids.length > 1 ? `Deleted ${ids.length} sections` : 'Deleted the section')
  }
}

/**
 * The selection growing, fading or steady (null). Boxes ramp from their start
 * and are cut at their edges first; when all of them are silent they fill,
 * then ramp. Sections ramp from the playhead when it is inside them.
 */
export function ramp(way: RampDirection | null) {
  const store = useDocumentStore.getState()
  const before = store.document
  if (!before) return
  const { streamSpanIds: ids, currentTime: t } = useUIStore.getState()
  const block = selectedBlock()
  if (!block && !ids.length) return toast('Click a box first, or drag over several', false)
  if (!block) return store.applyStreams((d) => rampRuns(d, ids, way, (run) => (holds(run, t) ? t : run.startTime)))
  const silent = isSilent(before, block)
  if (silent && way === null) return
  const steps = blockSteps(before).prominence
  store.applyStreams((d) => rampBlock(silent ? setBlockLevel(d, block, way === 'up' ? 0 : middleStep(steps)) : d, block, way))
}

/** The way the whole selection ramps, or null when some of it holds or goes the other way. */
export function rampingNow(doc: StrataDocument, block: StreamBlock | null, ids: string[]): RampDirection | null {
  const spans = targetSections(doc, block, ids)
  if (!spans.length || (block && sectionsInside(doc, block).length !== spans.length)) return null
  const way = rampDirection(spans[0])
  return spans.every((s) => rampDirection(s) === way) ? way : null
}

/** R and Shift+R: growing or fading; the same key again makes it steady. */
export function toggleRamp(way: RampDirection) {
  const doc = useDocumentStore.getState().document
  if (doc) ramp(rampingNow(doc, selectedBlock(), useUIStore.getState().streamSpanIds) === way ? null : way)
}

export type Shape = 'steady' | RampDirection

/** What the pictures show pressed: the step and the shape the whole selection shares, null where it differs. Step -1 is silence. */
export function selectionLook(doc: StrataDocument, block: StreamBlock | null, ids: string[]): { step: number | null; shape: Shape | null } {
  const steps = blockSteps(doc).prominence
  const seen = new Set<number>()
  const shapes = new Set<Shape>()
  const take = (s: StreamSpan) => {
    seen.add(toStep(sectionLevel(s), steps))
    shapes.add(rampDirection(s) ?? 'steady')
  }
  if (block)
    for (const id of block.layerIds) {
      const own = boxesOf(block).map(([from, to]) => sectionsCrossed(doc, { layerIds: [id], from, to, cuts: block.cuts && [] }))
      own.forEach((spans) => (spans.length ? spans.forEach(take) : seen.add(-1)))
    }
  else targetSections(doc, null, ids).forEach(take)
  return { step: seen.size === 1 ? [...seen][0] : null, shape: shapes.size === 1 ? [...shapes][0] : null }
}

/**
 * A change to what the selection says, such as its way of playing: boxes are
 * cut at their edges first, so it reaches no further than what was selected.
 */
export function changeSections(fn: (doc: StrataDocument, ids: string[]) => StrataDocument) {
  const block = selectedBlock()
  const { streamSpanIds: ids } = useUIStore.getState()
  useDocumentStore.getState().applyStreams((d) => {
    if (!block) return fn(d, ids)
    const cut = cutToBlock(d, block)
    return fn(cut, sectionsInside(cut, block).map((s) => s.id))
  })
}

/** The selected section copied to every other one of its kind: each Drop like this Drop. */
export function copyToSameKind() {
  const store = useDocumentStore.getState()
  const block = selectedBlock()
  const same = store.document && block && sameKind(store.document, block.from, block.to)
  if (!block || !same) return
  store.applyStreams((d) => copyBlock(d, block, same.cells))
  toast(`Copied to ${same.label}`)
}

// ── Edges ──

/** ← and → on a picked edge: it moves by so many seconds, in each of its streams. */
export function nudgeEdge(by: number) {
  const store = useDocumentStore.getState()
  const edge = useUIStore.getState().streamEdge
  const before = store.document
  if (!edge || !before) return
  store.applyStreams((d) => moveEdges(d, edge.layerIds, edge.t, edge.t + by))
  const after = useDocumentStore.getState().document!
  useUIStore.getState().setStreamEdge({ ...edge, t: edgeAfter(before, after, edge.layerIds[0], edge.t) })
}

// ── Splitting, merging and grouping ──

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
