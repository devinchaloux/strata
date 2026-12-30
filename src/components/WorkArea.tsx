/**
 * WorkArea — the segmentation *widget*: a bounded block of a widget top bar,
 * the layer-header column, and the stack of form layers, sitting on the shared
 * timeline ruler.
 *
 * The widget defines its own upper boundary (the top bar) rather than claiming
 * the empty space above it — that space belongs to other widgets that stack on
 * the timeline. The whole block bottom-anchors onto the ruler.
 *
 * Alignment invariant (Phase 0.4 §1 / Phase 0.7 §2): the ruler's zero begins at
 * the same x as the left edge of the span content area; both the layer stack and
 * the ruler sit to the right of a fixed-width header column.
 *
 * Visibility: hidden layers reclaim their vertical slot entirely (so the diagram
 * reads as a complete graphic), and surface as "show" chips in the top bar.
 * Stacking order is macro-on-top (highest displayOrder at the top).
 *
 * The block's parts live in ./workArea/: the layer headers, the top bar, the
 * zoom controls, each block's own controls, and the widget strip.
 */

import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import { ChevronsLeft, ChevronsRight, EyeOff } from 'lucide-react'
import { TempoBlock } from '@/widgets/tempo/TempoBlock'
import { StreamsBlock, StreamsSettings } from '@/widgets/streams/StreamsBlock'
import { widgetBlocks } from '@/lib/widgets'
import { useDocumentStore } from '@/store/documentStore'
import { startsEditing } from '@/lib/startsEditing'
import { useUIStore } from '@/store/uiStore'
import { useTimeline } from '@/hooks/useTimeline'
import { computeFitZoom } from '@/lib/timeline'
import { TimelineAxis } from './TimelineAxis'
import { SegmentLayers } from './SegmentLayers'
import { locateAudio } from '@/store/locateAudio'
import { QuickSetup } from './QuickSetup'
import { VIDEO_MINI_WIDTH } from './PlayerDock'
import { CommentaryPanel } from '@/widgets/written-analysis/CommentaryPanel'
import { segmentSpans, analysisLayers, quickSetupLayer } from '@/lib/layers'
import { stackHeight } from '@/lib/segmentShape'
import { markerBandHeight } from '@/lib/markerBand'
import { HEADER_WIDTH_RAIL, layerHeaderWidth, measureLabel } from '@/lib/layerHeader'
import type { Layer, WidgetBlock } from '@/types/strata'
import { usePhone } from '@/hooks/usePhone'
import { LayerHeaders } from './workArea/LayerHeaders'
import { ZoomControls } from './workArea/ZoomControls'
import { WidgetTopBar } from './workArea/WidgetTopBar'
import { BlockControls } from './workArea/BlockControls'
import { WidgetStrip } from './workArea/WidgetStrip'


// The most of a phone's screen the layer stack takes in the reading view; past
// it the layers scroll. A third of the screen leaves room for the video, what's
// playing and the play bar, however many layers an analysis has.
const PHONE_STACK_MAX = '35dvh'

// ---------------------------------------------------------------------------
// WorkArea
// ---------------------------------------------------------------------------

/**
 * The names' column is measured in the app's typeface (lib/layerHeader.ts), so
 * draw again once a newly chosen one has loaded.
 */
function useRedrawOnFont() {
  const face = useUIStore((s) => s.face)
  const [, redraw] = useState(0)
  useEffect(() => {
    let live = true
    // Absent in jsdom.
    void document.fonts
      ?.load(`500 12px ${getComputedStyle(document.body).fontFamily}`)
      .then(() => live && redraw((n) => n + 1))
      .catch(() => {}) // Offline: the fallback face was measured already.
    return () => {
      live = false
    }
  }, [face])
}

