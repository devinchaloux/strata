import { LATEST } from '@/lib/releases'
import type { SaveBackTarget } from '@/lib/saveBack'
import { clampDelayMs } from '@/lib/listeningDelay'
import { readFace, readInk, type Face, type Ink } from '@/lib/appearance'
import { create } from 'zustand'
import type { YTPlayerState } from '@/lib/youtube'
import type { BlockType, Span } from '@/types/strata'
import type { MergeConflict } from '@/lib/mergeSpans'
import type { SnapMode } from '@/lib/beatGrid'
import type { ColumnChoice } from '@/lib/streamChart'
import { COPY_FIELDS, DEFAULT_COPY_FIELDS, type CopyField } from '@/lib/groupSpans'

/** The span Inspector's collapsible sections, top to bottom. */
export type InspectorSection = 'timing' | 'describe' | 'shape' | 'more'
export const INSPECTOR_SECTIONS: InspectorSection[] = ['timing', 'describe', 'shape', 'more']
/** What the quick-entry bar on the diagram sets, or off. */
export type QuickEntry = 'off' | 'type' | 'shape' | 'fill'

// Re-export so consumers don't need a separate import
export type { YTPlayerState }

/**
 * Open-merge-dialog state. Set when a merge has unresolved field conflicts; the
 * MergeConflictDialog renders from it. `draft` already carries the new span id
 * and all auto-resolved fields; the dialog fills the conflict fields on confirm.
 */
export interface MergeDialogState {
  layerId: string
  sourceIds: string[]
  draft: Span
  conflicts: MergeConflict[]
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PlayerStatus = 'uninitialized' | 'loading' | 'ready' | 'error'

/** A playback speed (lib/playbackRate.ts): a preset or a custom one. */
export type PlaybackRate = number

/**
 * Current zoom/scroll state of the shared timeline viewport. This is the one
 * place the timestamp→pixel formula is documented so every widget converts the
 * same way (decisions.md "ViewState").
 *
 * Since the Phase 2 zoom rework, 100% (zoom = 1) is a fixed physical scale of
 * BASE_PPS px/second, decoupled from viewport width and track duration:
 *
 *   pps = BASE_PPS * zoom
 *   px  = timestamp * pps - scrollOffset
 *
 * `scrollOffset` is in PIXELS (the SVG's horizontal translation), not seconds.
 * See lib/timeline.ts for BASE_PPS and the pure conversion helpers.
 */
export interface ViewState {
  zoom: number          // 1.0 = the standard fixed scale (BASE_PPS px/s); fit is a separate computed zoom
  scrollOffset: number  // viewport's left-edge scroll position, in pixels
  viewportWidth: number // pixel width of the timeline viewport
}

export interface AppMessage {
  title: string
  lines: string[]
}

/** A block's stretch of time, and what to call it ("Buildup", "0:42–0:58"). `cuts` are the column edges inside it, when it was selected by columns (lib/streamBlock.ts). */
export interface StreamRange {
  from: number
  to: number
  label: string
  cuts?: number[]
}

/** An edge of the Streams chart picked for ← and →: where it is, and the streams it moves in. */
export interface StreamEdge {
  t: number
  layerIds: string[]
}

export interface UIState {
  // Playback
  currentTime: number
  duration: number           // seconds; 0 until player is ready
  playbackState: YTPlayerState
  playbackRate: PlaybackRate
  playerStatus: PlayerStatus
  playerError: string | null

  // Timeline view
  zoom: number
  scrollOffset: number
  viewportWidth: number


  // Selection — multi-select set is the source of truth. Single-select call
  // sites read selectedSpanIds[0]. selectionAnchorId is the pivot for shift-range.
  selectedSpanIds: string[]
  selectionAnchorId: string | null
  hoveredSpanId: string | null
  activeLayerId: string | null

  // Point marker selection — mutually exclusive with span selection (the
  // Inspector shows one or the other). Selecting a marker clears span
  // selection and vice versa.
  selectedPointMarkerId: string | null

  // Local audio source — the picked File for a source of type "local".
  // Runtime-only: the document stores just the filename (browsers can't reopen
  // a path), so the analyst re-picks the file each session ("Locate audio…").
  audioFile: File | null

  // Panels
  // Where the YouTube player sits: docked under the transport bar, or as a
  // mini player in the work area's top-right corner. Never hidden and never
  // smaller than 200×200 — YouTube's embed rules require the player to stay
  // present at that minimum size (Devin, 2026-09-27).
  videoMini: boolean
  headersCollapsed: boolean // layer-header column collapsed to the icon rail

  // Merge conflict dialog (null = closed)
  mergeDialog: MergeDialogState | null

  // Link-source dialog — openable from the transport bar and document settings
  linkSourceOpen: boolean

  // Document settings dialog (also hosts the new-analysis setup modal).
  documentSettingsOpen: boolean

  // A message for the analyst that must be read and dismissed: a file that
  // couldn't open or save, or one that opened with warnings. Replaces errors
  // that used to go only to the developer console.
  appMessage: AppMessage | null

  // The export dialog (SVG / PNG of the Segments block).
  exportOpen: boolean

