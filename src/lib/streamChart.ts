/**
 * The Streams chart (docs/decisions.md, "Streams Is a Chart You Fill In"):
 * a row per stream and a column per section, phrase, bar or beat. The columns
 * follow the zoom: the finest division whose columns are wide enough to
 * click, starting from the sections when the whole track shows.
 *
 * Everything here is pure: a document and a scale in, columns and names out.
 */
import type { Layer, StrataDocument } from '@/types/strata'
import { gridLines, sortedSegments } from '@/lib/beatGrid'
import { segmentSpans } from '@/lib/layers'
import { defaultColumnLayer } from '@/lib/streams'
import { spanTypeName } from '@/lib/vocabulary'
import { formatClock } from '@/lib/youtube'

const EPS = 1e-3
/** The narrowest a typical column can be, in pixels, before the next finer division waits for more zoom. */
const NARROWEST = { layer: 44, bars: 24, beats: 24 }

/** Where the columns come from: 'zoom' (the zoom decides), 'bars', 'beats', 'none', or a Segments layer's id. */
export type ColumnChoice = string

export interface Columns {
  kind: 'layer' | 'bars' | 'beats'
  /** The Segments layer the columns are, for `layer`. */
  layerId: string | null
  /** What a column is called: the layer's name, "Bars" or "Beats". */
  name: string
  /** Every column's edges in time order, from 0 to the track's end. */
  lines: number[]
}

export type Cell = [number, number]

// ── The divisions a document has ──

/** The beat grid's lines, with each beat's place in its bar. */
interface Beat {
  time: number
  bar: number
  beat: number
}

const beatsCache = new WeakMap<object, { duration: number; beats: Beat[] }>()

/** Every beat of the grid, numbered. Kept per grid, as the pointer asks for it on every move. */
export function beatsOf(doc: StrataDocument): Beat[] {
  const grid = doc.beatGrid
  if (!grid) return []
  const kept = beatsCache.get(grid)
  if (kept?.duration === doc.duration) return kept.beats
  let bar = 0
  let beat = 0
  const beats = gridLines(sortedSegments(grid), doc.duration, 0, doc.duration, Infinity).map((g) => {
    if (g.bar !== null) {
      bar = g.bar
      beat = 1
    } else beat++
    return { time: g.time, bar, beat }
  })
  beatsCache.set(grid, { duration: doc.duration, beats })
  return beats
}

/** The Segments layers the columns can come from, coarsest first. The bar layer is left out when the grid has the bars. */
export function columnLayers(doc: StrataDocument): Layer[] {
  const grid = beatsOf(doc).length > 0
  return doc.layers.filter((l) => l.type === 'segmentation' && l.visibility && segmentSpans(l).length > 0 && !(grid && l.role === 'bars')).sort((a, b) => typical(b) - typical(a))
}

/** The length of a layer's middle span. */
function typical(l: Layer): number {
  const lens = segmentSpans(l).map((s) => s.endTime - s.startTime).sort((a, b) => a - b)
  return lens[Math.floor(lens.length / 2)] ?? 0
}

/** The layer the chart starts on, whose names run along its top: the one whose spans run nearest 15 seconds. */
export function baseLayer(doc: StrataDocument): Layer | null {
  const base = defaultColumnLayer(doc)
  // A bar layer is too fine to start on, unless it is all there is.
  return base?.role === 'bars' ? (columnLayers(doc).filter((l) => l.role !== 'bars').pop() ?? base) : base
}

/**
 * A layer's lines with the coarser layers' lines where it has no spans, so a
 * phrase layer drawn for one verse doesn't take the sections away elsewhere.
 */
function linesOf(doc: StrataDocument, own: number[], covered: (t: number) => boolean, coarser: Layer[]): number[] {
  const out = new Set<number>([0, doc.duration])
  const add = (t: number) => {
    if (t > 0.02 && t < doc.duration - 0.02) out.add(t)
  }
  own.forEach(add)
  for (const l of coarser) for (const s of segmentSpans(l)) for (const t of [s.startTime, s.endTime]) if (!covered(t)) add(t)
  const sorted = [...out].sort((a, b) => a - b)
  // Two layers can mark one moment a hair apart: one column edge, not a sliver.
  return sorted.filter((t, i) => i === 0 || t - sorted[i - 1] > 0.02)
}