export function WorkArea() {
  useRedrawOnFont()
  const doc = useDocumentStore((s) => s.document)
  const collapsed = useUIStore((s) => s.headersCollapsed)
  const toggleCollapsed = useUIStore((s) => s.toggleHeadersCollapsed)
  // Timeline state lives here so the zoom controls can render in the widget top
  // bar while the ruler (TimelineAxis) renders below. One shared instance.
  const timeline = useTimeline()
  const reading = useUIStore((s) => s.readingView)
  const audioFile = useUIStore((s) => s.audioFile)
  const videoMini = useUIStore((s) => s.videoMini)
  const activeLayerId = useUIStore((s) => s.activeLayerId)
  const showDiagram = useUIStore((s) => !s.readingView || s.readingShow.diagram)
  // On a phone the reading view is one screen shared by bands (what's playing,
  // the diagram, later widgets), each scrolling inside its share; the diagram's
  // layers scroll up and down past PHONE_STACK_MAX while the ruler stays put.
  const embed = useUIStore((s) => s.embed)
  // Layers the reader hid in the reading view (the file's visibility is untouched).
  const readingHidden = useUIStore((s) => s.readingHiddenLayers)
  // The widget being edited (docs/decisions.md, "The Widget You're Editing").
  const activeWidget = useUIStore((s) => s.activeWidget)
  const setActiveWidget = useUIStore((s) => s.setActiveWidget)
  const phoneReading = usePhone() && reading && !embed
  const zoomSlot = useUIStore((s) => s.zoomSlot)
  if (!doc) return null

  const fitZoom = computeFitZoom(timeline.duration, timeline.viewportWidth)
  const zoomProps = {
    zoom: timeline.zoom,
    minZoomValue: timeline.minZoomValue,
    maxZoomValue: timeline.maxZoomValue,
    zoomIn: timeline.zoomIn,
    zoomOut: timeline.zoomOut,
    resetTo100: timeline.resetTo100,
    fitToWindow: timeline.fitToWindow,
    isFit: Math.abs(timeline.zoom - fitZoom) < 1e-3,
  }

  // Widgets as blocks (lib/widgets.ts): the Segments block's card and the other
  // blocks, top to bottom in the file's order, above the one shared ruler.
  const blocks = widgetBlocks(doc)
  const segmentsAt = blocks.findIndex((w) => w.type === 'segmentation')
  const segmentsHidden = !!blocks[segmentsAt]?.hidden
  // Which block is being edited shows only when there is more than one to tell apart.
  const shownBlocks = blocks.filter((w) => !w.hidden && (w.type === 'segmentation' || w.type === 'streams' || doc.layers.some((l) => l.type === w.type)))
  const segmentsEditing = !reading && activeWidget === 'segmentation' && shownBlocks.length > 1
  const renderBlock = (w: WidgetBlock, i: number) =>
    w.type === 'tempo' && !w.hidden ? (
      <div key="tempo" className="contents" onPointerDownCapture={(e) => !reading && startsEditing(e) && setActiveWidget('tempo')}>
        <TempoBlock
          headerWidth={headerWidth}
          reading={reading}
          editing={activeWidget === 'tempo'}
          controls={reading ? undefined : <BlockControls type="tempo" index={i} count={blocks.length} />}
        />
      </div>
    ) : w.type === 'streams' && !w.hidden ? (
      <StreamsBlock
        key="streams"
        headerWidth={headerWidth}
        reading={reading}
        controls={reading ? undefined : <BlockControls type="streams" index={i} count={blocks.length} settings={<StreamsSettings />} />}
      />
    ) : null

  // Macro-on-top; hidden layers are pulled out of the stack (slot reclaimed).
  // Only segmentation layers draw here. A layer of a type this build doesn't
  // know is kept in the document untouched (the loader warns about it).
  const sorted = doc.layers
    .filter((l) => l.type === 'segmentation')
    .sort((a, b) => b.displayOrder - a.displayOrder)
  const hiddenByReader = (l: Layer) => reading && readingHidden.includes(l.id)
  const visible = sorted.filter((l) => l.visibility && !hiddenByReader(l))
  // Hidden in this view only: each comes back from a chip in the reading bar.
  const readerHid = sorted.filter((l) => l.visibility && hiddenByReader(l))
  // Hidden commentary gets a chip too, so it comes back the same way a hidden
  // layer does (its Hide button is on the commentary itself).
  const hidden = [...sorted.filter((l) => !l.visibility), ...analysisLayers(doc).filter((l) => !l.visibility)]

  // The widget card must also make room for the marker band that SegmentLayers
  // draws below the stack, or the band is clipped by the card.
  const stackH = stackHeight(visible) + markerBandHeight(doc.pointMarkers, doc.vocabulary.pointMarkerTypes, timeline.pps)
  // As wide as the longest visible name needs (lib/layerHeader.ts). Measuring
  // a handful of names is cheap, so it runs each render rather than in a memo
  // (which couldn't sit below the early return above).
  const expandedWidth = layerHeaderWidth(visible.map((l) => l.label), measureLabel, reading ? 'reading' : 'editing')
  const headerWidth = collapsed ? HEADER_WIDTH_RAIL : expandedWidth
  const miniVideo = videoMini && !reading && doc.source.type === 'youtube' && !!doc.source.url
  // A linked analysis with no spans yet gets the quick setup (QuickSetup.tsx),
  // and so does an empty layer while it's the one being worked on, such as a
  // phrase layer just added (docs/decisions.md, "Fixes From a First Analysis").
  // A file made from an audio file opens without it: say so where the eye is
  // (docs/decisions.md, "Fixes From a First Analysis").
  const missingAudio = !reading && doc.source.type === 'local' && !!doc.source.filename && !audioFile
  const linked = !!doc.source.url || (doc.source.type === 'local' && !!doc.source.filename)
  const activeEmpty = doc.layers.find((l) => l.id === activeLayerId && l.type === 'segmentation' && segmentSpans(l).length === 0) ?? null
  const quickLayer = reading || !linked
    ? null
    : !doc.layers.some((l) => segmentSpans(l).length > 0)
      ? quickSetupLayer(doc, activeLayerId)
      : activeEmpty

  return (
    // px-2 insets the whole diagram (widget card + ruler) together, so the
    // ruler↔span alignment invariant is unaffected by the framing. The diagram
    // is BOTTOM-anchored (justify-end): the widget card + ruler sit just above the
    // transport, and the extra vertical room accumulates ABOVE — that blank space
    // is where additional widgets will stack as they're added.
    <div className="flex min-h-0 flex-1 flex-col justify-end px-2 pb-1">
      {/* The open area above the widget card (flex-1, so it shrinks as a tall
          layer stack claims the room). The written-analysis widget reads here;
          with no commentary yet it shows a one-line hint instead. */}
      <div
        className={`relative flex min-h-0 flex-1 overflow-y-auto ${reading ? 'items-start justify-start' : 'items-center justify-center'}`}
        // Keep the commentary out from under the corner mini player (PlayerDock).
        style={miniVideo ? { paddingRight: VIDEO_MINI_WIDTH + 24 } : undefined}
      >
        {/* The written-analysis widget reads here: the commentary for what's
            playing (see widgets/written-analysis/CommentaryPanel). Before
            any span exists, its hint is joined by the quick setup. */}
        {missingAudio && (
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
            <p role="status" className="pointer-events-auto flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-sm">
              Pick {doc.source.filename} again to play along: the audio stays on your computer, not in the file.
              <button
                type="button"
                onClick={() => void locateAudio()}
                className="shrink-0 rounded border border-border px-2 py-0.5 font-medium text-foreground hover:bg-accent"
              >
                Locate it
              </button>
            </p>
          </div>
        )}
        {quickLayer ? (
          <div className="flex flex-col items-center">
            <CommentaryPanel />
            <QuickSetup key={quickLayer.id} doc={doc} layer={quickLayer} named={quickLayer === activeEmpty && doc.layers.some((l) => segmentSpans(l).length > 0)} />
          </div>
        ) : (
          <CommentaryPanel />
        )}
      </div>

      {/* The widget is a framed card: the top bar (collapse / add / hidden
          chips) and the layer stack read as one object distinct from the shared
          timeline below. The border overlay (absolute, pointer-events-none, z-10)
          paints above the absolutely-positioned SegmentLayers SVG so all four edges
          are visible — an inset outline would be covered by the SVG on bottom/right. */}
      {/* Reading can hide the diagram; it stays mounted (hidden) so the
          timeline keeps its measurements. */}
      {/* data-touch-pan: a finger drags the diagram sideways here, and only
          here (hooks/useTouchPan). */}
      <div className={showDiagram ? 'contents' : 'hidden'} data-touch-pan>
      {!reading && <WidgetStrip blocks={blocks} zoom={null} />}
      {blocks.slice(0, segmentsAt).map((w, i) => renderBlock(w, i))}
      <div
        data-keeps-selection
        data-diagram-top
        className={`relative shrink-0 overflow-hidden bg-(--canvas) ${segmentsHidden ? 'hidden' : ''}`}
        style={{ marginBottom: 4 }}
        onPointerDownCapture={(e) => {
          if (reading || !startsEditing(e)) return
          // While Streams is being edited, a click on a section selects it and
          // Streams stays the one; a double-click (SegmentLayers) or a click
          // anywhere else in the block switches ("Tools Reach Across Widgets").
          if (activeWidget === 'streams' && e.button === 0 && (e.target as Element).closest('[data-span-id]')) return
          setActiveWidget('segmentation')
        }}
      >
        {/* Editing controls are off while reading. The reading view keeps
            zoom, so a reader can look closely at a passage and fit the whole
            track again; so does an embed (decisions.md, "Embed Zoom"). */}
        {!reading && (
          <WidgetTopBar
            hidden={hidden}
            blockControls={<BlockControls type="segmentation" index={segmentsAt} count={blocks.length} />}
            editing={segmentsEditing}
            showTools={activeWidget === 'segmentation' || shownBlocks.length === 1}
          />
        )}
        {/* Reading (and an embed) keeps two controls: the layer names'
            collapse, so a reader can give the diagram the room, and zoom. */}
        {/* Reading keeps one thing here: the chips for layers the reader hid.
            Collapse and zoom are shared, on the ruler below every block. */}
        {reading && readerHid.length > 0 && (
          <div className="flex shrink-0 items-center border-b px-2" style={{ height: 26, borderColor: 'var(--hairline)' }}>
            <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
              <span className="shrink-0 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                Hidden:
              </span>
              {readerHid.map((l) => (
                <button
                  key={l.id}
                  onClick={() => useUIStore.getState().setReadingLayerHidden(l.id, false)}
                  className="flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-accent"
                  style={{ color: 'var(--ink-muted)' }}
                  title={`Show ${l.label}`}
                >
                  <EyeOff size={11} />
                  <span className="max-w-[88px] truncate">{l.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className={phoneReading ? 'overflow-y-auto overscroll-contain' : undefined} style={phoneReading ? { maxHeight: PHONE_STACK_MAX } : undefined}>
          <div className="flex w-full" style={{ height: stackH }}>
            <LayerHeaders layers={visible} collapsed={collapsed} width={headerWidth} />
            <SegmentLayers layers={visible} />
          </div>
        </div>
        {/* The frame: strong while Segments is the widget being edited. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ border: segmentsEditing ? '2px solid var(--ink-primary)' : '1px solid var(--ruler)' }}
        />
      </div>

      {blocks.slice(segmentsAt + 1).map((w, k) => renderBlock(w, segmentsAt + 1 + k))}

      {/* Ruler row — offset cell matches header width so zero aligns with spans */}
      {/* The shared controls sit here, under every block (docs/decisions.md,
          "UI Pass After Streams"): collapsing the names in the offset cell, the
          names' own column. Zoom is in the play bar. */}
      <div className="flex shrink-0">
        {/* The clear 1px keeps the cell as wide as the names' column, whose edge is a line. */}
        <div
          className="flex shrink-0 items-start border-r border-transparent pl-1"
          style={{ width: headerWidth }}
        >
          <button
            onClick={toggleCollapsed}
            className="rounded p-0.5 hover:bg-accent"
            style={{ color: 'var(--ink-muted)' }}
            title={collapsed ? 'Show the names in every block' : 'Hide the names in every block'}
            aria-label={collapsed ? 'Show the names in every block' : 'Hide the names in every block'}
          >
            {collapsed ? <ChevronsRight size={15} /> : <ChevronsLeft size={15} />}
          </button>
        </div>
        <div className="relative min-w-0 flex-1">
          <TimelineAxis
            containerRef={timeline.containerRef}
            pps={timeline.pps}
            totalWidth={timeline.totalWidth}
            scrollOffset={timeline.scrollOffset}
            viewportWidth={timeline.viewportWidth}
            duration={timeline.duration}
            setScrollOffset={timeline.setScrollOffset}
            grid={doc.beatGrid}
          />
        </div>
      </div>
      {/* Zoom sits in the play bar, which PlayerDock draws; an embed, a
          phone held upright or a narrow window has no room for it there, so it keeps a row under the ruler, clear of
          the labels (docs/decisions.md, "Fixes From a First Analysis"). */}
      {zoomSlot && createPortal(<ZoomControls {...zoomProps} />, zoomSlot)}
      {!zoomSlot && (
        <div className="flex shrink-0 items-center justify-end pr-1" style={{ height: 22 }}>
          <ZoomControls {...zoomProps} />
        </div>
      )}
      </div>
    </div>
  )
}
