/**
 * HelpDialog — how Strata works, step by step, and every keyboard shortcut,
 * as a page of its own over the whole window (docs/decisions.md, "Help Is a
 * Page").
 *
 * What's new is its own page, with the same frame (uiStore.helpPage).
 *
 * Opened from Help ▾, the empty state, or the ? key. Opening it pauses
 * playback, and while it's open the app's keys do nothing but Esc, which
 * closes it, so reading the shortcuts can't start the track. While it's open
 * the YouTube player is off the page altogether, not covered: PlayerDock
 * destroys it on uiStore.helpOpen and builds it again, paused at the same
 * time, on close (useYouTubePlayer's `away`).
 *
 * The shortcut list is written out by hand: when a shortcut changes in App or
 * PlayerDock, change it here too.
 */
import { useEffect } from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useUIStore } from '@/store/uiStore'
import { versionLabel } from '@/lib/version'
import { feedbackUrl } from '@/lib/issues'
import { ALT, MOD } from '@/lib/platform'
import { RELEASES } from '@/lib/releases'


const STEPS: [string, string][] = [
  ['Start', 'Click New analysis and link a YouTube video or audio file. The video plays in the corner; ⚙ in the play bar moves it below the play bar, and holds the speed.'],
  ['Mark', 'Play (Space) and press B at each boundary you hear. Press M to place a point marker, such as a cadence. A boundary a little off? Play it again and press R on the beat: the nearest boundary moves there, and to the average of your re-taps on each pass. On Bluetooth headphones, set their delay under ⚙ › Headphone delay in the play bar first, so marks land where you hear them. If you know the tempo and phrase length, use Quick setup by tempo to fill a layer with a span every few bars.'],
  ['Describe', 'Click a span to set its type and details in the Inspector. Drag a boundary to move it. Click a section’s header in the Inspector to open or close it; double-click it to open that section alone. Quick pick sets a type, shape, or fill in one keystroke: select spans, then press Q to bring up its row above the diagram, or press a number key to apply that choice straight away. Choose types, shapes, or fills in the Quick pick menu above the diagram.'],
  ['Grid', 'Optional: tap T on the beat, or set a tempo in the Grid menu, to number bars and snap to beats. After four taps the grid appears; each further tap fine-tunes the tempo. Type a selected span’s length in bars, or step it with − and +: the spans after it move too. The Metronome in the play bar clicks the grid over the track. To match it, line up the first beats, then listen further in. If the click pulls ahead, lower the tempo. If it lags, raise it. For the exact tempo, pause on a downbeat far into the track and press Downbeat is here (D). To hide the grid without losing it, turn off Show in the Grid menu.'],
  ['Layers', `Add a layer (+ above the layer names) for another level of form, or another framework. Group into (several spans) builds the level above from the one below; Copy to layer (one span) copies it to any other layer, up or down. Boundaries at the same moment in different layers move together. Hold ${ALT} while dragging to move one alone. An amber mark shows a boundary just off another layer’s line. Click it to move the boundary onto that line, or that line onto the boundary.`],
  ['Bars', 'Optional: to work bar by bar, turn on Bar layer in the ⋯ menu of the layer that marks them. Its spans are bars, numbered above and counted inside. Use Bars, in the Segments tool row, to number and count them, elide a bar, make phrases or the beat grid from them, and even out hand-marked timing (Normalize, also in Tempo’s bar). Select some bars to work on those, or none to work on all of them. To make bars from phrases, select the phrases and choose Split into bars.'],
  ['Streams', `Optional: Add widget › Streams shows what sounds when. Streams is a preview: it may still change, and files you make with it will keep opening, upgraded if they need to be.\n\nStreams is a chart. Each row is a stream: an instrument, a voice, an effect. Add one with Add stream, under the last row; if yours isn’t listed, choose Add your own. The columns are your sections from Segments. Zoom in, and they become phrases, then bars, then beats.\n\nClick a silent box to fill it. Click a full one to select it, or drag to select several, across streams too. Shift-click stretches the selection. ${MOD}+click a box or a name adds that stream or drops it, so you can change the kick and the hi-hat and leave the snare alone. Click a column’s heading to take in every stream. Then choose from the quick picker beside the selection, or press a key: 0 is silent, 1, 2 and 3 are Background, Middle and Foreground, R grows and Shift+R fades. The Inspector has the same choices by name, and Copy to every Drop (or whatever section you selected).\n\nFor finer timing, drag the edge of a box. It moves freely, and catches on a line only when it’s right beside it (${ALT}: never). Hold still while you drag to zoom in until one pixel is 10 milliseconds; let go to zoom back out. Click an edge, then press ← or → to move it 10 milliseconds, or 100 with Shift. Streams selected together that come in together move together. Where two sections touch, the edge moves for both; hold Shift to pull them apart. You can also type a time in the Inspector. A box keeps its timing when you fill or copy it again.\n\nDouble-click a box, or press Enter, to go inside it, and press Esc to come back out. You can click a section in Segments to select it and move the playhead there, and go on editing Streams; double-click it, or click Segments’ name, to edit Segments. ${ALT}-drag marks a stretch anywhere, whatever the columns. As a track plays, press B where a stream starts and again where it stops.\n\nA section can also say how the stream plays there (Playing: pizzicato, open, a fill) and what it does (Role: melody, riff, pedal point). Set both in the Inspector, where a way of playing can also show a pattern (Add a pattern). Right-click for Split, Merge, Group and the rest. In the block’s ⋯, choose what the columns are, how many steps of prominence you work in, and Group by family. The thickness of a stream is its prominence: how much it stands out, by its level and how much it draws the ear.`],
  ['Write', 'You write commentary above the diagram: hover a span’s level and press Edit, or press Write commentary in the Inspector. Markdown works, with a toolbar for bold, lists, headings, and links. The link button names a span or marker; type your own words over its label. Commentary appears while that passage plays.'],
  ['Keep', `File › Save as… keeps the analysis on your computer as a .strata file; after that, Save (${MOD}+S) writes to it. Where the menu shows Download instead, each download is a fresh copy. Open brings a file back. Or Export a figure (SVG, PNG, or PDF) or a commentary page (HTML). Click the analysis’s title for its settings.`],
  ['Read', 'Open Reading view to read or teach from the video, commentary, and diagram, with editing off. Choose what it shows from View. Zoom the diagram with − and +, or press Fit to see the whole track. Use Share to make a link to a copy you’ve put online (Dropbox, OneDrive, Google Drive, GitHub, or your own site). Press Esc to go back.'],
]

