/**
 * The document store's types: what the store holds and every action it
 * offers, with the reason for each in its comment. The store is
 * store/documentStore.ts; its helpers, store/documentOps.ts.
 */
import type { StrataDocument, Layer, LayerBase, Span, PointMarker, GridSegment, VocabTerm, BlockType, TempoData } from '@/types/strata'
import { type CopyField } from '@/lib/groupSpans'
import { type NormalizeMode } from '@/lib/normalize'
import { type MapPiece } from '@/lib/tempoMap'
import { type ShiftScope } from '@/lib/listeningDelay'
import { type MergeResult, type VocabPack } from '@/lib/vocabPack'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type DocumentMeta = Pick<
  StrataDocument,
  | 'title'
  | 'artist'
  | 'context'
  | 'duration'
  | 'source'
  | 'composer'
  | 'work'
  | 'derivativeOf'
  | 'notes'
  | 'bpm'
  | 'timeSignature'
  | 'homeKey'
  | 'project'
  | 'analysisAuthor'
  | 'showCadenceCaptions'
>

/** Where groupSpans puts its span: an existing layer, or a new one above (or below) the sources. */
export type GroupTarget = { layerId: string } | { newLayer: string; below?: boolean }

export interface DocumentState {
  document: StrataDocument | null
  // Serialized snapshot of the document at the time of last save.
  // null = document has never been saved (treat as dirty if document exists).
  // isDirty is computed from this — see selectIsDirty below.
  savedSnapshot: string | null
  // Monotonic counter bumped on every loadDocument. Lets view-state effects
  // (e.g. the timeline's auto-fit-on-load) fire once per *load* — including
  // reloading the same document or a different one of identical duration —
  // rather than keying on a value like duration that can collide. Excluded from
  // undo history (partialize) and from dirty/save comparisons (document-only).
  loadId: number
  // Ids of spans whose slug has been saved to a file, and so may be referenced
  // by an embed: their slug no longer follows label edits (see lib/slug.ts).
  // Set on load and on save; not document data, not in undo history.
  frozenSlugIds: Set<string>

  // Document lifecycle
  loadDocument: (doc: StrataDocument) => void
  clearDocument: () => void
  updateMeta: (patch: Partial<DocumentMeta>) => void
  markSaved: () => void

  // Layer actions
  addLayer: (layer: Layer) => void
  // Envelope fields only (label, visibility, colours…); a layer's data changes
  // through the span and commentary actions, which enforce its invariants.
  updateLayer: (id: string, patch: Partial<Omit<LayerBase, 'id'>>) => void
  removeLayer: (id: string) => void
  // Reorder: given the layer ids in their new top-to-bottom display order,
  // reassign the displayOrder values those layers already hold (top gets the
  // highest). Permutes only among the passed layers; any others are untouched.
  reorderLayers: (idsTopToBottom: string[]) => void