  // Snapping to the beat grid: the analyst's own default, off until they
  // choose otherwise, then remembered in this browser across files and visits.
  // A working preference, not part of the analysis, so never in the file
  // (docs/decisions.md, "Snapping Remembered as a Preference").
  snapMode: SnapMode
  // The click track (lib/metronome.ts): on for this visit only; its volume is
  // remembered in this browser. docs/decisions.md, "Click Track and Beat Matching".
  clickOn: boolean
  clickVolume: number
  // Colour-blind safe: quick fills drawn in their safe counterparts
  // (lib/palette.ts safeFill). A viewer's preference, remembered in this
  // browser, never in the file.
  colorblindSafe: boolean
  // The app's own ink and typeface (lib/appearance.ts): the reader's, remembered
  // in this browser, never in the file.
  ink: Ink
  face: Face
  // Listening delay (lib/listeningDelay.ts): how far behind the player these
  // headphones play, in ms, and whether it is taken off. The listener's, not
  // the analysis's: remembered in this browser, never in the file
  // (docs/decisions.md, "Listening Delay Is the Listener's").
  listeningDelayMs: number
  listeningDelayOn: boolean
  /** Whether a slowed or sped-up audio file keeps its pitch (lib/playbackRate.ts). Remembered in this browser; YouTube always keeps it. */
  keepPitch: boolean
  /** Vocabulary packs the analyst has switched on in the type picker (lib/vocabulary.ts). */
  enabledPacks: string[]
  /** The Libraries dialog (packs on or off, import, share). */
  librariesOpen: boolean
  /**
   * Set to open the Inspector's span Type picker (Quick pick's "/" or More…).
   * A flag the picker takes up and clears, so a request opens it once: as a
   * counter it reopened on every later mount of the picker.
   */
  typePickerPending: boolean
  /**
   * Set to open the Inspector's Fill colour picker (Quick pick Fills' More…).
   * A flag, not a counter: the picker may mount only after the request (the
   * tab switches with it), takes it up then, and clears it.
   */
  fillPickerPending: boolean
  /** Set to open the Inspector's Copy to layer picker (the span's right-click menu). A flag, like fillPickerPending. */
  copyPickerPending: boolean
  /** What Copy to layer takes along (lib/groupSpans.ts COPY_FIELDS), remembered in the browser. */
  copyFields: CopyField[]
  /** Which of the span Inspector's sections are open, remembered in the browser. */
  inspectorOpen: Record<InspectorSection, boolean>
  /** Whether the layer menu's Appearance section is open, remembered in the browser; closed for a first visit. */
  layerAppearanceOpen: boolean
  setLayerAppearanceOpen: (open: boolean) => void
  /** Set to scroll an opened section into view (More… from Quick pick); the count makes a repeat request new. */
  inspectorReveal: { section: InspectorSection; n: number } | null
  /** The quick-entry bar's mode, remembered in the browser. */
  quickEntry: QuickEntry
  setQuickEntry: (mode: QuickEntry) => void
  /** Reading view: the analysis laid out for reading, with editing off. */
  readingView: boolean
  /** What the reading view shows (view state; the file's own visibility is untouched). */
  readingShow: { commentary: boolean; diagram: boolean }
  // Layers the reader hid in the reading view (by id). The view's own choice,
  // like readingShow: the file's layer visibility is untouched.
  readingHiddenLayers: string[]
  // Lyrics in the commentary stack: also the analyst's remembered preference.
  showLyrics: boolean
  // The commentary being edited in place in the stack (CommentaryEditor):
  // "span:<id>" or "block:<id>", and the moment the stack is held at while
  // the box is open, so playback can't swap it away. Null when none is.
  commentaryEdit: { key: string; at: number } | null

  // A request for the player to jump to a time, from outside the transport
  // (e.g. a commentary link). PlayerDock owns the engine and carries it out;
  // `n` makes two requests for the same time distinct.
  seekRequest: { time: number; n: number; play?: boolean } | null
  // A time the timeline should bring into view if it's off screen: set by
  // every seek, so the view goes where the playhead went (useTimeline).
  revealRequest: { time: number; n: number } | null

  // Actions — playback
  setCurrentTime: (time: number) => void
  setDuration: (duration: number) => void
  setPlaybackState: (state: YTPlayerState) => void
  setPlaybackRate: (rate: PlaybackRate) => void
  setPlayerStatus: (status: PlayerStatus, error?: string | null) => void
  setAudioFile: (file: File | null) => void

  // Actions — timeline view
  setZoom: (zoom: number) => void
  /** Whether the timeline is fitted to the window, so it follows the window's width. An explicit zoom ends it (hooks/useTimeline.ts). */
  fitted: boolean
  setFitted: (fitted: boolean) => void
  setScrollOffset: (offset: number) => void
  setViewportWidth: (width: number) => void

  // Actions — selection
  selectSpan: (id: string | null) => void       // single select (replace); null clears
  toggleSpan: (id: string) => void               // ctrl/cmd-click: add/remove from set
  setSelection: (ids: string[], anchorId?: string | null) => void // shift-range / box-drag
  clearSelection: () => void
  hoverSpan: (id: string | null) => void
  setActiveLayer: (id: string | null) => void

  // Actions — point marker selection
  selectPointMarker: (id: string | null) => void

  // Actions — panels
  toggleVideoMini: () => void
  toggleHeadersCollapsed: () => void

