/**
 * The strip above the blocks (hidden blocks, Add widget) and the Tempo offer.
 * Split out of ../WorkArea.tsx, which assembles the block.
 */
import { useState } from 'react'
import { Eye, Plus } from 'lucide-react'
import { WIDGET_NAMES } from '@/lib/widgets'
import { PreviewTag } from '@/components/PreviewTag'
import { tempoSummary } from '@/lib/tempoLane'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { WidgetBlock } from '@/types/strata'
import { ZoomControls, type ZoomControlProps } from './ZoomControls'

/**
 * Above the blocks, in the editor: the hidden blocks, each brought back with
 * a click, and Add widget. When the Segments block is hidden, the zoom controls
 * it carries come here. Nothing shows while every block is shown and nothing
 * more can be added, so the strip costs no room most of the time.
 */
export function WidgetStrip({ blocks, zoom }: { blocks: WidgetBlock[]; zoom: ZoomControlProps | null }) {
  const setWidgetHidden = useDocumentStore((s) => s.setWidgetHidden)
  const addTempoWidget = useDocumentStore((s) => s.addTempoWidget)
  const addStreamsWidget = useDocumentStore((s) => s.addStreamsWidget)
  const hasBars = useDocumentStore((s) => !!s.document?.layers.some((l) => l.role === 'bars' && l.type === 'segmentation'))
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const hidden = blocks.filter((w) => w.hidden && w.type in WIDGET_NAMES)
  const canAddTempo = !blocks.some((w) => w.type === 'tempo')
  const canAddStreams = !blocks.some((w) => w.type === 'streams')
  if (!hidden.length && !canAddTempo && !canAddStreams && !zoom) return null
  const offer = canAddTempo ? <TempoOffer /> : null
  const chip = 'flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-accent'
  return (
    <div data-diagram-top className="flex shrink-0 items-center gap-1 pb-1" style={{ color: 'var(--ink-muted)' }}>
      {hidden.length > 0 && <span className="text-[11px]">Hidden:</span>}
      {hidden.map((w) => (
        <button key={w.type} className={chip} onClick={() => setWidgetHidden(w.type, false)} title={`Show ${WIDGET_NAMES[w.type]}`}>
          <Eye size={11} />
          {WIDGET_NAMES[w.type]}
        </button>
      ))}
      {(canAddTempo || canAddStreams) && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button className={chip} title="Add another kind of analysis on the same timeline.">
              <Plus size={11} />
              Add widget
            </button>
          </PopoverTrigger>
          {/* Choosing a widget moves on to it: focus doesn't go back to Add widget, which,
              arriving late on a slow machine, closed the new block's first menu. */}
          <PopoverContent align="start" className="flex w-72 flex-col gap-1 p-2 text-[13px]" onCloseAutoFocus={(e) => e.preventDefault()}>
            {canAddStreams && (
              <button
                className="flex flex-col items-start rounded px-2 py-1.5 text-left hover:bg-accent"
                onClick={() => {
                  const id = addStreamsWidget()
                  if (id) useUIStore.getState().selectStream(id, null)
                  else useUIStore.getState().setActiveWidget('streams')
                  setOpen(false)
                }}
              >
                <span className="flex items-center gap-1.5" style={{ color: 'var(--ink-primary)' }}>
                  Streams <PreviewTag />
                </span>
                <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  What sounds when: instruments, effects and melodies, with how prominent and how close each is.
                </span>
              </button>
            )}
            {canAddTempo && (
            <button
              className="flex flex-col items-start rounded px-2 py-1.5 text-left hover:bg-accent disabled:opacity-50 disabled:hover:bg-transparent"
              disabled={!hasBars}
              onClick={() => {
                if (addTempoWidget()) setOpen(false)
                else setNote('Turn on Bar layer in a layer’s ⋯ menu first.')
              }}
            >
              <span style={{ color: 'var(--ink-primary)' }}>Tempo</span>
              <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                {hasBars ? 'See each bar’s tempo, read from the bar layer.' : 'Turn on Bar layer in a layer’s ⋯ menu first.'}
              </span>
            </button>
            )}
            {note && <p className="px-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>{note}</p>}
          </PopoverContent>
        </Popover>
      )}
      {offer}
      {zoom && (
        <div className="ml-auto">
          <ZoomControls {...zoom} />
        </div>
      )}
    </div>
  )
}

/**
 * Just after a layer becomes the bar layer: Tempo offered if the bars' tempo
 * moves, or a note that it's steady (lib/tempoLane.ts tempoSummary; more than
 * TEMPO_MOVES_BPM). Nothing is added unasked (docs/decisions.md, "Where
 * Controls Live").
 */
export function TempoOffer() {
  const layerId = useUIStore((s) => s.tempoOffer)
  const setTempoOffer = useUIStore((s) => s.setTempoOffer)
  const doc = useDocumentStore((s) => s.document)
  const addTempoWidget = useDocumentStore((s) => s.addTempoWidget)
  const layer = layerId ? doc?.layers.find((l) => l.id === layerId && l.role === 'bars') : null
  const summary = doc && layer ? tempoSummary(doc, layer) : null
  if (!summary) return null
  const r = (x: number) => Math.round(x)
  const show = () => {
    addTempoWidget()
    setTempoOffer(null)
  }
  const chip = 'rounded border px-1.5 py-0.5 text-[11px] hover:bg-accent'
  return (
    <span
      role="status"
      className="ml-2 flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px]"
      style={summary.moves ? { background: 'var(--ink-primary)', color: 'var(--canvas)' } : { background: 'var(--guide-faint)', color: 'var(--ink-secondary)' }}
    >
      {summary.moves ? `Tempo varies, ${r(summary.low)}–${r(summary.high)} BPM` : `Steady tempo, ${r(summary.median)} BPM`}
      <button type="button" className={chip} style={{ borderColor: 'currentColor' }} onClick={show}>
        {summary.moves ? 'Show Tempo' : 'Show'}
      </button>
      <button type="button" className={chip} style={{ borderColor: 'transparent' }} onClick={() => setTempoOffer(null)} aria-label="Not now" title="Not now">
        ×
      </button>
    </span>
  )
}
