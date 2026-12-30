import { useRef, useEffect, useState, useCallback, useLayoutEffect } from 'react'
import { CircleAlert, ArrowDown, ArrowUp } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { usePhone, usePhoneSideways } from '@/hooks/usePhone'
import { useWidth } from '@/hooks/useWidth'
import { useUIStore } from '@/store/uiStore'
import { useYouTubePlayer } from '@/hooks/useYouTubePlayer'
import { useAudioPlayer } from '@/hooks/useAudioPlayer'
import { PlaybackSettingsMenu } from '@/components/PlaybackSettingsMenu'
import { formatRate, stepRate } from '@/lib/playbackRate'
import { extractVideoId, formatClock, isInputFocused } from '@/lib/youtube'
import { locateAudio } from '@/store/locateAudio'
import { setPlayerElement } from '@/lib/playerClearance'
import { snapToActiveGrid } from '@/store/snap'
import { handleStreamsKey } from '@/widgets/streams/keys'
import { retapKey, retapTarget, retapTime } from '@/lib/retap'
import { segmentSpans } from '@/lib/layers'
import { fitTaps, sortedSegments } from '@/lib/beatGrid'
import { ClickScheduler, beatsIn } from '@/lib/metronome'
import { beatMatch, beatMatchKey } from '@/store/beatMatch'
import { MetronomePopover } from './MetronomePopover'
import { newGestureKey, withHistoryGroup } from '@/store/history'
import { SeekBar } from './SeekBar'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { isTypingTarget } from '@/lib/typing'
import { registerKeys, SEGMENTS_KEYS, STREAMS_KEYS } from '@/store/keyRouter'

// ---------------------------------------------------------------------------
// Icons (inline SVG — no dependency on lucide-react)
// ---------------------------------------------------------------------------

function RewindIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="2" y="2" width="2" height="12" rx="0.5" />
      <path d="M12.5 2.5L6 8l6.5 5.5V2.5z" />
    </svg>
  )
}

function PlayIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M4.5 3L13 8 4.5 13V3z" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <rect x="3" y="2" width="3.5" height="12" rx="0.75" />
      <rect x="9.5" y="2" width="3.5" height="12" rx="0.75" />
    </svg>
  )
}