  // Actions — merge dialog
  openMergeDialog: (state: MergeDialogState) => void
  closeMergeDialog: () => void

  // Actions — link-source dialog
  setLinkSourceOpen: (open: boolean) => void

  // Actions — document settings dialog
  setDocumentSettingsOpen: (open: boolean) => void
  showAppMessage: (title: string, lines: string[]) => void
  dismissAppMessage: () => void
  setExportOpen: (open: boolean) => void
  setSnapMode: (mode: SnapMode) => void
  /**
   * The first grid laid in this browser turns snapping to Beat, once: after
   * that the analyst's own choice holds (docs/decisions.md, "Fixes From a
   * First Analysis").
   */
  snapOnFirstGrid: () => void
  /**
   * The widget being edited (docs/decisions.md, "The Widget You're Editing"):
   * its block shows it, and its keys come first. A click in a block makes it the
   * one, except a click on a Segments section while Streams is ("Tools Reach
   * Across Widgets").
   */
  activeWidget: BlockType
  setActiveWidget: (type: BlockType) => void
  /**
   * Streams: the selected stream (row) and section. Selecting one clears
   * Segments' selection, and back. `streamSpanIds` holds every selected
   * section, `streamSpanId` the last of them; `streamLayerIds` every selected
   * stream, for grouping and for the boxes below.
   */
  streamLayerId: string | null
  streamSpanId: string | null
  streamSpanIds: string[]
  streamLayerIds: string[]
  selectStream: (layerId: string | null, spanId?: string | null) => void
  /** Several sections selected at once, such as the ones a merge kept. */
  selectStreamSpans: (ids: string[], layerId?: string | null) => void
  /** Shift-click on a stream's name: add it to the selected streams, or take it out. */
  toggleStreamLayer: (layerId: string) => void
  /**
   * The selected boxes of the Streams chart (docs/decisions.md, "Streams Is a
   * Chart You Fill In"): a stretch of time across the selected streams, silent
   * or not. `streamSpanIds` holds the sections it crosses. Null when the
   * selection is sections, or nothing.
   */
  streamRange: StreamRange | null
  selectStreamBlock: (range: StreamRange, layerIds: string[], layerId: string) => void
  /** The sections the boxes cross, worked out again after a change (StreamsBlock). */
  setStreamBlockSpans: (ids: string[]) => void
  /** The right-click menu asking the Inspector to open a section's picker. */
  streamPickerRequest: 'playing' | 'role' | null
  setStreamPickerRequest: (which: 'playing' | 'role' | null) => void
  /** A modal dialog is open: the corner video moves to the window's corner, so the dialog can sit in the middle. */
  dialogOpen: boolean
  setDialogOpen: (open: boolean) => void
  /** Streams: where B started a span that a second B will end; null when none is open. */
  streamPendingStart: number | null
  setStreamPendingStart: (t: number | null) => void
  /** Streams: what the chart's columns are (lib/streamChart.ts columnsAt). They follow the zoom until the analyst picks one division. */
  streamColumns: ColumnChoice
  setStreamColumns: (choice: ColumnChoice) => void
  /** Streams: the edge last clicked or dragged, which ← and → move. A new selection lets go of it. */
  streamEdge: StreamEdge | null
  setStreamEdge: (edge: StreamEdge | null) => void
  /** Streams: the quick picker beside the selection. Esc puts it away until the next selection. */
  streamPicker: boolean
  setStreamPicker: (shown: boolean) => void
  /** The play bar's place for the zoom controls, which WorkArea fills: it owns the timeline, and PlayerDock the bar. */
  zoomSlot: HTMLElement | null
  setZoomSlot: (el: HTMLElement | null) => void
  /** How wide the Inspector is, in pixels, dragged by its left edge. Remembered in the browser. */
  inspectorWidth: number
  setInspectorWidth: (width: number) => void
  /** Whether the beat grid's lines and the ruler's bar numbers show. Hiding keeps the grid and its snapping. Remembered in the browser. */
  gridShown: boolean
  setGridShown: (shown: boolean) => void
  setClickOn: (on: boolean) => void
  setClickVolume: (volume: number) => void
  setColorblindSafe: (on: boolean) => void
  setInk: (ink: Ink) => void
  setFace: (face: Face) => void
  setListeningDelayMs: (ms: number) => void
  setListeningDelayOn: (on: boolean) => void
  setKeepPitch: (on: boolean) => void
  setPackEnabled: (id: string, on: boolean) => void
  setLibrariesOpen: (open: boolean) => void
  requestTypePicker: () => void
  clearTypePickerRequest: () => void
  /** Shape & color tab, with the Fill picker open. */
  requestFillPicker: () => void
  clearFillPickerRequest: () => void
  requestCopyPicker: () => void
  clearCopyPickerRequest: () => void
  setCopyFields: (fields: CopyField[]) => void
  toggleInspectorSection: (section: InspectorSection) => void
  /** Open a section and scroll it into view. */
  openInspectorSection: (section: InspectorSection) => void
  /** Open this section alone, closing the others. */
  soloInspectorSection: (section: InspectorSection) => void
  setReadingView: (on: boolean) => void
  setReadingShow: (part: 'commentary' | 'diagram', on: boolean) => void
  setReadingLayerHidden: (layerId: string, hidden: boolean) => void
  clearReadingHiddenLayers: () => void
  setShowLyrics: (show: boolean) => void
  setCommentaryEdit: (edit: { key: string; at: number } | null) => void
  /** The address a shared analysis was opened from (?src=), or null. */
  sharedFrom: string | null
  setSharedFrom: (url: string | null) => void
  /**
   * Where Save to … sends the file (lib/saveBack.ts), and the load it belongs
   * to: only the analysis the host opened goes back to it, never one opened
   * or started afterwards.
   */
  saveBack: (SaveBackTarget & { loadId: number }) | null
  setSaveBack: (target: (SaveBackTarget & { loadId: number }) | null) => void

