/**
 * TempoBlock — the tempo widget's block (widgets/tempo.md): a framed card on
 * the shared timeline, one row per tempo layer, each drawing the tempo of the
 * layer of bars it reads (lib/tempoLane.ts tempoView).
 *
 * A row is a header cell, as wide as the Segments block's layer names so the
 * timelines line up, and a canvas that scrolls with the diagram: the tempo as
 * marked (a step line), as smoothed (a line through each bar, for the drawing
 * only), each boundary's deviation from the smoothed curve in ms, with
 * the tapping scatter shaded, and the tempo map (lib/tempoMap.ts): steady
 * stretches and even ramps, each labelled with its tempo or rate, corners
 * marked. Hovering a bar shows its tempo; clicking it
 * selects that bar. The block's top bar carries the controls WorkArea
 * hands it (move, hide, remove); while editing, a tool row under it holds
 * View ▾, Scale ▾ and Normalize… (./TempoMenus.tsx); each row's ⋯ holds its settings, its
 * name and the layer it reads.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { computePps, scrollableWidth } from '@/lib/timeline'
import { deviationRange, tempoView, tempoY, type TempoView } from '@/lib/tempoLane'
import { DeviationLines, TempoLines } from './figure'
import { EDITOR_TEMPO_THEME, bandTops, tempoRowHeight, viewHasLines } from './theme'
import { segmentSpans } from '@/lib/layers'
import { Playhead } from '@/components/Playhead'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { NormalizeButton, TempoScaleMenu, TempoViewMenu } from './TempoMenus'
import { NormalizeMode } from '@/components/NormalizePanel'
import { EditingTag } from '@/components/EditingTag'
import type { StrataDocument, TempoLayer } from '@/types/strata'

const TOP_BAR_HEIGHT = 24
const ROW_GAP = 3
const pickBar = (id: string) => useUIStore.getState().selectSpan(id)

export function TempoBlock({
  headerWidth,
  reading,
  controls,
  editing = false,
}: {
  headerWidth: number
  reading: boolean
  controls?: ReactNode
  /** Tempo is the widget being edited: its tool row shows, and its frame and tag say so. */
  editing?: boolean
}) {
  const doc = useDocumentStore((s) => s.document)
  const layers = (doc?.layers ?? []).filter((l): l is TempoLayer => l.type === 'tempo').sort((a, b) => b.displayOrder - a.displayOrder)
  if (!doc || !layers.length) return null
  return (
    <div data-keeps-selection data-touch-pan data-diagram-top className="relative shrink-0 overflow-hidden rounded-md bg-(--canvas)" style={{ marginBottom: 4 }}>
      <div className="flex items-center gap-1 border-b pl-2 pr-2" style={{ height: TOP_BAR_HEIGHT, borderColor: 'var(--hairline)' }}>
        <span className="text-[12px] font-medium" style={{ color: 'var(--ink-primary)' }}>
          Tempo
        </span>
        {editing && !reading && <EditingTag />}
        <div className="ml-auto flex items-center gap-0.5">{controls}</div>
      </div>
      {/* The tool row, while editing (docs/decisions.md, "Tempo Gets a Tool Row"). */}
      {!reading && editing && (
        <div className="flex flex-wrap items-center gap-1.5 border-b px-2 py-1" style={{ borderColor: 'var(--hairline)', background: 'var(--guide-faint)' }}>
          <TempoViewMenu layers={layers} />
          <TempoScaleMenu layers={layers} />
          <NormalizeButton doc={doc} />
        </div>
      )}
      {!reading && <NormalizeMode block="tempo" />}
      {layers.map((layer) => (
        <TempoRow key={layer.id} doc={doc} layer={layer} headerWidth={headerWidth} reading={reading} />
      ))}
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-md" style={{ border: editing && !reading ? '2px solid var(--ink-primary)' : '1px solid var(--ruler)' }} />
    </div>
  )
}