function SpinnerIcon() {
  return (
    <svg
      className="w-4 h-4 animate-spin"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <circle
        cx="8"
        cy="8"
        r="6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="25 11"
      />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Transport button
// ---------------------------------------------------------------------------

function TransportButton({
  onClick,
  disabled,
  title,
  children,
}: {
  onClick: () => void
  disabled?: boolean
  title: string
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className="p-1.5 rounded text-foreground
        hover:bg-accent hover:text-accent-foreground
        focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card
        disabled:opacity-40 disabled:pointer-events-none
        transition-colors"
    >
      {children}
    </button>
  )
}

// ---------------------------------------------------------------------------
// PlayerDock — source-agnostic transport bar + media panel
// ---------------------------------------------------------------------------

/**
 * YouTube's embed rules require the player's viewport to be at least 200×200
 * and the player to stay present, so the video can move but never collapse or
 * hide. It may scroll out of view (as an embed in a blog post does); it may not
 * be shrunk below this or removed.
 */
const VIDEO_MIN = 200
/** Mini player width: 16:9 at the minimum height (200). Exported so the commentary can keep clear of it. */
export const VIDEO_MINI_WIDTH = 356
/**
 * Docked below the fold it costs the work area nothing, so it gets the size
 * YouTube recommends for a 16:9 player (at least 480×270).
 */
const VIDEO_DOCKED_W = 480
const VIDEO_DOCKED_H = 270
// The reading view's video: wide enough to watch, leaving half the column for
// the commentary beside it. Exported so the commentary can make room for it.
export const READING_VIDEO_W = 'min(640px, 46%)'

/**
 * The bottom dock: transport bar plus the collapsible video panel. Source-
 * agnostic — it reads doc.source, activates the matching playback engine
 * (YouTube IFrame or HTML5 audio), and exposes one command surface to the
 * transport controls and keyboard shortcuts.
 *
 * Also owns two pieces of source-linking behavior:
 * - The link affordance: "Link video or audio" when the document has no
 *   playable source; Change source… in the ⚙ menu once linked; "Locate" when a local-source
 *   document needs its audio file re-picked this session.
 * - Duration adoption: when a document with duration 0 (fresh analysis) gets
 *   a source whose metadata reports a duration, that duration is adopted into
 *   the document — the timeline is dead without it. Swaps on a document with
 *   a real duration never touch it (span timestamps are recording-time truth).
 */
/** The narrowest play bar that zoom fits in. */
const ZOOM_ROOM = 580
/** Under this width a playback error shows as its icon alone, or it would push the ⚙ off the edge. */
const ERROR_ROOM = 480

export function PlayerDock() {
  const doc = useDocumentStore((s) => s.document)
  const loadId = useDocumentStore((s) => s.loadId)
  const updateMeta = useDocumentStore((s) => s.updateMeta)
  const addPointMarker = useDocumentStore((s) => s.addPointMarker)
  const setZoomSlot = useUIStore((s) => s.setZoomSlot)
  const selectPointMarker = useUIStore((s) => s.selectPointMarker)

  const {
    currentTime,
    duration,
    playbackState,
    playerStatus,
    playerError,
    videoMini,
    toggleVideoMini,
    readingView,
    embed,
    audioFile,
    setAudioFile,
    setLinkSourceOpen,
    dialogOpen,
  } = useUIStore()

  // A phone's reading view stacks in one screen (App): the video on top at
  // full width, the play bar at the foot.
  const phone = usePhone()
  const phoneReading = phone && readingView && !embed
  // Turned sideways, the video sits beside the diagram instead (index.css,
  // .sideways-grid), and the play bar has room for zoom.
  const sideways = usePhoneSideways()

  const source = doc?.source ?? null
  const sourceOffset = source?.sourceOffset ?? 0

  const videoId =
    source?.type === 'youtube' && source.url ? extractVideoId(source.url) : null
  const isLocal = source?.type === 'local' && !!source.filename
  // Linked = the document names a playable source (even if the local file
  // still needs locating this session).
  const isLinked = videoId != null || isLocal

  // A loaded document's audio File never survives into another document —
  // clear the runtime handle whenever a different document loads. Its
  // re-taps go too.
  useEffect(() => {
    setAudioFile(null)
    useUIStore.getState().clearRetaps()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadId])

  // Both engines are always mounted (hooks can't be conditional); exactly one
  // receives a non-null input, the other stays inert.
  const containerRef = useRef<HTMLDivElement>(null)

  // ── Video below the fold ──────────────────────────────────────────────────
  // Docked, the video sits under the work area, off-screen until scrolled to.
  // The Video button scrolls there and back; whether it's in view decides
  // which way it goes.
  const [videoEl, setVideoEl] = useState<HTMLDivElement | null>(null)
  const [videoInView, setVideoInView] = useState(false)
  useEffect(() => {
    if (!videoEl) return
    const io = new IntersectionObserver(([e]) => setVideoInView(e.intersectionRatio >= 0.5), {
      threshold: [0, 0.5, 1],
    })
    io.observe(videoEl)
    return () => io.disconnect()
  }, [videoEl])
  // Stable, so React calls it only when the element mounts or unmounts.
  const registerVideo = useCallback((el: HTMLDivElement | null) => {
    setPlayerElement(el)
    setVideoEl(el)
  }, [])
  function toggleVideoView() {
    if (videoInView) window.scrollTo({ top: 0, behavior: 'smooth' })
    else videoEl?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }
  // While Help is open the YouTube player is off the page, not hidden behind
  // it: the player is destroyed, and built again at the same time and rate,
  // paused, when Help closes (docs/decisions.md, "Help Is a Page").
  const helpOpen = useUIStore((s) => s.helpOpen)
  const shownVideoId = helpOpen ? null : videoId
  const ytEngine = useYouTubePlayer(containerRef, shownVideoId, sourceOffset, helpOpen)
  const audioEngine = useAudioPlayer(isLocal ? audioFile : null, sourceOffset)
  const sourceEngine = source?.type === 'local' ? audioEngine : ytEngine
  // Every seek (the seek bar, the keys, a seek request) also asks the timeline
  // to show where it landed (useTimeline): following during playback leaves a
  // view the reader scrolled away, so a seek is how the view comes back.
  const engine = {
    ...sourceEngine,
    seek: (t: number) => {
      sourceEngine.seek(t)
      useUIStore.getState().requestReveal(t)
    },
  }
  const engineRef = useRef(engine)
  // Written once the render commits, not while it runs (react-hooks/refs).
  useLayoutEffect(() => { engineRef.current = engine })

  const isReady = playerStatus === 'ready'
  const isPlaying = playbackState === 'playing'
  const isBuffering = playbackState === 'buffering'
  const isLoading = playerStatus === 'loading'

  const { play, pause, seek, setRate } = engine

  function handlePlayPause() {
    if (isPlaying) {
      pause()
    } else {
      play()
    }
  }

  // Place a point marker at the current playhead — document-level, so unlike
  // a boundary (B, which needs an active layer) this needs no layer context.
  function placeMarkerAtPlayhead() {
    const id = crypto.randomUUID()
    addPointMarker({ id, timestamp: snapToActiveGrid(engineRef.current.now()) })
    selectPointMarker(id)
  }

  // Seek requests from outside the transport (commentary links).
  const seekRequest = useUIStore((s) => s.seekRequest)
  useEffect(() => {
    if (!seekRequest || useUIStore.getState().playerStatus !== 'ready') return
    engineRef.current.seek(seekRequest.time)
    if (seekRequest.play && useUIStore.getState().playbackState !== 'playing') engineRef.current.play()
  }, [seekRequest])

  // Play or pause requests from outside the transport (an embed's page).
  const playRequest = useUIStore((s) => s.playRequest)
  useEffect(() => {
    if (!playRequest || useUIStore.getState().playerStatus !== 'ready') return
    if (playRequest.play) engineRef.current.play()
    else engineRef.current.pause()
  }, [playRequest])

  // ── Duration adoption ──────────────────────────────────────────────────────
  // Runs outside undo history (temporal pause): adopting the media's duration
  // is a system act on a fresh document, not an analyst edit to walk back.
  useEffect(() => {
    const d = useDocumentStore.getState().document
    if (!d || d.duration !== 0 || duration <= 0) return
    const temporal = useDocumentStore.temporal.getState()
    temporal.pause()
    updateMeta({ duration })
    temporal.resume()
  }, [duration, updateMeta])

  // ── Keyboard shortcuts (engine-agnostic) ──────────────────────────────────
  // K play/pause (as Space) · J back 10s · L forward 10s · Home rewind ·
  // Shift+< Shift+> slower, faster. Modifier check
  // matters: Ctrl+J is merge — without the guard both actions would fire.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isInputFocused()) return
      const ui = useUIStore.getState()
      if (ui.playerStatus !== 'ready') return
      const cmds = engineRef.current

      switch (e.key) {
        case 'k':
        case 'K':
          e.preventDefault()
          if (ui.playbackState === 'playing') cmds.pause()
          else cmds.play()
          break
        case 'Home':
          e.preventDefault()
          cmds.seek(0)
          break
        case 'j':
        case 'J':
          e.preventDefault()
          cmds.seek(Math.max(0, ui.currentTime - 10))
          break
        case 'l':
        case 'L':
          e.preventDefault()
          cmds.seek(Math.min(ui.duration, ui.currentTime + 10))
          break
        // Speed, as in YouTube's player (lib/playbackRate.ts stepRate).
        case '<':
        case '>': {
          e.preventDefault()
          const kind = useDocumentStore.getState().document?.source.type === 'local' ? 'local' : 'youtube'
          const next = stepRate(ui.playbackRate, e.key === '>' ? 1 : -1, kind)
          if (next !== ui.playbackRate) cmds.setRate(next)
          ui.showToast(`Speed ${next === 1 ? 'normal' : formatRate(next)}`, { undo: false })
          break
        }
      }
    }
    return registerKeys('app', onKeyDown)
  }, [])

  // Space plays and pauses; B places a boundary at the playhead on the active
  // layer. (Space did both until 2026-10-01: boundary while playing, play while
  // paused. Devin kept reaching for it to pause.) Live state is read via
  // getState() so the listeners stay bound once. Text fields keep native space;
  // for buttons we preventDefault so a focused transport button isn't re-fired.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.code !== 'Space') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isTypingTarget(e.target)) return
      e.preventDefault()
      const ui = useUIStore.getState()
      if (ui.playerStatus !== 'ready') return
      if (ui.playbackState === 'playing') engineRef.current.pause()
      else engineRef.current.play()
    }
    return registerKeys('app', onKeyDown)
  }, [])

  // R re-taps: the nearest boundary on the active layer moves to the average
  // of its re-taps (lib/retap.ts; docs/decisions.md, "Re-Tapping
  // Boundaries"). Not snapped to the grid: the timing is the point.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'r' && e.key !== 'R') return
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      if (isInputFocused()) return
      const ui = useUIStore.getState()
      if (ui.playerStatus !== 'ready' || !ui.activeLayerId || ui.readingView) return
      e.preventDefault()
      const t = engineRef.current.now()
      const doc = useDocumentStore.getState().document
      const layer = doc?.layers.find((l) => l.id === ui.activeLayerId)
      if (!doc || !layer) return
      const spans = segmentSpans(layer)
      const target = retapTarget(spans, t)
      if (!target) {
        ui.showToast('No boundary near enough to re-tap', { undo: false })
        return
      }
      // A boundary that isn't where its taps put it was moved since (Undo, a
      // drag, Normalize): its taps start over.
      const key = retapKey(layer.id, target.rightId)
      const before = ui.retaps[key]
      if (before?.length && Math.abs(retapTime(before) - target.time) > 0.001) ui.clearRetap(key)
      const taps = ui.addRetap(key, t)
      const at = retapTime(taps)
      useDocumentStore.getState().setAdjacentBoundary(layer.id, target.leftId, target.rightId, at)
      const right = spans.find((s) => s.id === target.rightId)
      const name = layer.role === 'bars' && right?.label ? `Bar ${right.label}` : right?.label ? `Start of ${right.label}` : formatClock(target.time)
      const ms = Math.round((at - target.time) * 1000)
      ui.showToast(`${name} · ${taps.length} ${taps.length === 1 ? 'tap' : 'taps'} · ${ms > 0 ? '+' : ms < 0 ? '−' : '±'}${Math.abs(ms)} ms`)
    }
    return registerKeys(SEGMENTS_KEYS, onKeyDown)
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'b' && e.key !== 'B') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isInputFocused()) return
      const ui = useUIStore.getState()
      if (ui.playerStatus !== 'ready' || !ui.activeLayerId || ui.readingView) return
      e.preventDefault()
      const t = snapToActiveGrid(engineRef.current.now())
      // Shift+B ends the span under the playhead there instead of splitting it.
      if (e.shiftKey) useDocumentStore.getState().endSpanAt(ui.activeLayerId, t)
      else useDocumentStore.getState().placeBoundary(ui.activeLayerId, t)
    }
    return registerKeys(SEGMENTS_KEYS, onKeyDown)
  }, [])

  // Streams' keys, while Streams is the widget being edited (the router runs
  // them only then): B to start and end a section, the arrows to move between
  // sections, R for a ramp, Delete. What it returns tells the router whether
  // the key was Streams' own or goes on to Segments. Read with the player's
  // own clock, as B is for Segments.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const ui = useUIStore.getState()
      return handleStreamsKey(e, () => (ui.playerStatus === 'ready' ? engineRef.current.now() : ui.currentTime))
    }
    return registerKeys(STREAMS_KEYS, onKeyDown)
  }, [])

  // M — place a point marker at the current playhead (document-level, so no
  // active-layer requirement, unlike B). Works during playback or paused.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'm' && e.key !== 'M') return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (isInputFocused()) return
      if (useUIStore.getState().playerStatus !== 'ready' || useUIStore.getState().readingView) return
      e.preventDefault()
      placeMarkerAtPlayhead()
    }
    return registerKeys('app', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Beat grid by ear (lib/beatGrid.ts), all on one key. T is tap-along: tap on
  // each beat while it plays, starting on a downbeat; from the fourth tap the
  // grid runs from the first tap at the tapped tempo, and each further tap
  // refines it. A new run after a free passage picks the grid up again; a run
  // within an existing segment marks a tempo change from there. Shift+T stops
  // the grid at the playhead: free from here. Taps are read in media time, so
  // they stay right at slower playback, and one run is one undo step.
  useEffect(() => {
    let taps: number[] = []
    let lastTapWall = 0
    let tapGesture = ''
    let tapSegment: string | null = null
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 't' && e.key !== 'T') return
      if (e.metaKey || e.ctrlKey || e.altKey || isInputFocused()) return
      const ui = useUIStore.getState()
      const store = useDocumentStore.getState()
      if (!store.document || ui.playerStatus !== 'ready' || ui.readingView) return
      e.preventDefault()
      if (e.shiftKey) {
        store.endGridAt(engineRef.current.now())
        return
      }
      if (ui.playbackState !== 'playing') return
      const wall = performance.now()
      if (wall - lastTapWall > 2000) {
        taps = []
        tapGesture = newGestureKey('tap-along')
        tapSegment = null
      }
      lastTapWall = wall
      taps.push(engineRef.current.now())
      const fit = fitTaps(taps)
      if (fit) {
        withHistoryGroup(tapGesture, () => {
          tapSegment = store.layGridFromTaps(fit.start, fit.bpm, tapSegment)
        })
      }
    }
    return registerKeys('app', onKeyDown)
  }, [])

  // ── Metronome (lib/metronome.ts) ──────────────────────────────────────────
  // While on, clicks every beat of the grid over the media. A grid edit drops
  // clicks already scheduled from the old grid.
  const clickOn = useUIStore((s) => s.clickOn)
  useEffect(() => {
    if (!clickOn) return
    const scheduler = new ClickScheduler({
      // The player's own time: the clicks reach the headphones as late as the
      // media does, so they take no listening delay (lib/listeningDelay.ts).
      now: () => engineRef.current.mediaNow(),
      playing: () => useUIStore.getState().playbackState === 'playing',
      rate: () => useUIStore.getState().playbackRate,
      volume: () => useUIStore.getState().clickVolume,
      beats: (from, to) => {
        const d = useDocumentStore.getState().document
        return d ? beatsIn(sortedSegments(d.beatGrid), d.duration, from, to) : []
      },
    })
    scheduler.start()
    const unsubscribe = useDocumentStore.subscribe((s, prev) => {
      if (s.document?.beatGrid !== prev.document?.beatGrid) scheduler.reset()
    })
    return () => {
      unsubscribe()
      scheduler.dispose()
    }
  }, [clickOn])

  // Beat matching by key while the metronome is on (store/beatMatch.ts): [ ]
  // tempo (Shift for a bigger step), , . earlier or later (Alt/Option for a
  // bigger step), D "downbeat is here".
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const ui = useUIStore.getState()
      if (!ui.clickOn || ui.readingView || e.metaKey || e.ctrlKey || isInputFocused()) return
      const action = beatMatchKey(e)
      if (!action || !useDocumentStore.getState().document?.beatGrid?.length) return
      e.preventDefault()
      beatMatch(action, engineRef.current.now())
    }
    return registerKeys('app', onKeyDown)
  }, [])

  // "Locate" flow: a local-source document was opened but the browser can't
  // reopen the file by name — the analyst re-picks it (store/locateAudio.ts).
  const handleLocate = () => void locateAudio()

  // Zoom takes about 200 px; under this width it would push the ⚙ off the edge.
  const barRef = useRef<HTMLDivElement>(null)
  const barWidth = useWidth(barRef)
  const roomForZoom = barWidth >= ZOOM_ROOM
  const tightError = playerStatus === 'error' && barWidth < ERROR_ROOM

  return (
    <>
      {/* ── Transport bar — always visible; sits above the video panel at the
          bottom of the shell (Phase 0.7 §2 — transport above video). ── */}
      <div className={`${embed ? 'embed-transport ' : phoneReading && sideways ? 'sideways-transport ' : ''}flex h-12 shrink-0 items-center gap-2 border-t border-border bg-card px-3`} ref={barRef}>
        {/* Rewind */}
        <TransportButton
          onClick={() => seek(0)}
          disabled={!isReady}
          title="Rewind to start (Home)"
        >
          <RewindIcon />
        </TransportButton>

        {/* Play / Pause — spinner covers both mid-playback buffering and the
            initial source-loading window, so a loading source doesn't just
            look like an inert disabled button. */}
        <TransportButton
          onClick={handlePlayPause}
          disabled={!isReady}
          title={isLoading ? 'Loading…' : isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        >
          {isBuffering || isLoading ? (
            <SpinnerIcon />
          ) : isPlaying ? (
            <PauseIcon />
          ) : (
            <PlayIcon />
          )}
        </TransportButton>
        {/* The key, written out: the shortcut is the quickest way to pause, so
            it shouldn't live only in a tooltip. */}
        {/* Not in an embed or on a phone: a reader there taps, and a phone has no Space. */}
        {!embed && !phone && !tightError && (
          <kbd className="-ml-1 mr-1 shrink-0 font-sans text-xs leading-4 text-muted-foreground" aria-hidden>
            Space
          </kbd>
        )}

        {/* Seek bar */}
        <SeekBar
          currentTime={currentTime}
          duration={duration}
          disabled={!isReady}
          onSeek={seek}
        />

        {/* Time display — tabular figures keep digit columns stable without mono */}
        <span className="shrink-0 text-xs tabular-nums text-foreground">
          {formatClock(currentTime)} / {formatClock(duration)}
        </span>

        {/* Metronome: a click on the grid's beats, and beat matching. */}
        {!readingView && !embed && <MetronomePopover disabled={!isReady} />}

        {/* Zoom, drawn by WorkArea (uiStore.zoomSlot), which gives it a row under the ruler when the bar has no room. */}
        {!embed && (!phone || sideways) && roomForZoom && <div ref={setZoomSlot} data-keeps-selection className="flex shrink-0 items-center border-l border-border pl-2" />}


        {/* The point-marker button and the Spacebar context indicator both used
            to sit here. They moved into the Segments block's control bar
            (2026-07-24): markers now render inside the diagram, so the controls
            that create them belong there too rather than in the player chrome.
            The M shortcut still works globally — this handler stays, only its
            button moved. Phase 0.4 §8's requirement that the current meaning of
            Space always be visible is now met by the key label beside Play, and
            B by the Boundary button's chip. */}

        {/* Playback error — bad video ID, unsupported audio file, etc. */}
        {playerStatus === 'error' && (
          <span
            className="flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive"
            title={playerError ?? undefined}
          >
            <CircleAlert size={12} strokeWidth={1.75} aria-hidden />
            <span className={tightError ? 'sr-only' : undefined}>Playback error</span>
          </span>
        )}

        {/* ── Source linking affordances ── */}
        {doc && !isLinked && !readingView && (
          <button
            onClick={() => setLinkSourceOpen(true)}
            className="ml-auto shrink-0 rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground
              transition-colors hover:bg-primary/90
              focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card"
          >
            Link video or audio
          </button>
        )}

        {doc && isLocal && !audioFile && (
          <button
            onClick={handleLocate}
            title={`Find ${source?.filename} on this computer to play it.`}
            className="ml-auto max-w-[16rem] shrink-0 truncate rounded-md border border-border px-3 py-1 text-xs font-medium text-foreground
              transition-colors hover:bg-accent
              focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card"
          >
            Locate {source?.filename}
          </button>
        )}

        {/* Scroll to the docked video and back. It can't be hidden (YouTube's
            rules), so this is how it gets out of the way. */}
        {videoId && !videoMini && !readingView && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={toggleVideoView}
                className="flex h-7 items-center gap-1.5 rounded px-2 text-xs font-medium text-foreground
                  hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card"
              >
                {videoInView ? <ArrowUp size={13} aria-hidden /> : <ArrowDown size={13} aria-hidden />}
                {videoInView ? 'Back to diagram' : 'Video'}
              </button>
            </TooltipTrigger>
            {!videoInView && (
              <TooltipContent className="max-w-60">
                YouTube requires its player to stay on the page, so it can’t be hidden. Scroll down to watch.
              </TooltipContent>
            )}
          </Tooltip>
        )}

        {/* Speed, headphone delay, and in the editor the source and the
            video's place: set now and then, so behind one ⚙ (docs/decisions.md,
            "Speed and Delay in One Settings Menu"). */}
        <PlaybackSettingsMenu
          ready={isReady}
          sourceKind={source?.type === 'local' ? 'local' : 'youtube'}
          onRate={(r) => setRate(r)}
          embed={embed}
          onChangeSource={doc && isLinked && !readingView && !embed ? () => setLinkSourceOpen(true) : undefined}
          videoPlacement={videoId && !readingView && !embed ? { mini: videoMini, toggle: toggleVideoMini } : undefined}
        />
      </div>

      {/* ── Video panel ── */}
      {/* One element in both placements: switching only changes its CSS, so
          the iframe is never moved in the DOM (moving an iframe reloads it and
          kills the YT.Player). Docked, it sits in the column's flow below the
          play bar, which is the bottom of the first screen, so it starts out of
          view; as a mini player it floats in the left column's top-right
          corner, over the empty canvas above the bottom-anchored diagram.
          Either way it stays at least VIDEO_MIN × VIDEO_MIN. Nothing may cover it (YouTube's rules): z-60
          sits above every menu, popover and dialog (z-50), it registers itself
          so dialogs and their dimming keep clear (lib/playerClearance), and
          pointer-events stays on so it works while a dialog is open. */}
      {shownVideoId && (
        <div
          className={
            embed
              ? 'embed-video relative z-60 overflow-hidden bg-black'
              : phoneReading
              ? `${sideways ? 'sideways-video ' : ''}relative z-60 overflow-hidden bg-black`
              : readingView
              ? 'absolute left-4 top-4 z-60 overflow-hidden bg-black'
              : videoMini
                ? // While a dialog is open it slides to the window's right edge, so
                  // the dialog can sit in the middle (docs/decisions.md, "Dialogs
                  // Sit Near the Middle"). The same element, so the video plays on.
                  `${dialogOpen ? 'fixed top-(--player-top,0.75rem)' : 'absolute top-3'} right-3 z-60 overflow-hidden bg-black`
                : 'relative z-60 m-3 overflow-hidden bg-black'
          }
          style={{
            // Reading: large, top left, beside the commentary (READING_VIDEO_W).
            // Embed: sized by the embed layout's CSS (index.css), never under VIDEO_MIN.
            ...(embed
              ? { minWidth: VIDEO_MIN, minHeight: VIDEO_MIN }
              : phoneReading && sideways
              ? { minWidth: VIDEO_MIN, minHeight: VIDEO_MIN }
              : phoneReading
              ? // First in the column (CSS order), so it sits above the
                // commentary without the iframe ever moving in the DOM.
                { width: '100%', aspectRatio: '16 / 9', minHeight: VIDEO_MIN, order: -1, flexShrink: 0 }
              : readingView
              ? { width: READING_VIDEO_W, aspectRatio: '16 / 9', minWidth: VIDEO_MIN, minHeight: VIDEO_MIN }
              : videoMini
                ? { width: VIDEO_MINI_WIDTH, height: VIDEO_MIN }
                : { width: `min(${VIDEO_DOCKED_W}px, calc(100% - 24px))`, minWidth: VIDEO_MIN, height: VIDEO_DOCKED_H }),
            pointerEvents: 'auto',
          }}
          data-player
          ref={registerVideo}
        >
          <div ref={containerRef} className="h-full w-full" />
        </div>
      )}
    </>
  )
}