function layerColumns(doc: StrataDocument, layer: Layer): Columns {
  const spans = segmentSpans(layer)
  const coarser = columnLayers(doc).filter((l) => l.id !== layer.id && typical(l) > typical(layer))
  const covered = (t: number) => spans.some((s) => s.startTime - EPS <= t && s.endTime + EPS >= t)
  return { kind: 'layer', layerId: layer.id, name: layer.label || 'Untitled', lines: linesOf(doc, spans.flatMap((s) => [s.startTime, s.endTime]), covered, coarser) }
}

function gridColumns(doc: StrataDocument, kind: 'bars' | 'beats'): Columns | null {
  const beats = beatsOf(doc)
  if (!beats.length) return null
  const own = beats.filter((b) => kind === 'beats' || b.beat === 1).map((b) => b.time)
  const covered = (t: number) => t >= own[0] - EPS && t <= own[own.length - 1] + EPS
  return { kind, layerId: null, name: kind === 'bars' ? 'Bars' : 'Beats', lines: linesOf(doc, own, covered, columnLayers(doc)) }
}

/**
 * The columns at a scale. With the whole track fitted to the window they are
 * the base layer's, whatever the window's width, so opening the Inspector
 * doesn't change them. Null when there is nothing to divide by: then a drag
 * selects the time it crosses.
 */
export function columnsAt(doc: StrataDocument, choice: ColumnChoice, pps: number, fitted: boolean): Columns | null {
  if (choice === 'none' || doc.duration <= 0) return null
  if (choice === 'bars' || choice === 'beats') {
    const grid = gridColumns(doc, choice)
    if (grid) return grid
  }
  const layers = columnLayers(doc)
  const chosen = layers.find((l) => l.id === choice)
  if (chosen) return layerColumns(doc, chosen)
  const base = baseLayer(doc)
  if (fitted && base) return layerColumns(doc, base)
  const beat = beatsOf(doc)
  const gap = (kind: 'bars' | 'beats') => {
    const own = beat.filter((b) => kind === 'beats' || b.beat === 1)
    return own.length > 1 ? (own[own.length - 1].time - own[0].time) / (own.length - 1) : 0
  }
  if (gap('beats') * pps >= NARROWEST.beats) return gridColumns(doc, 'beats')
  if (gap('bars') * pps >= NARROWEST.bars) return gridColumns(doc, 'bars')
  if (!base) return null
  const finer = layers.filter((l) => l.id !== base.id && typical(l) < typical(base)).reverse()
  const layer = finer.find((l) => typical(l) * pps >= (l.role === 'bars' ? NARROWEST.bars : NARROWEST.layer)) ?? base
  return layerColumns(doc, layer)
}

// ── Cells ──

/** The column `t` falls in. */
export function cellOf(columns: Columns, t: number): Cell {
  const { lines } = columns
  let lo = 0
  let hi = lines.length - 2
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (lines[mid] <= t) lo = mid
    else hi = mid - 1
  }
  return [lines[lo], lines[lo + 1]]
}

/** The column edges strictly between two times, which a selection keeps so each of its boxes fills as one. */
export const cutsBetween = (columns: Columns, from: number, to: number): number[] => columns.lines.filter((t) => t > from + EPS && t < to - EPS)

/** The next or previous column along from a stretch, or null at the track's ends. */
export function cellBeside(columns: Columns, from: number, to: number, dir: -1 | 1): Cell | null {
  const { lines } = columns
  if (dir > 0) return to >= lines[lines.length - 1] - EPS ? null : cellOf(columns, to + EPS)
  return from <= EPS ? null : cellOf(columns, from - EPS)
}

// ── Names ──

/** What a Segments span is called: its label, else its type. */
export const spanName = (doc: StrataDocument, s: { label?: string | null; type?: string | null }): string =>
  (s.label ?? '').trim() || (s.type ? (spanTypeName(s.type, doc.vocabulary.spanTypes) ?? '') : '')