const KEYS: [string, [string, string][]][] = [
  [
    'Playback',
    [
      ['Space or K', 'Play or pause'],
      ['B', 'Place a boundary on the active layer at the playhead'],
      ['Shift+B', 'End the span under the playhead there'],
      ['R', 'Re-tap the nearest boundary on the beat: it moves to the average of your re-taps'],
      ['J / L', 'Back / forward 10 seconds'],
      ['Shift+< / Shift+>', 'Slower / faster, a quarter-speed step (more in ⚙)'],
      ['Home', 'Back to the start'],
      ['M', 'Place a point marker at the playhead'],
      ['T', 'Tap along on the beat to lay the grid'],
      ['Shift+T', 'Stop the grid here (free passage)'],
    ],
  ],
  [
    'Metronome (while it’s on)',
    [
      ['[ / ]', 'Tempo down / up 0.01 BPM (with Shift, 0.1)'],
      [', / .', `Beat earlier / later by 5 ms (with ${ALT}, 25 ms)`],
      ['D', 'Downbeat is here: set the exact tempo'],
    ],
  ],
  [
    'Selecting',
    [
      ['Click', 'Select a span (when paused, the playhead moves to it)'],
      ['Double-click', 'Play from a span or marker (on a phone, double-tap)'],
      ['Click the ruler', 'Move the playhead there'],
      [`${MOD}-click`, 'Add or remove a span'],
      ['Shift-click', 'Select a run of spans'],
      ['Drag', 'From empty space: select every span in the box'],
      [`${ALT}-drag`, 'Move a boundary alone, not with the layers that share it'],
      ['← →', 'Previous / next span'],
      ['↑ ↓', 'Span in the layer above / below'],
      ['Shift+← →', 'Extend the selection'],
      ['Enter', 'Edit the selected span’s label'],
      ['Q', 'Quick pick: show or hide its row for the selection'],
      ['1–9', 'Quick pick: set a type, shape or fill'],
      ['/', 'Choose from every type, with search'],
      ['Esc', 'Clear the selection'],
      ['Delete', 'Remove the selected spans or marker'],
    ],
  ],
  [
    'Streams (while you’re editing it)',
    [
      ['Click', 'Select a box, and fill it if it is silent (Shift stretches the selection to it)'],
      ['Drag', 'Select boxes, across streams too'],
      [`${MOD}+click`, 'Add a stream to the selection, or drop it'],
      ['0', 'Silent (Delete does the same)'],
      ['1 2 3', 'Prominence of the selection; a silent box starts to sound'],
      ['R / Shift+R', 'The selection grows / fades; again, steady'],
      ['← → ↑ ↓', 'The next box that way (Shift takes it in)'],
      ['← → on an edge', 'Move the edge you clicked 10 ms (Shift: 100 ms)'],
      ['Double-click, Enter', 'Go inside the box'],
      ['Esc', 'Step back: let go of the edge, close the quick picker, come back out, deselect'],
      [`${ALT}-drag`, 'Mark a stretch anywhere; on an edge, ignore the lines'],
      [`Shift+${ALT}-drag`, 'Move a stream’s sections that touch, all together'],
      ['Shift-drag an edge', 'Pull two touching sections apart'],
      ['B', 'Split the section at the playhead; in a silent stretch, start one, and B again ends it'],
      ['Shift+B', 'End the section at the playhead'],
      ['S', 'Split the selection at the playhead'],
      [`${MOD}+J`, 'Merge the selected sections'],
      [`${MOD}+G`, 'Group the selected streams'],
      ['Click in Segments', 'Select that section and go on editing Streams (double-click to edit Segments)'],
    ],
  ],
  [
    'Which block a key goes to',
    [
      ['B, R, S, arrows, Delete', 'The block you’re editing, always'],
      [`0–9, ${MOD}+J`, 'The block with the selection: prominence and merge in Streams, Quick pick and merge in Segments'],
      ['Q, /, =', 'Segments, even while you’re editing Streams'],
      [`${MOD}+C, ${MOD}+V`, 'Segments, even while you’re editing Streams'],
    ],
  ],
  [
    'Editing',
    [
      [`${MOD}+C`, 'Copy the selected spans'],
      [`${MOD}+V`, 'Paste their label and type: one span onto all selected, several onto as many in time order (choose more in the Inspector’s Paste menu)'],
      [`${MOD}+J`, 'Merge the selected spans'],
      [`${MOD}+Z`, 'Undo'],
      [`${MOD}+Shift+Z`, 'Redo'],
      ['Right-click a span', 'Split, merge or delete'],
    ],
  ],
  [
    'File',
    [
      [`${MOD}+N`, 'New analysis'],
      [`${MOD}+O`, 'Open a file'],
      [`${MOD}+S`, 'Save'],
      [`${MOD}+Shift+S`, 'Save as'],
      ['?', 'This help'],
    ],
  ],
]

