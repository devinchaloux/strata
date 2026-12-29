import { Toast } from '@/components/Toast'
import { registerKeys } from '@/store/keyRouter'
import { NamedMenu } from '@/components/NamedMenu'
import { useCallback, useEffect, useRef, useState, useLayoutEffect } from 'react'
import { useStore } from 'zustand'
import { Undo2, Redo2, CircleHelp, ChevronDown } from 'lucide-react'
import { useFileIO } from '@/hooks/useFileIO'
import { useMerge } from '@/hooks/useMerge'
import { usePhone } from '@/hooks/usePhone'
import { useTouchPan } from '@/hooks/useTouchPan'
import { PlayerDock } from '@/components/PlayerDock'
import { WorkArea } from '@/components/WorkArea'
import { Inspector } from '@/components/Inspector'
import { MergeConflictDialog } from '@/components/MergeConflictDialog'
import { DocumentSettingsDialog } from '@/components/DocumentSettingsDialog'
import { copySpans, pasteOnto } from '@/store/spanClipboard'
import { LinkSourceDialog } from '@/components/LinkSourceDialog'
import { ExportDialog } from '@/components/ExportDialog'
import { LibrariesDialog } from '@/components/LibrariesDialog'
import { feedbackUrl, reportIssueUrl } from '@/lib/issues'
import { LATEST } from '@/lib/releases'
import { ReadingHeader } from '@/components/ReadingHeader'
import { ShareDialog } from '@/components/ShareDialog'
import { fetchSharedAnalysis, srcParam } from '@/lib/shareLink'
import { saveBackParam, type SaveBackTarget } from '@/lib/saveBack'
import { applyNewFromLink, parseNewParams } from '@/lib/newFromLink'
import { createEmptyDocument } from '@/lib/fileIO'
import { HelpDialog } from '@/components/HelpDialog'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { buttonVariants } from '@/components/ui/button'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { cn } from '@/lib/utils'
import { EXAMPLES, exampleFileUrl, exampleLink, type Example } from '@/lib/examples'
import { spanNeighbour, firstSpan, spanRange } from '@/lib/spanNav'
import { segmentSpans } from '@/lib/layers'
import { newGestureKey, withHistoryGroup } from '@/store/history'
import { computePps, scrollableWidth, clampScrollOffset } from '@/lib/timeline'
import { applyAppearance } from '@/lib/appearance'
import { isTypingTarget } from '@/lib/typing'

// ---------------------------------------------------------------------------
// Toolbar button
// ---------------------------------------------------------------------------

// Heights of the toolbar and the play bar (h-10, h-12): the work area is one
// screen minus these.
const HEADER_H = 40
const TRANSPORT_H = 48

// ── The app bar (docs/decisions.md, "The App Bar") ──
// File and Help are menus; their shortcuts show as the platform writes them.
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)
const KEY = IS_MAC ? '⌘' : 'Ctrl+'
const SHIFT_KEY = IS_MAC ? '⇧⌘' : 'Ctrl+Shift+'
/** A menu trigger in the app bar: a name and a ▾. */
const APP_MENU =
  'flex items-center gap-0.5 rounded-md px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent data-[state=open]:bg-accent ' +
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring'
/** Narrower than this, "Unsaved" shrinks to its dot. */
const NARROW_BAR = 760

/** An element's width, kept current as it resizes (0 until measured). */
function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return width
}

/** Icon-only toolbar button — square, for compact chrome actions (undo, redo, settings). */
function IconToolbarButton({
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
      className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground transition-colors
        hover:bg-accent hover:text-accent-foreground
        focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background
        disabled:opacity-40 disabled:pointer-events-none"
    >
      {children}
    </button>
  )
}

/** Layered wordmark glyph — three stacked strata, narrowing upward. */
function StrataMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
      <rect x="2" y="10.5" width="12" height="2" rx="1" fill="hsl(var(--primary))" />
      <rect x="3.5" y="7" width="9" height="2" rx="1" fill="var(--ink-muted)" />
      <rect x="5" y="3.5" width="6" height="2" rx="1" fill="var(--ink-faint)" />
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Phone note — in place of the editor on a phone
// ---------------------------------------------------------------------------

/** On a phone Strata reads and plays; editing waits for a wider screen. */
function PhoneNote({ onRead }: { onRead: () => void }) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="flex max-w-xs flex-col items-center gap-3 text-center">
        <StrataMark size={26} />
        <p className="text-sm text-foreground">Editing needs a wider screen.</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          On a phone you can read the analysis and play it. Open it on a tablet or a computer to edit it.
        </p>
        <button
          type="button"
          onClick={onRead}
          className="mt-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
        >
          Read and play
        </button>
      </div>
    </main>
  )
}