  // Span actions
  addSpan: (layerId: string, span: Span) => void
  updateSpan: (layerId: string, spanId: string, patch: Partial<Omit<Span, 'id'>>) => void
  // Bulk edit: apply one patch to many spans (the set may span multiple layers).
  // A single store write = one undo step. Used by the multi-select metadata panel.
  updateSpans: (spanIds: string[], patch: Partial<Omit<Span, 'id'>>) => void
  // Label edits go through these, not updateSpan, because a label change may
  // carry a slug change: an unfrozen slug follows the label, kept unique.
  setSpanLabels: (spanIds: string[], label: string | null) => void
  // Explicitly re-derive a span's slug from its current label, frozen or not.
  regenerateSlug: (spanId: string) => void
  // Written analysis: set or clear (empty text) a span's commentary. The first
  // commentary creates the document's written-analysis layer.
  setSpanCommentary: (spanId: string, text: string) => void
  // Commentary on a stretch of time rather than one span (empty text clears).
  setRangeCommentary: (start: number, end: number, text: string) => void
  // Edit (or, with empty text, remove) one commentary block by id.
  setCommentaryText: (blockId: string, text: string) => void
  removeSpan: (layerId: string, spanId: string) => void
  mergeSpans: (layerId: string, spanIds: string[], result: Span) => void
  // B (boundary) / Split: place a boundary at `time`, splitting the containing span
  // (or filling the gap it falls in — an empty layer is one gap). No-op if the
  // cut isn't valid. Splitting a parent moves the cut onto a boundary between
  // its children within half a second, and each child then belongs to the half
  // that holds most of it.
  placeBoundary: (layerId: string, time: number) => void
  // A span run on to the end of the track, the later spans in its layer
  // removed (lib/spanEdit.ts, extendSpanToEnd). One undo step.
  extendToEnd: (layerId: string, spanId: string) => void
  // Shift+B: the span under `time` ends there, leaving the rest empty.
  endSpanAt: (layerId: string, time: number) => void
  // Move every boundary in a layer to the nearest bar or beat. One undo step;
  // returns how many boundaries moved.
  snapLayerToGrid: (layerId: string, unit: 'bar' | 'beat') => number
  // Quick setup: tile a layer with a span every `barsPer` bars from the bar
  // line at `start` to where the grid stops (lib/beatGrid.ts, barTiling). With
  // no grid at `start`, one is started there at the document's tempo and
  // meter. One undo step; returns how many spans it made (0 when there is no
  // tempo to go on, or the layer already has spans in that stretch).
  fillLayerWithBars: (layerId: string, start: number, barsPer: number) => number
  // Hypermeter and the bar layer (lib/hypermeter.ts). Counts go into each
  // span's hypermeter, never into its annotation. Each is one undo step.
  // Fill the bar layer, while it is empty, with one span per bar of the grid:
  // labels are the grid's bar numbers, hypermeter counted 1 to `group` and
  // round again. Returns how many spans it made (0 when the layer isn't the
  // bar layer, has spans, or there is no grid).
  numberBars: (layerId: string, group: number) => number
  // Recount the given spans of a layer 1 to `group`, in time order.
  renumberSpans: (layerId: string, spanIds: string[], group: number) => void
  // Make a span the elided bar ("4=1") and count on from 2 after it, until a
  // span with no hypermeter.
  elideSpan: (layerId: string, spanId: string, group: number) => void
  // Make a layer the bar layer, or an ordinary one again. Turning it on takes
  // the role from any other layer; where every label is empty or a count, the
  // counts move into the spans' hypermeter (where it is empty) and the labels
  // become bar numbers from 1.
  setBarLayer: (layerId: string, on: boolean) => void
  // Label a layer's spans (or only `spanIds`) with bar numbers from `first`, in time order.
  numberBarLayer: (layerId: string, first: number, spanIds?: string[]) => void
  // Count the bars of a layer (or only `spanIds`): by the spans of layer
  // `byLayerId` (each group counts from 1 to its end), or in groups of `group`
  // from the first when it is null. Returns how many bars it counted.
  countBars: (layerId: string, byLayerId: string | null, group: number, spanIds?: string[]) => number
  // Mark elided the boundary another layer has on this bar (lib/hypermeter.ts
  // boundaryOnBar): the end of the span that ends there. The nearest layer
  // above with one there is used. Returns that layer's id, or null if none has one.
  elideGroupBoundary: (layerId: string, spanId: string) => string | null
  // Quick setup between phrases and bars, for any selected run (a chunk of the
  // recording or all of it). One undo step each.
  // Split each selected span into `barsEach` equal bars on the bar layer (null
  // when there is none; the analyst identifies it first): each bar's parent
  // is its phrase, its hypermeter its count, its label its bar number, going on
  // from the bar before. Refused ('occupied') when the bar layer already has
  // bars in that stretch.
  splitIntoBars: (spanIds: string[], barsEach: number) => { made: number; layerId: string } | 'occupied' | null
  // Make phrases from selected counted bars: one starts at the first bar and at
  // every bar counted 1 (lib/hypermeter.ts phraseRuns), on the layer just
  // above theirs when it has nothing in that stretch, else on a new "Phrases"
  // layer there. The bars become the phrases' children; a phrase that starts
  // on an elided bar ("4=1") marks the end of the one before it elided.
  phrasesFromCount: (spanIds: string[]) => { made: number; layerId: string } | null
  // Normalize a run of selected bars that follow one another (lib/normalize.ts):
  // 'steady' makes them equal, 'smooth' fits a smooth tempo curve with
  // smoothing 10^logLambda. The run's two ends stay, and so does any boundary
  // on a line of a layer in `holdLayerIds`; boundaries linked to
  // parents or children carry their moves. With `intoNewLayer`, the bars are
  // copied, normalized, to a layer "<name> (normalized)" just below (reused
  // when it is free there) and the originals stay as tapped. One undo step;
  // null when the spans don't follow one another or are too few.
  normalizeBars: (
    spanIds: string[],
    mode: NormalizeMode,
    logLambda: number,
    intoNewLayer: boolean,
    /** For 'ramps': the tempo map, as pieces with boundary indices into the run (detectTempoMap proposes it). */
    pieces?: MapPiece[],
    /** Layers whose lines the bars keep: a boundary exactly on one stays put, and the bars between are evened out (sharedLines). */
    holdLayerIds?: string[],
  ) => { moved: number; layerId: string } | null
  // Widgets as blocks (lib/widgets.ts). One undo step each.
  // Add the tempo widget: a tempo layer reading the bar layer, and its block
  // (just below the Segments block), or show the block if it is there. Returns
  // the tempo layer's id, or null when there is no bar layer to read.
  addTempoWidget: () => string | null
  // Remove a widget: its block and every layer of its type. The Segments block
  // can't be removed.
  removeWidget: (type: BlockType) => void
  setWidgetHidden: (type: BlockType, hidden: boolean) => void
  // Move a block one place up (-1) or down (+1).
  moveWidget: (type: BlockType, dir: -1 | 1) => void
  // Add the Streams widget: show its block, or add it empty, just above
  // Segments. Returns its first stream's id, if it has one.
  addStreamsWidget: () => string | null
  // Any Streams edit: a pure function of the document (lib/streams.ts), applied
  // as one undo step. Null from it changes nothing.
  applyStreams: (fn: (doc: StrataDocument) => StrataDocument | null) => void
  // A tempo layer's display choices, merged; and which layer it reads.
  setTempoDisplay: (layerId: string, display: Partial<NonNullable<TempoData['display']>>) => void
  setTempoSource: (layerId: string, sourceId: string) => void
  // The beat grid from marked bars (lib/gridFromBars.ts): the given bars, or
  // with null every bar of the bar layer, become grid stretches at their own
  // tempos, replacing the grid over the stretch they cover. One undo step;
  // returns how many stretches and bars, or null with no bars.
  gridFromBars: (spanIds: string[] | null) => { stretches: number; bars: number } | null
  // A span one or more bars longer or shorter, every later boundary in its
  // layer moving with it (lib/spanEdit.ts, rippleSpanEnd).
  resizeSpanByBars: (layerId: string, spanId: string, bars: number) => void
  // Group spans into one span on another layer, covering them all; one span
  // is copied there whole (Copy to layer; lib/groupSpans.ts). Grouped spans
  // become the new span's children (parentId); of a span and its copy, the
  // one on the higher layer is the parent. Either way their shared boundaries
  // move together. The target is a form layer (not one of theirs, not locked)
  // or a new layer, named, made just above the highest of theirs (or, with
  // `below`, just below the lowest). Spans already in that stretch are cut
  // back or replaced. A copy takes only the chosen parts (`fields`; lyrics,
  // notes and commentary are off unless chosen). One undo step; returns the
  // new span's id, or null.
  groupSpans: (spanIds: string[], target: GroupTarget, fields?: CopyField[]) => string | null
  // groupSpans into the layer just above theirs, or a new one there if none;
  // null, doing nothing, if that layer has spans in the way (groupUpTarget).
  groupIntoLayerAbove: (spanIds: string[]) => string | null
  // The same, to a length typed in bars ("this phrase is 2 bars"): the span
  // becomes exactly that long and every later boundary moves by the difference.
  setSpanBars: (layerId: string, spanId: string, bars: number) => void
  // Numeric time entry: move one edge of a span. A touching neighbour's edge
  // moves with it; otherwise the edge stops at the gap's far side.
  setSpanEdge: (layerId: string, spanId: string, edge: 'start' | 'end', time: number) => void
  // Boundary drag: move the shared boundary between two adjacent spans to `time`,
  // clamped so neither span shrinks below `minWidth` seconds (hard-stop). The
  // caller passes a zoom-aware minWidth; the store still floors it at the data
  // minimum (MIN_SPAN_WIDTH).
  // Near misses (lib/nearMisses.ts): move the boundary at `from` in a layer to
  // `to` (onto another layer's line), or every near miss of a layer onto
  // another's lines. Edges sharing the moved boundaries move too. One undo
  // step; returns how many boundaries moved (0 when one would collapse a span
  // or overlap, and nothing changes).
  moveBoundaryTo: (layerId: string, from: number, to: number) => number
  lineUpWith: (layerId: string, ontoLayerId: string) => number
  // The reverse of lineUpWith: the finer layer `ontoLayerId` moves each line
  // near one of `layerId`'s boundaries onto that boundary, for a coarser
  // layer marked more carefully (phrases over hastily tapped bars). Edges
  // sharing the moved lines move too. One undo step; returns how many moved.
  lineUpOnto: (layerId: string, ontoLayerId: string) => number
  setAdjacentBoundary: (
    layerId: string,
    leftSpanId: string,
    rightSpanId: string,
    time: number,
    minWidth?: number,
  ) => void