/**
 * While Help is open, the app's own keys (Space, B, J, the arrows …) stop at
 * the window. Esc closes Help and goes no further, so it doesn't also leave
 * the reading view or clear the selection. Tab goes on, to move focus.
 */
function useAppKeysOff(open: boolean, onOpenChange: (open: boolean) => void) {
  useEffect(() => {
    if (!open) return
    const ui = useUIStore.getState()
    if (ui.playbackState === 'playing') ui.requestPlay(false)
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Tab') return
      e.stopImmediatePropagation()
      if (e.key === 'Escape') onOpenChange(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, onOpenChange])
}

/** What changed, release by release, newest first. */
function WhatsNew() {
  return (
    <>
      {RELEASES.map((release) => (
        <section key={release.version} aria-labelledby={`release-${release.version}`} className="max-w-2xl">
          <h2 id={`release-${release.version}`} className="mb-2 text-sm font-semibold text-foreground">
            What’s new in {release.version} <span className="font-normal text-muted-foreground">{release.date}</span>
          </h2>
          <ul className="grid list-disc gap-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
            {release.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

/** The guide: each step in turn, down one column, then every key. */
function Guide() {
  return (
    <>
      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step by step</h2>
        <ol className="flex max-w-2xl flex-col gap-6 text-sm">
          {STEPS.map(([name, text], i) => (
            <li key={name} className="flex gap-3">
              <span className="w-5 shrink-0 pt-px text-right tabular-nums text-muted-foreground">{i + 1}</span>
              <div>
                <h3 className="mb-1 font-semibold text-foreground">{name}</h3>
                <p className="whitespace-pre-line leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Keyboard and mouse</h2>
        <div className="columns-1 gap-10 md:columns-2">
          {KEYS.map(([group, rows]) => (
            <section key={group} className="mb-6 break-inside-avoid">
              <h3 className="mb-2 text-[13px] font-semibold text-foreground">{group}</h3>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
                {rows.map(([key, what]) => (
                  <div key={key} className="contents">
                    <dt className="whitespace-nowrap">
                      <kbd className="rounded border border-border bg-secondary px-1.5 py-0.5 font-sans text-xs text-foreground">
                        {key}
                      </kbd>
                    </dt>
                    <dd className="text-muted-foreground">{what}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </section>
    </>
  )
}

export function HelpDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  useAppKeysOff(open, onOpenChange)
  const page = useUIStore((s) => s.helpPage)
  const title = page === 'news' ? 'What’s new' : 'How Strata works'
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content className="fixed inset-0 z-50 bg-background focus:outline-hidden" aria-describedby={undefined}>
          {/* Keyed by page, so each opens at its top. */}
          <div key={page} className="absolute inset-0 overflow-y-auto">
            <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-border bg-background/95 px-4 py-2.5 backdrop-blur sm:px-8">
              <DialogPrimitive.Title className="text-sm font-semibold text-foreground">{title}</DialogPrimitive.Title>
              <span className="hidden text-xs text-muted-foreground sm:inline">Strata is in beta. Save often.</span>
              <DialogPrimitive.Close
                className="ml-auto flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X size={13} aria-hidden />
                Close
                <kbd className="font-sans text-[11px] text-muted-foreground">Esc</kbd>
              </DialogPrimitive.Close>
            </header>

            <div className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-8 sm:px-8">
              {page === 'news' ? <WhatsNew /> : <Guide />}

              <p className="border-t border-border pt-4 text-xs text-muted-foreground">
                Strata {versionLabel()}. Found a problem?{' '}
                <a className="text-primary underline underline-offset-2" href={feedbackUrl()} target="_blank" rel="noreferrer">
                  Send feedback
                </a>
                , or{' '}
                <a
                  className="text-primary underline underline-offset-2"
                  href="https://github.com/devinchaloux/strata/issues"
                  target="_blank"
                  rel="noreferrer"
                >
                  report it on GitHub
                </a>
                .
              </p>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