function TempoRow({ doc, layer, headerWidth, reading }: { doc: StrataDocument; layer: TempoLayer; headerWidth: number; reading: boolean }) {
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const viewportWidth = useUIStore((s) => s.viewportWidth)
  // Worked out again only when the analysis changes, not on every zoom and scroll.
  const cornerLayerId = useUIStore((s) => s.mapCornerLayerId)
  const view = useMemo(() => tempoView(doc, layer, cornerLayerId), [doc, layer, cornerLayerId])
  const pps = computePps(zoom)
  const height = tempoRowHeight(layer)
  const width = Math.max(scrollableWidth(doc.duration, zoom), viewportWidth)
  const { tempoTop, devTop } = bandTops(layer)

  return (
    <div className="flex w-full" style={{ height: height + ROW_GAP }}>
      <div className="flex shrink-0 items-start justify-between gap-1 border-r px-2 pt-1" style={{ width: headerWidth, borderColor: 'var(--hairline)' }}>
        <span className="truncate text-[12px]" style={{ color: 'var(--ink-primary)' }} title={layer.label}>
          {headerWidth > 60 ? layer.label : ''}
        </span>
        {!reading && headerWidth > 60 && <TempoSettings doc={doc} layer={layer} />}
      </div>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        {!view.source ? (
          <p className="px-2 pt-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            The layer this tempo reads is gone. Choose another in its settings (⋯).
          </p>
        ) : !viewHasLines(view) ? (
          <p className="px-2 pt-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {segmentSpans(view.source).length < 2 ? `Mark two bars or more on ${view.source.label} to see their tempo.` : reading ? 'Nothing is chosen to show.' : 'Choose what to show in View.'}
          </p>
        ) : (
          <>
            <svg style={{ position: 'absolute', top: 0, left: -scrollOffset, width, height, display: 'block' }}>
              {tempoTop !== null && <TempoLines view={view} top={tempoTop} pps={pps} width={width} theme={EDITOR_TEMPO_THEME} onPickBar={pickBar} />}
              {devTop !== null && <DeviationLines view={view} top={devTop} pps={pps} width={width} theme={EDITOR_TEMPO_THEME} />}
            </svg>
            <ScaleLabels view={view} tempoTop={tempoTop} devTop={devTop} />
            <Playhead height={height} opacity={0.5} />
          </>
        )}
      </div>
    </div>
  )
}

/** The scales' labels, kept at the canvas's left edge while the drawing scrolls. */
function ScaleLabels({ view, tempoTop, devTop }: { view: TempoView; tempoTop: number | null; devTop: number | null }) {
  const label = 'absolute whitespace-nowrap px-0.5'
  return (
    <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1 text-[10px] leading-none tabular-nums" style={{ color: 'var(--ink-muted)' }}>
      {tempoTop !== null &&
        view.scale.ticks.map((t) => (
          <span key={t} className={label} style={{ top: tempoY(t, view.scale, tempoTop) - 11, background: 'var(--canvas)' }}>
            {t === view.scale.max ? `${t} BPM` : t}
          </span>
        ))}
      {devTop !== null && (
        <span className={label} style={{ top: devTop + 3, background: 'var(--canvas)' }}>
          ±{deviationRange(view)} ms · scatter ±{Math.round(view.scatterMs)} ms
        </span>
      )}
    </div>
  )
}

/** A tempo row's settings: its name and the layer it reads. What it shows is in the tool row's menus. */
function TempoSettings({ doc, layer }: { doc: StrataDocument; layer: TempoLayer }) {
  const updateLayer = useDocumentStore((s) => s.updateLayer)
  const setSource = useDocumentStore((s) => s.setTempoSource)
  const [open, setOpen] = useState(false)
  const forms = doc.layers.filter((l) => l.type === 'segmentation')
  const box = 'rounded border px-1.5 py-0.5 text-xs'
  const boxStyle = { borderColor: 'var(--hairline)', color: 'var(--ink-primary)', background: 'transparent' }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="shrink-0 rounded p-0.5 hover:bg-accent" style={{ color: 'var(--ink-muted)' }} aria-label="Tempo settings" title="Tempo settings">
          <MoreHorizontal size={14} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-64 flex-col gap-3 p-3 text-[13px]">
        <label className="flex flex-col gap-1">
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Name</span>
          <input className={box} style={boxStyle} value={layer.label} onChange={(e) => updateLayer(layer.id, { label: e.target.value || 'Tempo' })} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>Reads the bars of</span>
          <select className={box} style={boxStyle} value={layer.data.source.layerId} onChange={(e) => setSource(layer.id, e.target.value)}>
            {!forms.some((l) => l.id === layer.data.source.layerId) && <option value={layer.data.source.layerId}>(gone)</option>}
            {forms.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
                {l.role === 'bars' ? ' (bar layer)' : ''}
              </option>
            ))}
          </select>
        </label>
      </PopoverContent>
    </Popover>
  )
}