  // Point marker actions
  addPointMarker: (marker: PointMarker) => void
  updatePointMarker: (id: string, patch: Partial<Omit<PointMarker, 'id'>>) => void
  /** Add a term to the file's own vocabulary, unless one with its id is already there. */
  addVocabTerm: (list: 'spanTypes' | 'pointMarkerTypes', term: VocabTerm) => void
  /** Merge a vocabulary pack's terms into the file (lib/vocabPack.ts). One undo step. */
  importVocabPack: (pack: VocabPack) => MergeResult | null
  removePointMarker: (id: string) => void

  // Beat grid (lib/beatGrid.ts). startGridAt begins a segment on the downbeat
  // at `time`; one already running there simply ends at it, so the same action
  // picks the grid up after a free stretch, changes tempo, or renumbers.
  startGridAt: (time: number) => void
  // The segment running at `time` stops there; a free stretch follows.
  endGridAt: (time: number) => void
  updateGridSegment: (id: string, patch: Partial<Omit<GridSegment, 'id'>>) => void
  // Tap-along: lay (or, with `id`, refine) a segment from a run of taps whose
  // first fell on a downbeat. Returns the segment's id for the next tap.
  layGridFromTaps: (start: number, bpm: number, id?: string | null) => string | null
  removeGridSegment: (id: string) => void
  // Beat matching against the click track (lib/metronome.ts). Each acts on
  // the grid row at `time` (or the last before it). Tempo steps keep the row's
  // first downbeat in place; a nudge moves the whole row earlier or later;
  // pinning sets the tempo so the downbeat nearest `time` lands on it, and
  // returns the new tempo and how many bars in that downbeat is (null if
  // `time` is under a bar from the row's start).
  stepGridTempo: (time: number, deltaBpm: number) => void
  nudgeGrid: (time: number, seconds: number) => void
  pinDownbeat: (time: number) => { bpm: number; bars: number } | null
  // The document's times moved by `seconds`, as one undo step: all of them,
  // or one layer's, or those from a moment on (lib/listeningDelay.ts
  // shiftTimes): the repair for an analysis marked by ear with the
  // headphones' delay uncorrected. Returns why it couldn't, or null.
  shiftAllTimes: (seconds: number, scope?: ShiftScope) => string | null
}