/**
 * What a stretch is called: a section's name ("Drop"), the sections it runs
 * over ("Buildup–Drop"), its bars or its beat; else its times.
 */
export function stretchName(doc: StrataDocument, from: number, to: number): string {
  const at = (a: number, b: number) => Math.abs(a - b) < 0.02
  const layers = columnLayers(doc).map((l) => segmentSpans(l))
  for (const spans of layers) {
    const one = spans.find((s) => at(s.startTime, from) && at(s.endTime, to))
    if (one && spanName(doc, one)) return spanName(doc, one)
  }
  for (const spans of layers) {
    const first = spans.find((s) => at(s.startTime, from))
    const last = spans.find((s) => at(s.endTime, to))
    if (first && last && first !== last && spanName(doc, first) && spanName(doc, last)) return `${spanName(doc, first)}–${spanName(doc, last)}`
  }
  const beats = beatsOf(doc)
  const i = beats.findIndex((b) => at(b.time, from))
  const j = beats.findIndex((b) => at(b.time, to))
  if (i >= 0 && (j > i || at(to, doc.duration))) {
    const a = beats[i]
    const b = beats[j]
    if (j === i + 1 && !(a.beat === 1 && b.beat === 1)) return `Bar ${a.bar}, beat ${a.beat}`
    if (a.beat === 1 && (!b || b.beat === 1)) {
      const last = b ? beats[j - 1].bar : beats[beats.length - 1].bar
      return last === a.bar ? `Bar ${a.bar}` : `Bars ${a.bar}–${last}`
    }
  }
  return `${formatClock(from)}–${formatClock(to)}`
}

/** What makes two sections the same kind: the name without its number, so Verse 1 and Verse 2 are both verses. */
const kindName = (name: string): string => name.replace(/\s+\d+$/, '')

/**
 * The other sections of the same kind as a stretch that is exactly one
 * section, on the same layer, and what to call them. Null when the stretch
 * isn't one section, or it is the only one of its kind.
 */
export function sameKind(doc: StrataDocument, from: number, to: number): { cells: Cell[]; label: string } | null {
  for (const layer of columnLayers(doc)) {
    const spans = segmentSpans(layer)
    const here = spans.find((s) => Math.abs(s.startTime - from) < 0.02 && Math.abs(s.endTime - to) < 0.02)
    const name = here && spanName(doc, here)
    if (!here || !name) continue
    const kind = kindName(name).toLowerCase()
    const others = spans.filter((s) => s !== here && kindName(spanName(doc, s)).toLowerCase() === kind)
    if (!others.length) continue
    const label = others.length > 1 ? `every ${kindName(name)}` : spanName(doc, others[0]) === name ? `the other ${name}` : spanName(doc, others[0])
    return { cells: others.map((s) => [s.startTime, s.endTime]), label }
  }
  return null
}

/** How far a time is from the nearest beat, or from the nearest section line without a beat grid: "120 ms before the bar". Empty when there is neither. */
export function offLine(doc: StrataDocument, t: number): string {
  const beats = beatsOf(doc)
  const marks: Array<{ time: number; word: string }> = beats.length
    ? beats.map((b) => ({ time: b.time, word: b.beat === 1 ? 'bar' : 'beat' }))
    : columnLayers(doc).flatMap((l) => segmentSpans(l).flatMap((s) => [s.startTime, s.endTime])).map((time) => ({ time, word: 'line' }))
  if (!marks.length) return ''
  const near = marks.reduce((a, b) => (Math.abs(b.time - t) < Math.abs(a.time - t) ? b : a))
  const ms = Math.round((t - near.time) * 1000)
  if (!ms) return near.word === 'bar' ? 'on the bar line' : `on the ${near.word}`
  const far = Math.abs(ms) < 1000 ? `${Math.abs(ms)} ms` : `${(Math.abs(ms) / 1000).toFixed(1)} s`
  return `${far} ${ms < 0 ? 'before' : 'after'} the ${near.word}`
}