// ---------------------------------------------------------------------------
// Empty state — the first screen before a document is loaded
// ---------------------------------------------------------------------------

function EmptyState({
  onNew,
  onOpen,
  onExample,
  onHelp,
}: {
  onNew: () => void
  onOpen: () => void
  onExample: (example: Example) => void
  onHelp: () => void
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-6">
      <div className="flex max-w-sm flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-secondary">
          <StrataMark size={26} />
        </div>
        <h1 className="text-base font-semibold tracking-tight text-foreground">
          Start an analysis
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          Link a YouTube video or audio file and build layered analytical diagrams on its timeline.
        </p>
        <div className="mt-5 flex items-center gap-2">
          <button
            onClick={onNew}
            className="rounded-md bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground
              transition-colors hover:bg-primary/90
              focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            New analysis
          </button>
          <button
            onClick={onOpen}
            className="rounded-md border border-border px-3.5 py-1.5 text-xs font-medium text-foreground
              transition-colors hover:bg-accent
              focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Open file
          </button>
        </div>
        {/* Each example is a real link, so it can be opened in a new tab or copied. */}
        <p className="mt-4 text-xs text-muted-foreground">Or explore an example:</p>
        <ul className="mt-1 flex flex-col items-center gap-0.5">
          {EXAMPLES.map((example) => (
            <li key={example.file}>
              <a
                href={exampleLink(example, window.location.href)}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
                  e.preventDefault()
                  onExample(example)
                }}
                className="rounded text-xs text-foreground underline-offset-4 transition-colors hover:underline
                  focus-visible:outline-hidden focus-visible:underline"
              >
                <span className="font-medium">{example.title}</span>
                <span className="text-muted-foreground"> · {example.artist}</span>
              </a>
            </li>
          ))}
        </ul>
        <button
          onClick={onHelp}
          className="mt-3 rounded text-xs text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline
            focus-visible:outline-hidden focus-visible:underline"
        >
          How it works
        </button>
      </div>
    </main>
  )
}

// ---------------------------------------------------------------------------
// Crash recovery modal
// ---------------------------------------------------------------------------