  // ── Embed mode (lib/embed.ts) ──
  /** Strata is running inside another page's iframe. */
  embed: boolean
  setEmbed: (on: boolean) => void
  /** A request to show a stretch of time: fit [start, end], or 100% from start when end is null. useTimeline carries it out. */
  viewRequest: { start: number; end: number | null; n: number } | null
  requestView: (start: number, end?: number | null) => void
  /** The focused stretch: the rest of the diagram is dimmed and playback loops here. */
  focusRange: { start: number; end: number } | null
  setFocusRange: (range: { start: number; end: number } | null) => void
  /** Bars in a hypermetric group for Fill with bars, Count and Elide (lib/hypermeter.ts). Session only. */
  barGroup: number
  setBarGroup: (n: number) => void
  /** Normalize's preview (lib/normalize.ts): where a run's boundaries would go, drawn over the layer, and, for Steady between ramps, where each steady stretch starts and ends. */
  normalizePreview: { layerId: string; times: number[]; corners?: number[] } | null
  setNormalizePreview: (preview: { layerId: string; times: number[]; corners?: number[] } | null) => void
  /**
   * A corner of the tempo map dragged on the diagram (docs/decisions.md,
   * "Normalize Reads in BPM"): corner `i` (after the map's i-th stretch) to
   * the run's boundary `to`. The Normalize strip owns the map and applies it.
   */
  /**
   * Where the tempo map's corners may sit (docs/decisions.md, "Tempo-Map
   * Corners on Another Layer"): a Segments layer's id, so corners land only on
   * its lines, or null for any bar. One choice for Normalize, the Tempo widget
   * and exported figures, so they draw the same map. Session only.
   */
  mapCornerLayerId: string | null
  setMapCornerLayerId: (id: string | null) => void
  normalizeCornerMove: { i: number; to: number; n: number } | null
  requestNormalizeCornerMove: (i: number, to: number) => void
  /** Normalize's mode (docs/decisions.md, "Where Controls Live"): the bars it is open on, or null when closed. */
  normalizing: string[] | null
  /**
   * The block Normalize was opened from, whose tool row it sits under until it
   * is left, whichever block is clicked meanwhile (its corners drag on the
   * diagram, in Segments).
   */
  normalizingIn: 'segmentation' | 'tempo'
  setNormalizing: (spanIds: string[] | null, from?: 'segmentation' | 'tempo') => void
  /**
   * A short message at the foot of the screen after an action from a menu
   * changes the document, with Undo (docs/decisions.md, "Menus Are Names").
   * `n` counts messages, so the same text shown twice restarts its timer.
   */
  toast: { text: string; undo: boolean; n: number } | null
  showToast: (text: string, options?: { undo?: boolean }) => void
  clearToast: () => void
  /** The bar layer to offer Tempo for, just after it became one (docs/decisions.md, "Where Controls Live"). Session only. */
  tempoOffer: string | null
  setTempoOffer: (layerId: string | null) => void
  /** Until this time (ms), playback doesn't scroll the timeline: the reader has panned it by hand. */
  followHoldUntil: number
  holdFollow: (ms: number) => void
  /** A request to play or pause, from outside the transport (an embed's page). PlayerDock carries it out. */
  playRequest: { play: boolean; n: number } | null
  /** Re-taps of each boundary this session, by retapKey (lib/retap.ts): times in seconds. Cleared when another analysis loads. */
  retaps: Record<string, number[]>
  /** Add a re-tap and return the boundary's taps so far. */
  addRetap: (key: string, time: number) => number[]
  clearRetaps: () => void
  clearRetap: (key: string) => void
  requestPlay: (play: boolean) => void
  /** How Strata works is open. It takes the YouTube player off the page until it closes (docs/decisions.md, "Help Is a Page"). */
  helpOpen: boolean
  /** Which of Help's two pages shows: the guide, or What's new. */
  helpPage: 'guide' | 'news'
  setHelpOpen: (open: boolean, page?: 'guide' | 'news') => void
  /** The release whose notes this browser has seen in Help; the Help menu shows a dot until it's the latest. */
  whatsNewSeen: string | null
  shareOpen: boolean
  setShareOpen: (open: boolean) => void
  requestSeek: (time: number, play?: boolean) => void
  requestReveal: (time: number) => void
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

const SNAP_KEY = 'strata:snapMode'
const GRID_SHOWN_KEY = 'strata:gridShown'
const CLICK_VOLUME_KEY = 'strata:clickVolume'
const COLORBLIND_KEY = 'strata:colorblindSafe'
const INK_KEY = 'strata:ink'
const FACE_KEY = 'strata:face'
const LYRICS_KEY = 'strata:showLyrics'
const PACKS_KEY = 'strata:packs'
const QUICK_KEY = 'strata:quickEntry'
const DELAY_MS_KEY = 'strata:listeningDelayMs'
const DELAY_ON_KEY = 'strata:listeningDelayOn'
const KEEP_PITCH_KEY = 'strata:keepPitch'
const WHATS_NEW_KEY = 'strata:whatsNewSeen'
const INSPECTOR_WIDTH_KEY = 'strata:inspectorWidth'
/** The Inspector's width until it is dragged, and how narrow and wide it goes. */
export const INSPECTOR_WIDTH = 288
export const INSPECTOR_RANGE = [260, 640] as const
const clampInspector = (w: number) => Math.round(Math.max(INSPECTOR_RANGE[0], Math.min(INSPECTOR_RANGE[1], w)))

// Preferences live in this browser's storage; a blocked store (a private
// window) just means the default each visit.
function readPreference(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function writePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // The choice lasts this visit only.
  }
}

/** The analyst's remembered snap choice; Off for a first visit or anything unreadable. */
function readSnapPreference(): SnapMode {
  const v = readPreference(SNAP_KEY)
  return v === 'beat' || v === 'bar' ? v : 'off'
}

/** The remembered click volume, 0–1; 0.6 for a first visit or anything unreadable. */
function readClickVolume(): number {
  const v = Number(readPreference(CLICK_VOLUME_KEY))
  return readPreference(CLICK_VOLUME_KEY) != null && Number.isFinite(v) && v >= 0 && v <= 1 ? v : 0.6
}

const INSPECTOR_KEY = 'strata:inspectorOpen'
/** The remembered open sections; Timing and Describe open for a first visit. */
function readInspectorOpen(): Record<InspectorSection, boolean> {
  const raw = readPreference(INSPECTOR_KEY)
  const open = raw == null ? ['timing', 'describe'] : raw.split(',')
  return Object.fromEntries(INSPECTOR_SECTIONS.map((id) => [id, open.includes(id)])) as Record<InspectorSection, boolean>
}
function writeInspectorOpen(open: Record<InspectorSection, boolean>) {
  writePreference(INSPECTOR_KEY, INSPECTOR_SECTIONS.filter((id) => open[id]).join(','))
}

const LAYER_APPEARANCE_KEY = 'strata:layerAppearanceOpen'

const COPY_FIELDS_KEY = 'strata:copyFields'
/** The remembered Copy to layer choice; the defaults (lyrics, notes and commentary off) for a first visit. */
function readCopyFields(): CopyField[] {
  const raw = readPreference(COPY_FIELDS_KEY)
  if (raw == null) return DEFAULT_COPY_FIELDS
  return raw.split(',').filter((f): f is CopyField => COPY_FIELDS.some((c) => c.id === f))
}

const NO_PICKER_REQUEST = { typePickerPending: false, fillPickerPending: false, copyPickerPending: false }
/** A new selection in Streams: the quick picker comes back, and the last edge is let go of. */
const FRESH_SELECTION = { streamEdge: null as StreamEdge | null, streamPicker: true }
/**
 * What selecting in Segments does to the widget being edited (docs/decisions.md,
 * "Tools Reach Across Widgets"). While Streams is being edited it stays so: only
 * its selected boxes and edge are let go, and the stream in hand, and a section
 * B has started, carry on. Otherwise Segments becomes the one.
 */
const segmentsSelected = (s: { activeWidget: BlockType }) => ({
  streamSpanId: null,
  streamSpanIds: [] as string[],
  streamRange: null,
  streamEdge: null as StreamEdge | null,
  ...(s.activeWidget === 'streams' ? {} : { activeWidget: 'segmentation' as BlockType, streamLayerIds: [] as string[], streamPendingStart: null }),
})

const useUIStore = create<UIState>()((set, get) => ({
  currentTime: 0,
  duration: 0,
  playbackState: 'unstarted',
  playbackRate: 1,
  playerStatus: 'uninitialized',
  playerError: null,

  zoom: 1,
  scrollOffset: 0,
  viewportWidth: 0,
  fitted: true,


  selectedSpanIds: [],
  selectionAnchorId: null,
  hoveredSpanId: null,
  activeLayerId: null,
  selectedPointMarkerId: null,

  audioFile: null,

  // The corner mini player by default, so the linked video shows as soon as a
  // new analysis starts; the dock button moves it below the play bar.
  videoMini: true,
  headersCollapsed: false,

  mergeDialog: null,
  linkSourceOpen: false,
  documentSettingsOpen: false,
  appMessage: null,
  exportOpen: false,
  snapMode: readSnapPreference(),
  gridShown: readPreference(GRID_SHOWN_KEY) !== 'false',
  activeWidget: 'segmentation',
  streamLayerId: null,
  streamSpanId: null,
  streamSpanIds: [],
  streamLayerIds: [],
  streamRange: null,
  streamPickerRequest: null,
  dialogOpen: false,
  streamPendingStart: null,
  streamColumns: 'zoom',
  streamEdge: null,
  streamPicker: true,
  clickOn: false,
  clickVolume: readClickVolume(),
  colorblindSafe: readPreference(COLORBLIND_KEY) === 'on',
  ink: readInk(readPreference(INK_KEY)),
  face: readFace(readPreference(FACE_KEY)),
  listeningDelayMs: clampDelayMs(Number(readPreference(DELAY_MS_KEY) ?? 0)),
  listeningDelayOn: readPreference(DELAY_ON_KEY) === 'on',
  keepPitch: readPreference(KEEP_PITCH_KEY) !== 'off',
  // On unless the analyst has turned it off (docs/decisions.md, "Lyrics Show in the Editor").
  showLyrics: readPreference(LYRICS_KEY) !== 'off',
  commentaryEdit: null,
  enabledPacks: (readPreference(PACKS_KEY) ?? '').split(',').filter(Boolean),
  librariesOpen: false,
  typePickerPending: false,
  fillPickerPending: false,
  copyPickerPending: false,
  copyFields: readCopyFields(),
  inspectorOpen: readInspectorOpen(),
  layerAppearanceOpen: readPreference(LAYER_APPEARANCE_KEY) === '1',
  setLayerAppearanceOpen: (open) => {
    writePreference(LAYER_APPEARANCE_KEY, open ? '1' : '0')
    set({ layerAppearanceOpen: open })
  },
  inspectorReveal: null,
  quickEntry: (['off', 'type', 'shape', 'fill'] as const).find((m) => m === readPreference(QUICK_KEY)) ?? 'type',
  setQuickEntry: (mode) => {
    writePreference(QUICK_KEY, mode)
    set({ quickEntry: mode })
  },
  readingView: false,
  readingShow: { commentary: true, diagram: true },
  readingHiddenLayers: [],
  seekRequest: null,
  revealRequest: null,

  setCurrentTime: (time) => set({ currentTime: time }),
  setDuration: (duration) => set({ duration }),
  setPlaybackState: (playbackState) => set({ playbackState }),
  setPlaybackRate: (rate) => set({ playbackRate: rate }),
  setPlayerStatus: (status, error = null) => set({ playerStatus: status, playerError: error }),
  setAudioFile: (file) => set({ audioFile: file }),

  setZoom: (zoom) => set({ zoom }),
  setFitted: (fitted) => set({ fitted }),
  setScrollOffset: (offset) => set({ scrollOffset: offset }),
  setViewportWidth: (width) => set({ viewportWidth: width }),


  // A new selection drops any picker request not yet taken up (typePickerPending,
  // fillPickerPending), so one can't open a picker on a later span.
  selectSpan: (id) =>
    set((s) => ({
      selectedSpanIds: id ? [id] : [],
      selectionAnchorId: id,
      selectedPointMarkerId: null,
      ...NO_PICKER_REQUEST,
      ...(id ? segmentsSelected(s) : {}),
    })),
  toggleSpan: (id) =>
    set((s) => ({
      selectedSpanIds: s.selectedSpanIds.includes(id)
        ? s.selectedSpanIds.filter((x) => x !== id)
        : [...s.selectedSpanIds, id],
      selectionAnchorId: id,
      selectedPointMarkerId: null,
      ...NO_PICKER_REQUEST,
      ...segmentsSelected(s),
    })),
  setSelection: (ids, anchorId) =>
    set((s) => ({
      selectedSpanIds: ids,
      selectionAnchorId: anchorId !== undefined ? anchorId : ids[ids.length - 1] ?? null,
      selectedPointMarkerId: null,
      ...NO_PICKER_REQUEST,
      ...(ids.length ? segmentsSelected(s) : {}),
    })),
  clearSelection: () =>
    set({ selectedSpanIds: [], selectionAnchorId: null, selectedPointMarkerId: null, streamSpanId: null, streamSpanIds: [], streamLayerIds: [], streamRange: null, streamEdge: null, ...NO_PICKER_REQUEST }),
  hoverSpan: (id) => set({ hoveredSpanId: id }),
  setActiveLayer: (id) => set({ activeLayerId: id }),

  selectPointMarker: (id) =>
    set({ selectedPointMarkerId: id, selectedSpanIds: [], selectionAnchorId: null }),

  toggleVideoMini: () => set((s) => ({ videoMini: !s.videoMini })),
  toggleHeadersCollapsed: () => set((s) => ({ headersCollapsed: !s.headersCollapsed })),

  openMergeDialog: (state) => set({ mergeDialog: state }),
  closeMergeDialog: () => set({ mergeDialog: null }),

  setLinkSourceOpen: (open) => set({ linkSourceOpen: open }),
  setDocumentSettingsOpen: (open) => set({ documentSettingsOpen: open }),
  showAppMessage: (title, lines) => set({ appMessage: { title, lines } }),
  dismissAppMessage: () => set({ appMessage: null }),
  setExportOpen: (open) => set({ exportOpen: open }),
  setCommentaryEdit: (edit) => set({ commentaryEdit: edit }),
  setShowLyrics: (show) => {
    writePreference(LYRICS_KEY, show ? 'on' : 'off')
    set({ showLyrics: show })
  },
  sharedFrom: null,
  setSharedFrom: (url) => set({ sharedFrom: url }),
  saveBack: null,
  setSaveBack: (target) => set({ saveBack: target }),
  embed: false,
  setEmbed: (on) => set({ embed: on }),
  viewRequest: null,
  requestView: (start, end = null) => set((s) => ({ viewRequest: { start, end, n: (s.viewRequest?.n ?? 0) + 1 } })),
  focusRange: null,
  barGroup: 4,
  setFocusRange: (range) => set({ focusRange: range }),
  setBarGroup: (n) => set({ barGroup: Math.max(1, Math.min(16, Math.round(n))) }),
  normalizePreview: null,
  setNormalizePreview: (normalizePreview) => set({ normalizePreview }),
  mapCornerLayerId: null,
  setMapCornerLayerId: (mapCornerLayerId) => set({ mapCornerLayerId }),
  normalizeCornerMove: null,
  requestNormalizeCornerMove: (i, to) => set((s) => ({ normalizeCornerMove: { i, to, n: (s.normalizeCornerMove?.n ?? 0) + 1 } })),
  toast: null,
  showToast: (text, options) => set((s) => ({ toast: { text, undo: options?.undo ?? true, n: (s.toast?.n ?? 0) + 1 } })),
  clearToast: () => set({ toast: null }),
  tempoOffer: null,
  setTempoOffer: (tempoOffer) => set({ tempoOffer }),
  normalizing: null,
  normalizingIn: 'segmentation',
  setNormalizing: (normalizing, normalizingIn = 'segmentation') => set(normalizing ? { normalizing, normalizingIn } : { normalizing: null, normalizePreview: null }),
  followHoldUntil: 0,
  holdFollow: (ms) => set({ followHoldUntil: Date.now() + ms }),
  playRequest: null,
  retaps: {},
  addRetap: (key, time) => {
    const taps = [...(get().retaps[key] ?? []), time]
    set((s) => ({ retaps: { ...s.retaps, [key]: taps } }))
    return taps
  },
  clearRetaps: () => set({ retaps: {} }),
  clearRetap: (key) => set((s) => ({ retaps: Object.fromEntries(Object.entries(s.retaps).filter(([k]) => k !== key)) })),
  requestPlay: (play) => set((s) => ({ playRequest: { play, n: (s.playRequest?.n ?? 0) + 1 } })),
  helpOpen: false,
  helpPage: 'guide',
  setHelpOpen: (open, helpPage = 'guide') => {
    if (!open) return set({ helpOpen: false })
    // Only What's new counts as seeing it.
    if (helpPage === 'news') writePreference(WHATS_NEW_KEY, LATEST.version)
    set({ helpOpen: true, helpPage, ...(helpPage === 'news' ? { whatsNewSeen: LATEST.version } : {}) })
  },
  zoomSlot: null,
  setZoomSlot: (zoomSlot) => set({ zoomSlot }),
  inspectorWidth: clampInspector(Number(readPreference(INSPECTOR_WIDTH_KEY)) || INSPECTOR_WIDTH),
  setInspectorWidth: (width) => {
    const inspectorWidth = clampInspector(width)
    writePreference(INSPECTOR_WIDTH_KEY, String(inspectorWidth))
    set({ inspectorWidth })
  },
  whatsNewSeen: readPreference(WHATS_NEW_KEY),
  shareOpen: false,
  setShareOpen: (open) => set({ shareOpen: open }),
  setActiveWidget: (activeWidget) => set(activeWidget === 'streams' ? { activeWidget } : { activeWidget, streamPendingStart: null }),
  selectStream: (streamLayerId, spanId = null) =>
    set({
      streamLayerId,
      streamSpanId: spanId,
      streamSpanIds: spanId ? [spanId] : [],
      streamLayerIds: streamLayerId ? [streamLayerId] : [],
      streamRange: null,
      ...FRESH_SELECTION,
      activeWidget: 'streams',
      selectedSpanIds: [],
      selectionAnchorId: null,
      selectedPointMarkerId: null,
      ...NO_PICKER_REQUEST,
    }),
  selectStreamSpans: (ids, layerId) =>
    set((s) => ({
      streamLayerId: layerId === undefined ? s.streamLayerId : layerId,
      streamSpanId: ids[ids.length - 1] ?? null,
      streamSpanIds: ids,
      streamRange: null,
      ...FRESH_SELECTION,
      activeWidget: 'streams',
      selectedSpanIds: [],
      selectionAnchorId: null,
      selectedPointMarkerId: null,
      ...NO_PICKER_REQUEST,
    })),
  toggleStreamLayer: (layerId) =>
    set((s) => {
      const has = s.streamLayerIds.includes(layerId)
      const ids = has ? s.streamLayerIds.filter((x) => x !== layerId) : [...s.streamLayerIds, layerId]
      return { ...(ids.length ? {} : { streamRange: null }), streamLayerIds: ids, streamLayerId: has ? (ids[ids.length - 1] ?? null) : layerId, streamSpanId: null, streamSpanIds: [], ...FRESH_SELECTION, activeWidget: 'streams', selectedSpanIds: [], selectionAnchorId: null, selectedPointMarkerId: null }
    }),
  setStreamPendingStart: (streamPendingStart) => set({ streamPendingStart }),
  selectStreamBlock: (streamRange, streamLayerIds, streamLayerId) =>
    set({
      streamRange,
      streamLayerIds,
      streamLayerId,
      streamSpanId: null,
      streamSpanIds: [],
      ...FRESH_SELECTION,
      activeWidget: 'streams',
      selectedSpanIds: [],
      selectionAnchorId: null,
      selectedPointMarkerId: null,
      ...NO_PICKER_REQUEST,
    }),
  setStreamBlockSpans: (ids) => set({ streamSpanIds: ids, streamSpanId: ids[ids.length - 1] ?? null }),
  setStreamPickerRequest: (streamPickerRequest) => set({ streamPickerRequest }),
  setDialogOpen: (dialogOpen) => set({ dialogOpen }),
  setStreamColumns: (streamColumns) => set({ streamColumns }),
  setStreamEdge: (streamEdge) => set({ streamEdge }),
  setStreamPicker: (streamPicker) => set({ streamPicker }),
  setGridShown: (gridShown) => {
    writePreference(GRID_SHOWN_KEY, String(gridShown))
    set({ gridShown })
  },
  setSnapMode: (mode) => {
    writePreference(SNAP_KEY, mode)
    set({ snapMode: mode })
  },
  snapOnFirstGrid: () => {
    if (readPreference(SNAP_KEY) === null) get().setSnapMode('beat')
  },
  setClickOn: (on) => set({ clickOn: on }),
  setColorblindSafe: (on) => {
    writePreference(COLORBLIND_KEY, on ? 'on' : 'off')
    set({ colorblindSafe: on })
  },
  setInk: (ink) => {
    writePreference(INK_KEY, ink)
    set({ ink })
  },
  setFace: (face) => {
    writePreference(FACE_KEY, face)
    set({ face })
  },
  setListeningDelayMs: (ms) => {
    const v = clampDelayMs(ms)
    writePreference(DELAY_MS_KEY, String(v))
    set({ listeningDelayMs: v })
  },
  setListeningDelayOn: (on) => {
    writePreference(DELAY_ON_KEY, on ? 'on' : 'off')
    set({ listeningDelayOn: on })
  },
  setKeepPitch: (on) => {
    writePreference(KEEP_PITCH_KEY, on ? 'on' : 'off')
    set({ keepPitch: on })
  },
  setClickVolume: (volume) => {
    writePreference(CLICK_VOLUME_KEY, String(volume))
    set({ clickVolume: volume })
  },
  setPackEnabled: (id, on) =>
    set((s) => {
      const enabledPacks = on ? [...new Set([...s.enabledPacks, id])] : s.enabledPacks.filter((p) => p !== id)
      writePreference(PACKS_KEY, enabledPacks.join(','))
      return { enabledPacks }
    }),
  setLibrariesOpen: (open) => set({ librariesOpen: open }),
  requestTypePicker: () => set({ typePickerPending: true }),
  clearTypePickerRequest: () => set({ typePickerPending: false }),
  requestFillPicker: () =>
    set((s) => {
      const inspectorOpen = { ...s.inspectorOpen, shape: true }
      writeInspectorOpen(inspectorOpen)
      return { fillPickerPending: true, inspectorOpen, inspectorReveal: { section: 'shape', n: (s.inspectorReveal?.n ?? 0) + 1 } }
    }),
  clearFillPickerRequest: () => set({ fillPickerPending: false }),
  requestCopyPicker: () => set({ copyPickerPending: true }),
  clearCopyPickerRequest: () => set({ copyPickerPending: false }),
  setCopyFields: (fields) => {
    writePreference(COPY_FIELDS_KEY, fields.join(','))
    set({ copyFields: fields })
  },
  toggleInspectorSection: (section) =>
    set((s) => {
      const inspectorOpen = { ...s.inspectorOpen, [section]: !s.inspectorOpen[section] }
      writeInspectorOpen(inspectorOpen)
      return { inspectorOpen }
    }),
  soloInspectorSection: (section) =>
    set(() => {
      const inspectorOpen = Object.fromEntries(INSPECTOR_SECTIONS.map((id) => [id, id === section])) as Record<InspectorSection, boolean>
      writeInspectorOpen(inspectorOpen)
      return { inspectorOpen }
    }),
  openInspectorSection: (section) =>
    set((s) => {
      const inspectorOpen = { ...s.inspectorOpen, [section]: true }
      writeInspectorOpen(inspectorOpen)
      return { inspectorOpen, inspectorReveal: { section, n: (s.inspectorReveal?.n ?? 0) + 1 } }
    }),
  // Switching views also closes any commentary editor: an open one holds the
  // stack at one moment, which would freeze reading during playback.
  setReadingView: (on) =>
    set({ readingView: on, selectedSpanIds: [], selectionAnchorId: null, selectedPointMarkerId: null, commentaryEdit: null }),
  setReadingShow: (part, on) => set((s) => ({ readingShow: { ...s.readingShow, [part]: on } })),
  setReadingLayerHidden: (layerId, hidden) =>
    set((s) => ({
      readingHiddenLayers: hidden
        ? [...s.readingHiddenLayers.filter((id) => id !== layerId), layerId]
        : s.readingHiddenLayers.filter((id) => id !== layerId),
    })),
  clearReadingHiddenLayers: () => set({ readingHiddenLayers: [] }),
  requestSeek: (time, play) => set((s) => ({ seekRequest: { time, n: (s.seekRequest?.n ?? 0) + 1, play } })),
  requestReveal: (time) => set((s) => ({ revealRequest: { time, n: (s.revealRequest?.n ?? 0) + 1 } })),
}))

export { useUIStore }