function RecoveryModal({
  savedAt,
  onRestore,
  onDiscard,
}: {
  savedAt: string
  onRestore: () => void
  onDiscard: () => void
}) {
  const date = new Date(savedAt).toLocaleString()
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="w-full max-w-sm mx-4 rounded-lg border border-border bg-card p-6 shadow-2xl">
        <h2 className="text-sm font-semibold text-foreground mb-1">Restore unsaved work?</h2>
        <p className="text-xs text-muted-foreground mb-5">
          Strata kept a copy of your work from {date}.
        </p>
        <div className="flex justify-end gap-2">
          <button
            onClick={onDiscard}
            className="rounded px-3 py-1.5 text-xs font-medium text-muted-foreground
              hover:bg-accent hover:text-accent-foreground transition-colors"
          >
            Discard
          </button>
          <button
            onClick={onRestore}
            className="rounded px-3 py-1.5 text-xs font-medium bg-primary text-primary-foreground
              hover:bg-primary/90 transition-colors"
          >
            Restore
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Keyboard navigation between spans (lib/spanNav): arrows move the selection,
// Shift+←/→ extends it, Enter goes to the selected span's Label field.
// ---------------------------------------------------------------------------

/** Handles the key if it's a span-navigation key in the right context; returns whether it did. */
function navigateSpans(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null
  if (isTypingTarget(el)) return false
  // Menus and dialogs use the arrows themselves.
  if (el?.closest('[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"]')) return false
  if (e.metaKey || e.ctrlKey || e.altKey) return false
  const doc = useDocumentStore.getState().document
  if (!doc) return false
  const ui = useUIStore.getState()
  const selected = ui.selectedSpanIds

  if (e.key === 'Enter') {
    if (selected.length !== 1) return false
    const label = document.querySelector<HTMLInputElement>('[data-inspector-label]')
    if (!label) return false
    e.preventDefault()
    label.focus()
    label.select()
    return true
  }

  const dir = ({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' } as const)[
    e.key as 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'
  ]
  if (!dir) return false
  e.preventDefault()

  if (selected.length === 0) {
    const first = firstSpan(doc, ui.activeLayerId)
    if (first) selectAndReveal(first)
    return true
  }
  // Moving from the end of the selection that last moved (the anchor's
  // opposite end), so Shift+→ keeps growing to the right.
  const from = navFocus && selected.includes(navFocus) ? navFocus : selected[selected.length - 1]
  const to = spanNeighbour(doc, from, dir)
  if (!to) return true
  if (e.shiftKey && (dir === 'left' || dir === 'right') && ui.selectionAnchorId) {
    const range = spanRange(doc, ui.selectionAnchorId, to)
    if (range) {
      ui.setSelection(range, ui.selectionAnchorId)
      navFocus = to
      reveal(to)
      return true
    }
  }
  selectAndReveal(to)
  return true
}

/** The span keyboard navigation last moved to, so extending continues from it. */
let navFocus: string | null = null

function selectAndReveal(id: string) {
  useUIStore.getState().selectSpan(id)
  navFocus = id
  reveal(id)
}

/** Scrolls the timeline so the span is on screen, when zoomed in. */
function reveal(id: string) {
  const doc = useDocumentStore.getState().document
  const span = doc?.layers.flatMap(segmentSpans).find((s) => s.id === id)
  const ui = useUIStore.getState()
  if (!doc || !span || ui.viewportWidth <= 0) return
  const pps = computePps(ui.zoom)
  const left = span.startTime * pps - ui.scrollOffset
  const right = span.endTime * pps - ui.scrollOffset
  if (left >= 0 && right <= ui.viewportWidth) return
  const total = scrollableWidth(doc.duration, ui.zoom)
  ui.setScrollOffset(clampScrollOffset(span.startTime * pps - ui.viewportWidth * 0.2, total, ui.viewportWidth))
}

export default function App() {
  const {
    doc,
    isDirty,
    hasHandle,
    newFile,
    openFile,
    saveFile,
    saveFileAs,
    saveTarget,
    saveToHost,
    pendingRecovery,
    restoreRecovery,
    dismissRecovery,
  } = useFileIO()

  const loadDocument = useDocumentStore((s) => s.loadDocument)
  // The reader's ink and typeface. Here, not in main.tsx: an embed keeps the defaults.
  const ink = useUIStore((s) => s.ink)
  const face = useUIStore((s) => s.face)
  useLayoutEffect(() => applyAppearance(ink, face), [ink, face])
  const appMessage = useUIStore((s) => s.appMessage)
  const dismissAppMessage = useUIStore((s) => s.dismissAppMessage)
  const setExportOpen = useUIStore((s) => s.setExportOpen)
  const setActiveLayer = useUIStore((s) => s.setActiveLayer)
  const clearSelection = useUIStore((s) => s.clearSelection)
  const readingView = useUIStore((s) => s.readingView)
  const sharedFrom = useUIStore((s) => s.sharedFrom)
  const setReadingView = useUIStore((s) => s.setReadingView)
  const selectedSpanCount = useUIStore((s) => s.selectedSpanIds.length)
  const selectedMarkerId = useUIStore((s) => s.selectedPointMarkerId)
  const selectPointMarker = useUIStore((s) => s.selectPointMarker)
  const selectedCount = selectedSpanCount + (selectedMarkerId ? 1 : 0)
  // A stream span counts as a selection too (widgets/streams/StreamSpanPanel.tsx).
  const streamSelected = useUIStore((s) => (s.activeWidget === 'streams' && s.streamSpanId ? 1 : 0))

  // On a phone Strata reads and plays but doesn't edit (decisions.md, "Read
  // and Play on a Phone"): the reading view stacks, and the editor is a note.
  const phone = usePhone()
  const phoneReading = phone && readingView && doc != null
  const phoneEditor = phone && !readingView && doc != null
  const touchPan = useTouchPan()
  // Arriving at the reading view on a phone, or opening a file there: names
  // folded, and a readable scale that scrolls, as in the embed (fitted, a
  // track's labels are too small to read). Keyed on loadId too, since every
  // load fits the whole track (useTimeline).
  const loadId = useDocumentStore((s) => s.loadId)
  // Layers hidden in the reading view belong to the analysis being read.
  useEffect(() => useUIStore.getState().clearReadingHiddenLayers(), [loadId])
  useEffect(() => {
    if (!phoneReading) return
    const ui = useUIStore.getState()
    useUIStore.setState({ headersCollapsed: true })
    ui.requestView(0, null)
  }, [phoneReading, loadId])

  // Narrow, "Unsaved" shrinks to its dot (NARROW_BAR).
  const headerRef = useRef<HTMLElement>(null)
  const headerWidth = useWidth(headerRef)
  const narrow = headerWidth > 0 && headerWidth < NARROW_BAR
  // Inspector collapse is pure view-state; local to the shell.
  const [inspectorCollapsed, setInspectorCollapsed] = useState(true)
  // Held in uiStore rather than local state; App is its only user today.
  const settingsOpen = useUIStore((s) => s.documentSettingsOpen)
  const setSettingsOpen = useUIStore((s) => s.setDocumentSettingsOpen)
  // A new-analysis link (?new&title=…), read once as the app starts.
  const [linkPrefill] = useState(() => parseNewParams(window.location.href))
  // "New analysis" framing for the settings dialog — set when the dialog was
  // opened by the New action or a new-analysis link, cleared when opened as
  // plain settings.
  const [settingsIsNew, setSettingsIsNew] = useState(linkPrefill != null)

  const helpOpen = useUIStore((s) => s.helpOpen)
  const setHelpOpen = useUIStore((s) => s.setHelpOpen)
  const whatsNewUnseen = useUIStore((s) => s.whatsNewSeen !== LATEST.version)

  // Unsaved-changes guard: New / Open / Demo all discard the current document.
  // When dirty, the action is held here and only run if the analyst confirms.
  const [pendingDiscard, setPendingDiscard] = useState<{
    label: string
    run: () => void
  } | null>(null)

  // Auto-expand the Inspector whenever a selection is made, so clicking a span
  // always surfaces its details — matches the editor's pre-existing behavior.
  // Noticed during render, not in an effect (react-hooks/set-state-in-effect).
  const [selectionSeen, setSelectionSeen] = useState(0)
  const selectionNow = selectedCount + streamSelected
  if (selectionSeen !== selectionNow) {
    setSelectionSeen(selectionNow)
    if (selectionNow > 0) setInspectorCollapsed(false)
  }

  // Undo/redo availability, read reactively off zundo's temporal store.
  const canUndo = useStore(useDocumentStore.temporal, (s) => s.pastStates.length > 0)
  const canRedo = useStore(useDocumentStore.temporal, (s) => s.futureStates.length > 0)

  // Merge: eligibility drives the Ctrl+J keyboard shortcut; performMerge is held
  // in a ref so the keydown effect can call the latest closure without re-subscribing.
  const { performMerge } = useMerge()
  const performMergeRef = useRef(performMerge)
  // Written once the render commits, not while it runs (react-hooks/refs).
  useLayoutEffect(() => { performMergeRef.current = performMerge })

  // New analysis = create the blank document AND open the setup modal (the
  // settings dialog in "new" framing) so naming the track and linking a video
  // or audio source happen in one step — a first-time user is never dropped
  // into a dead editor with no visible path to a playable source.
  const newAnalysis = useCallback(() => {
    newFile()
    setSettingsIsNew(true)
    setSettingsOpen(true)
  }, [newFile, setSettingsOpen])

  // A shared link (?src=…) opens that analysis in the reading view
  // (docs/decisions.md, "Sharing by Link"). The examples open the same way.
  // A link from a host that keeps the file may name it as `return`, and then
  // this load can be saved back there (lib/saveBack.ts). That one opens for
  // editing: the analyst opened their own file to work on it
  // (docs/decisions.md, "Opening to Save Back Starts Editing").
  const openShared = useCallback(
    (src: string, saveBack: SaveBackTarget | null = null) => {
      const ui = useUIStore.getState()
      ui.setSharedFrom(src)
      fetchSharedAnalysis(src)
        .then((result) => {
          loadDocument(result.doc)
          useDocumentStore.temporal.getState().clear()
          ui.setSaveBack(saveBack && { ...saveBack, loadId: useDocumentStore.getState().loadId })
          ui.setReadingView(!saveBack)
          if (result.notices.length) ui.showAppMessage('Opened with warnings', result.notices)
        })
        .catch((err: unknown) => {
          ui.setSharedFrom(null)
          ui.showAppMessage('Couldn’t open the shared analysis', [err instanceof Error ? err.message : String(err), src])
        })
    },
    [loadDocument],
  )

  // An example from the opening screen. The address bar takes the example's
  // link, so what the reader sees is what they can copy and send.
  const openExample = useCallback(
    (example: Example) => {
      window.history.pushState(null, '', exampleLink(example, window.location.href))
      openShared(exampleFileUrl(example, window.location.origin))
    },
    [openShared],
  )

  // Toolbar Demo — the first example, straight into editing, for trying out
  // the editor on a full analysis. Fetched like any example, so it is held to
  // the same reader as Open.
  const loadDemo = useCallback(() => {
    fetchSharedAnalysis(exampleFileUrl(EXAMPLES[0], window.location.origin))
      .then((result) => {
        loadDocument(result.doc)
        useDocumentStore.temporal.getState().clear()
      })
      .catch((err: unknown) => {
        useUIStore.getState().showAppMessage('Couldn’t load the demo analysis', [err instanceof Error ? err.message : String(err)])
      })
  }, [loadDocument])

  // B places boundaries in the active layer, so there must always be one
  // when the document has a form layer: after New, Open, Demo, or deleting the
  // active layer, the top form layer takes over.
  const layers = useDocumentStore((s) => s.document?.layers)
  const activeLayerId = useUIStore((s) => s.activeLayerId)
  useEffect(() => {
    const forms = (layers ?? []).filter((l) => l.type === 'segmentation')
    if (forms.some((l) => l.id === activeLayerId)) return
    const top = [...forms].sort((a, b) => b.displayOrder - a.displayOrder)[0]
    setActiveLayer(top?.id ?? null)
  }, [layers, activeLayerId, setActiveLayer])

  // Unsaved-changes guard: New / Open / Demo all discard whatever is currently
  // loaded. When the document is dirty, hold the action and confirm first —
  // crash recovery softens the cost of an accidental discard but doesn't
  // prevent one. Clean documents (including the empty-state case, where
  // isDirty is always false) run immediately, no dialog.
  const guardDiscard = useCallback(
    (label: string, run: () => void) => () => {
      if (isDirty) setPendingDiscard({ label, run })
      else run()
    },
    [isDirty],
  )
  const guardedNew = guardDiscard('Starting a new analysis', newAnalysis)
  const guardedOpen = guardDiscard('Opening a different file', () => void openFile())
  const guardedDemo = guardDiscard('Loading the demo analysis', loadDemo)

  // Clicking away deselects. A pointerdown outside the diagram and the
  // Inspector (both marked data-keeps-selection) clears the selection — but
  // not one on a control (using the transport while a span is selected isn't
  // "clicking away") or inside a dialog, popover or menu, which Radix renders
  // outside both. Clicking the Inspector must never deselect, or the selected
  // span couldn't be edited.
  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      const el = e.target as Element | null
      if (!el?.closest) return
      if (
        el.closest(
          '[data-keeps-selection], button, input, select, textarea, a, [role="dialog"], [role="alertdialog"], [role="menu"], [data-radix-popper-content-wrapper]',
        )
      ) {
        return
      }
      clearSelection()
    }
    window.addEventListener('pointerdown', onPointerDown)
    return () => window.removeEventListener('pointerdown', onPointerDown)
  }, [clearSelection])

  // Opening the app with a shared link.
  useEffect(() => {
    const src = srcParam(window.location.href)
    // Saving back needs the tab that opened this one; without it, the link's `return` is ignored.
    const saveBack = window.opener ? saveBackParam(window.location.href) : null
    if (src) openShared(src, saveBack)
  }, [openShared])

  // Opening it with a new-analysis link (?new&title=…): a new document with
  // what the link gives, and the setup dialog open to check it. The address
  // loses its parameters, so a reload doesn't start a second one.
  useEffect(() => {
    if (!linkPrefill) return
    loadDocument(applyNewFromLink(createEmptyDocument(), linkPrefill))
    useDocumentStore.temporal.getState().clear()
    setSettingsOpen(true)
    window.history.replaceState(null, '', window.location.pathname)
  }, [linkPrefill, loadDocument, setSettingsOpen])

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Escape — deselect all spans (skip when focus is inside a text field so
      // Escape can still cancel an edit without collapsing the panel).
      if (e.key === 'Escape') {
        const inField = isTypingTarget(e.target)
        // A widget that used Esc for a step of its own (Streams putting a tool
        // or a picked stretch away) has taken it: the selection stays.
        if (e.defaultPrevented) return
        if (!inField) {
          if (useUIStore.getState().readingView) useUIStore.getState().setReadingView(false)
          clearSelection()
          selectPointMarker(null)
          return
        }
      }

      // Ctrl/⌘+C / Ctrl/⌘+V — copy the selected spans, paste the chosen parts
      // of them onto the selection (store/spanClipboard.ts). Not in a text field,
      // and not over selected page text, where the usual copy and paste apply.
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && (e.key === 'c' || e.key === 'v')) {
        const inField = isTypingTarget(e.target)
        const ui = useUIStore.getState()
        const textSelected = !!window.getSelection()?.toString()
        if (!inField && !textSelected && !ui.readingView && ui.selectedSpanIds.length) {
          if (e.key === 'c' && copySpans(ui.selectedSpanIds)) e.preventDefault()
          if (e.key === 'v' && pasteOnto(ui.selectedSpanIds)) e.preventDefault()
          return
        }
      }

      // ? — the help dialog, from anywhere but a text field.
      if (e.key === '?') {
        const inField = isTypingTarget(e.target)
        if (!inField) {
          e.preventDefault()
          setHelpOpen(true)
          return
        }
      }

      const reading = useUIStore.getState().readingView
      // While Streams is being edited, its keys (widgets/streams/keys.ts)
      // take the arrows and Delete; Segments' selection isn't in play.
      if (useUIStore.getState().activeWidget === 'streams' && (e.key.startsWith('Arrow') || e.key === 'Delete')) return
      if (!reading && navigateSpans(e)) return

      // Delete — remove the selected spans (or the selected marker), one undo
      // step, from anywhere but a text field. Not Backspace: erasing text, a
      // press that lands just outside the field deleted the whole span.
      if (e.key === 'Delete' && !reading && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const inField = isTypingTarget(e.target)
        if (inField) return
        const ui = useUIStore.getState()
        const store = useDocumentStore.getState()
        const doc = store.document
        if (!doc) return
        if (ui.selectedSpanIds.length) {
          e.preventDefault()
          const ids = new Set(ui.selectedSpanIds)
          withHistoryGroup(newGestureKey('delete-spans'), () => {
            for (const l of doc.layers)
              for (const s of segmentSpans(l)) if (ids.has(s.id)) useDocumentStore.getState().removeSpan(l.id, s.id)
          })
          clearSelection()
          ui.showToast(ids.size === 1 ? 'Deleted 1 span' : `Deleted ${ids.size} spans`)
        } else if (ui.selectedPointMarkerId) {
          e.preventDefault()
          store.removePointMarker(ui.selectedPointMarkerId)
          selectPointMarker(null)
          ui.showToast('Deleted the marker')
        }
        return
      }

      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      // Reading never edits: no undo, redo or merge from the keyboard.
      if (reading && /^[zZjJ]$/.test(e.key)) return

      // Undo / redo. Inside a text field, let the browser handle native text
      // undo instead of walking the document history.
      if (e.key === 'z' || e.key === 'Z') {
        const inField = isTypingTarget(e.target)
        if (inField) return
        e.preventDefault()
        const temporal = useDocumentStore.temporal.getState()
        if (e.shiftKey) temporal.redo()
        else temporal.undo()
        return
      }

      // Ctrl/Cmd+J — Join (merge) the selected spans. No-ops when ineligible.
      if (e.key === 'j' || e.key === 'J') {
        e.preventDefault()
        performMergeRef.current()
        return
      }

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        guardedNew()
      } else if (e.key === 'o' || e.key === 'O') {
        e.preventDefault()
        guardedOpen()
      } else if ((e.key === 's' || e.key === 'S') && e.shiftKey) {
        e.preventDefault()
        saveFileAs()
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault()
        // An analysis a host opened saves back to it; Download stays in the menu.
        if (saveTarget) void saveToHost()
        else saveFile()
      }
    }
    return registerKeys('app', onKeyDown)
  }, [clearSelection, selectPointMarker, guardedNew, guardedOpen, saveFile, saveFileAs, saveTarget, saveToHost, setHelpOpen])

  return (
    // App shell: a pinned header, then a main row of [left work area | right
    // inspector]. The page itself scrolls, only far enough to bring a docked
    // video into view; the header and inspector stay put.
    // On a phone's reading view the shell is exactly one screen (h-dvh, which
    // follows the browser's own bars), so the commentary scrolls inside its
    // area instead of pushing the diagram up and down as it grows and shrinks.
    <div className={`flex flex-col bg-background text-foreground ${phoneReading ? 'h-dvh overflow-hidden' : 'min-h-screen'}`}>
      {/* Toolbar — pinned while the page scrolls down to the video. */}
      {/* On a phone the reading header wraps: the piece on one row, what to
          show on the next. */}
      <header
        ref={headerRef}
        className={`app-bar sticky top-0 z-40 flex shrink-0 items-center gap-1 bg-background px-3 text-foreground ${
          phoneReading ? 'min-h-10 flex-wrap py-1.5' : 'h-10'
        }`}
      >
        <span className="mr-1 flex items-center gap-1.5 select-none">
          <StrataMark />
          {!phoneReading && (
            <>
              <span className="text-sm font-semibold tracking-tight text-foreground">Strata</span>
              <span
                className="rounded border border-border px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground"
                title="Strata is in beta. Save often."
              >
                Beta
              </span>
            </>
          )}
        </span>
        {readingView ? (
          <ReadingHeader phone={phone} />
        ) : phone ? null /* no editing toolbar on a phone: it can't fit, and a phone doesn't edit */ : (
          <>

        <div className="mx-1.5 h-4 w-px bg-border" />

        {/* The app bar (docs/decisions.md, "The App Bar"): File and Help as
            menus whose rows are names, Undo and Redo, the analysis's title,
            then Reading view and Share. */}
        <NamedMenu
          trigger={
            <button type="button" className={APP_MENU}>
              File
              <ChevronDown size={12} aria-hidden />
            </button>
          }
          items={[
            { name: 'New…', hint: 'Start an analysis from a video or audio file.', shortcut: `${KEY}N`, onSelect: guardedNew },
            { name: 'Open…', hint: 'Open a .strata file.', shortcut: `${KEY}O`, onSelect: guardedOpen },
            { name: 'Open the demo', hint: `Open ${EXAMPLES[0].title} to explore.`, onSelect: guardedDemo },
            ...(saveTarget
              ? [
                  {
                    name: `Save to ${saveTarget.name}`,
                    hint: `Send your changes back to ${saveTarget.name}, which opened this analysis.`,
                    shortcut: `${KEY}S`,
                    separator: true,
                    onSelect: () => void saveToHost(),
                  },
                ]
              : []),
            {
              name: hasHandle ? 'Save' : 'Download',
              hint: hasHandle ? 'Save your changes to this file.' : 'Download this analysis as a .strata file.',
              shortcut: saveTarget ? undefined : `${KEY}S`,
              reason: !doc && 'Open or start an analysis first.',
              separator: !saveTarget,
              onSelect: saveFile,
            },
            { name: 'Save as…', hint: 'Save a copy under a new name.', shortcut: `${SHIFT_KEY}S`, reason: !doc && 'Open or start an analysis first.', onSelect: saveFileAs },
            {
              name: 'Export…',
              hint: 'Save the segments as a figure, or the commentary as a page.',
              reason: !doc && 'Open or start an analysis first.',
              onSelect: () => setExportOpen(true),
            },
          ]}
        />

        <IconToolbarButton
          onClick={() => useDocumentStore.temporal.getState().undo()}
          disabled={!canUndo}
          title={`Undo (${KEY}Z)`}
        >
          <Undo2 size={14} />
        </IconToolbarButton>
        <IconToolbarButton
          onClick={() => useDocumentStore.temporal.getState().redo()}
          disabled={!canRedo}
          title={`Redo (${SHIFT_KEY}Z)`}
        >
          <Redo2 size={14} />
        </IconToolbarButton>

        {/* The analysis's name, as in a document editor; it opens Document settings. */}
        {doc && (
          <>
            <div className="mx-1.5 h-4 w-px bg-border" />
            <button
              type="button"
              onClick={() => {
                setSettingsIsNew(false)
                setSettingsOpen(true)
              }}
              title="Document settings"
              className="flex min-w-0 items-baseline gap-1.5 rounded-md px-2 py-1 text-left hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="truncate text-[13px] font-medium text-foreground">{doc.title || 'Untitled analysis'}</span>
              {doc.artist.length > 0 && <span className="hidden truncate text-xs text-muted-foreground md:inline">{doc.artist.join(', ')}</span>}
            </button>
            {isDirty && (
              <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground" title="You have unsaved changes">
                <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: 'var(--ink-faint)' }} aria-hidden />
                {/* Narrow, just the dot; its title still says what it means. */}
                {narrow ? <span className="sr-only">Unsaved changes</span> : 'Unsaved'}
              </span>
            )}
          </>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button
            onClick={() => setReadingView(true)}
            disabled={!doc}
            className="whitespace-nowrap rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent disabled:opacity-40
              focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
          >
            Reading view
          </button>
          <button
            onClick={() => useUIStore.getState().setShareOpen(true)}
            disabled={!doc}
            title="Get a link to this analysis"
            className="rounded-md bg-foreground px-2.5 py-1 text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-40
              focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
          >
            Share
          </button>
          <NamedMenu
            align="end"
            trigger={
              <button type="button" className={cn(APP_MENU, 'relative')} aria-label={whatsNewUnseen ? 'Help (what’s new)' : 'Help'} title="Help">
                <CircleHelp size={14} aria-hidden />
                {/* A new release's notes are waiting in Help. */}
                {whatsNewUnseen && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />}
                <ChevronDown size={12} aria-hidden />
              </button>
            }
            items={[
              { name: 'How Strata works', hint: 'The guide and every shortcut.', shortcut: '?', onSelect: () => setHelpOpen(true) },
              { name: whatsNewUnseen ? `What’s new in ${LATEST.version} •` : 'What’s new', hint: 'What changed in the latest release.', onSelect: () => setHelpOpen(true) },
              {
                name: 'Send feedback',
                hint: 'Tell us what worked and what didn’t. No account needed.',
                onSelect: () => window.open(feedbackUrl(), '_blank', 'noreferrer'),
              },
              {
                name: 'Report an issue',
                hint: 'Report a bug or suggest an idea on GitHub, if you have an account.',
                onSelect: () => window.open(reportIssueUrl(), '_blank', 'noreferrer'),
              },
            ]}
          />
        </div>
          </>
        )}
      </header>

      {/* Main row. The work area (diagram, then the play bar) fills exactly one
          screen; a docked video sits below it, off-screen until the page is
          scrolled. YouTube forbids hiding or covering its player, not scrolling
          it out of view (docs/decisions.md, "Video Below the Fold"). */}
      {phoneEditor ? (
        <PhoneNote onRead={() => setReadingView(true)} />
      ) : (
      <div className={phoneReading ? 'flex min-h-0 flex-1' : 'flex'}>
        {/* relative: the mini video player anchors to this column's corner */}
        <div className="relative flex min-w-0 flex-1 flex-col">
          {/* On a phone the reading view stacks in one screen: the video, then
              what's playing (it takes the room that's left, and scrolls), then
              the diagram just above the play bar; a finger drags the diagram
              sideways. */}
          <div
            className={phoneReading ? 'flex min-h-0 flex-1 flex-col' : 'flex min-h-0 flex-col'}
            style={phoneReading ? { touchAction: 'pan-y' } : { height: `calc(100vh - ${HEADER_H + (doc ? TRANSPORT_H : 0)}px)` }}
            {...(phoneReading ? touchPan : {})}
          >
            {doc ? (
              <WorkArea />
            ) : (
              <EmptyState onNew={guardedNew} onOpen={guardedOpen} onExample={openExample} onHelp={() => setHelpOpen(true)} />
            )}
          </div>
          {/* The play bar, then the docked video below the fold. Hidden, not
              unmounted, while there's nothing to play: the start screen shows
              no play bar (docs/decisions.md, "Fixes From a First Analysis"). */}
          <div className={doc ? 'contents' : 'hidden'}>
            <PlayerDock />
          </div>
        </div>

        {doc && !readingView && (
          // Pinned beside the work area while the page scrolls.
          <div className="sticky flex self-start" style={{ top: HEADER_H, height: `calc(100vh - ${HEADER_H}px)` }}>
            <Inspector
              collapsed={inspectorCollapsed}
              onToggle={() => setInspectorCollapsed((v) => !v)}
            />
          </div>
        )}
      </div>
      )}

      {/* Merge conflict dialog — renders only when a merge has conflicts */}
      <MergeConflictDialog />

      {/* Document settings — top-level StrataDocument metadata. Doubles as the
          new-analysis setup modal when opened by the New action. */}
      <DocumentSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        isNew={settingsIsNew}
      />

      {/* Link source — set/swap/unlink the playback source (transport + settings open it) */}
      <LinkSourceDialog />

      {/* Export — the Segments block as an SVG, PNG, or PDF figure */}
      <ExportDialog />

      {/* What a menu action just changed, with Undo (Toast). */}
      <Toast />
      <LibrariesDialog />
      <ShareDialog />
      <HelpDialog open={helpOpen} onOpenChange={setHelpOpen} />

      {/* Crash recovery modal */}
      {pendingRecovery && !sharedFrom && (
        <RecoveryModal
          savedAt={pendingRecovery.savedAt}
          onRestore={restoreRecovery}
          onDiscard={dismissRecovery}
        />
      )}

      {/* Messages the analyst must read: a file that couldn't open or save,
          or one that opened with warnings. */}
      <AlertDialog open={appMessage !== null} onOpenChange={(o) => !o && dismissAppMessage()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{appMessage?.title}</AlertDialogTitle>
            {appMessage?.lines.map((line, i) => (
              <AlertDialogDescription key={i}>{line}</AlertDialogDescription>
            ))}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={dismissAppMessage}>OK</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Unsaved-changes guard — confirms before New / Open / Demo discard the
          current document. Crash recovery (above) is a safety net, not a
          substitute for asking first. */}
      <AlertDialog
        open={pendingDiscard !== null}
        onOpenChange={(o) => !o && setPendingDiscard(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDiscard?.label} will discard your unsaved changes. You can't undo
              this.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                pendingDiscard?.run()
                setPendingDiscard(null)
              }}
              className={cn(buttonVariants({ variant: 'destructive', size: 'sm' }))}
            >
              Discard and continue
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
