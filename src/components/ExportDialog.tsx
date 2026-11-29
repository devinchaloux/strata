/**
 * ExportDialog — save the widgets as a figure (SVG, PNG for slides, or PDF
 * through the browser's print dialog).
 *
 * A checkbox per widget chooses what goes in; the chosen widgets stack in
 * their on-screen order over one time axis (widgets/exportFigure.tsx). The
 * Separate files switch saves one file per widget instead, each with the same
 * range, width and margins, so they line up; the PDF is always the stacked
 * figure.
 *
 * The range defaults to the selected spans when there are any, which is the
 * vision's "span as shortcut": click the Exposition, open Export, and the range
 * is already the Exposition; adjust the times to take in an elision or a
 * pickup. Hidden layers are left out, so hiding a layer is how to leave it out
 * of a figure. The preview is the exported SVG itself, so what you see is
 * exactly what you save. "Commentary in the PDF" adds, after the figure, the
 * commentary whose time falls in the range; the SVG and PNG stay figures.
 */
import { useEffect, useMemo, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { exportLayers } from '@/widgets/segmentation/exportSvg'
import { exportTempoLayers } from '@/widgets/tempo/exportSvg'
import { exportFigureFiles, exportFigureSvg, exportWidgets } from '@/widgets/exportFigure'
import { isStaleBuildError, STALE_BUILD_MESSAGE } from '@/lib/staleBuild'
import { downloadBlob, fileBaseName } from '@/lib/fileIO'
import { printFigure } from '@/lib/printFigure'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { TimeInput } from './TimeInput'
import { allBlocks, commentarySectionsHtml, commentaryToHtml, commentaryToMarkdown } from '@/widgets/written-analysis/commentary'
import type { BlockType, StrataDocument } from '@/types/strata'

/** A file name's ending for each widget saved alone. */
const FILE_PART: Record<BlockType, string> = { segmentation: 'segmentation', tempo: 'tempo', streams: 'streams' }
const WIDGET_LABEL: Record<BlockType, string> = { segmentation: 'Segments', tempo: 'Tempo', streams: 'Streams' }

type RangeMode = 'all' | 'selection' | 'custom'

/** The time range covered by the selected spans, or null with no selection. */
function selectionRange(doc: StrataDocument, ids: string[]): [number, number] | null {
  if (ids.length === 0) return null
  const set = new Set(ids)
  const spans = doc.layers.flatMap((l) => (l.type === 'segmentation' ? l.data.spans : [])).filter((s) => set.has(s.id))
  if (spans.length === 0) return null
  return [Math.min(...spans.map((s) => s.startTime)), Math.max(...spans.map((s) => s.endTime))]
}

/** Rasterise an SVG string at `scale`× for slides and documents that don't take SVG. */
async function svgToPng(svg: string, scale: number): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error("The browser couldn't draw the figure as an image."))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error("The browser couldn't create an image to draw into.")
    ctx.scale(scale, scale)
    ctx.drawImage(img, 0, 0)
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("The browser couldn't encode the PNG."))), 'image/png'),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function ExportDialog() {
  const doc = useDocumentStore((s) => s.document)
  const open = useUIStore((s) => s.exportOpen)
  const setOpen = useUIStore((s) => s.setExportOpen)
  const selectedIds = useUIStore((s) => s.selectedSpanIds)
  const showAppMessage = useUIStore((s) => s.showAppMessage)

  const selRange = useMemo(() => (doc ? selectionRange(doc, selectedIds) : null), [doc, selectedIds])
  const [mode, setMode] = useState<RangeMode>('all')
  const [custom, setCustom] = useState<[number, number]>([0, 0])
  const [width, setWidth] = useState(1200)
  const [includeMarkers, setIncludeMarkers] = useState(true)
  const [includeAxis, setIncludeAxis] = useState(true)
  // The PDF only: the SVG and PNG are figures, and the commentary has its
  // own HTML and Markdown exports.
  const [includeCommentary, setIncludeCommentary] = useState(false)
  const [svg, setSvg] = useState('')
  // With Separate files on, one figure per widget; the stacked `svg` is still
  // made, for the PDF.
  const [files, setFiles] = useState<Array<{ type: BlockType; svg: string }>>([])
  // Which layers go in the figure: chosen here, apart from what the editor
  // shows. Starts from the visible ones each time the dialog opens.
  const [layerIds, setLayerIds] = useState<string[]>([])
  // Which widgets go in: starts from the ones the editor shows.
  const [widgets, setWidgets] = useState<BlockType[]>([])
  const [separate, setSeparate] = useState(false)

  // Each time the dialog opens, start from the selection if there is one.
  // Only on open: later selection changes shouldn't reset a range being edited.
  // Noticed during render, not in an effect (react-hooks/set-state-in-effect).
  const [openSeen, setOpenSeen] = useState(false)
  if (openSeen !== open) {
    setOpenSeen(open)
    if (open && doc) {
      setMode(selRange ? 'selection' : 'all')
      setCustom(selRange ?? [0, doc.duration])
      setLayerIds([...exportLayers(doc), ...exportTempoLayers(doc), ...doc.layers.filter((l) => l.type === 'streams' && l.visibility)].map((l) => l.id))
      setWidgets(exportWidgets(doc).filter((w) => w.shown).map((w) => w.type))
    }
  }

  const range: [number, number] | null = !doc
    ? null
    : mode === 'selection' && selRange
      ? selRange
      : mode === 'custom'
        ? custom
        : [0, doc.duration]

  // Re-render the preview whenever an option changes.
  useEffect(() => {
    if (!open || !doc || !range || range[1] <= range[0]) return
    let cancelled = false
    const opts = { start: range[0], end: range[1], width, includeMarkers, includeAxis, layerIds, widgets, colorblindSafe: useUIStore.getState().colorblindSafe }
    Promise.all([exportFigureSvg(doc, opts), separate ? exportFigureFiles(doc, opts) : Promise.resolve([])])
      .then(([s, f]) => {
        if (cancelled) return
        setSvg(s)
        setFiles(f)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setSvg('')
        setFiles([])
        if (isStaleBuildError(e)) showAppMessage(STALE_BUILD_MESSAGE.title, STALE_BUILD_MESSAGE.lines)
        else console.error('Export preview failed:', e)
      })
    return () => {
      cancelled = true
    }
    // range is derived from the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, doc, mode, custom[0], custom[1], selRange?.[0], selRange?.[1], width, includeMarkers, includeAxis, layerIds, widgets, separate])

  if (!doc) return null
  const available = exportWidgets(doc)
  const everyId = doc.layers.map((l) => l.id)
  // The layers of the chosen widgets, in on-screen order.
  const allLayers = available
    .filter((w) => widgets.includes(w.type))
    .flatMap((w) =>
      w.type === 'segmentation'
        ? exportLayers(doc, everyId)
        : w.type === 'tempo'
          ? exportTempoLayers(doc, everyId)
          : doc.layers.filter((l) => l.type === 'streams' && l.data.spans.length > 0),
    )
  const noLayers = !allLayers.some((l) => layerIds.includes(l.id))
  const hasSegments = widgets.includes('segmentation')
  // Separate files only means something with two widgets or more.
  const splitting = separate && widgets.length > 1
  const hasCommentary = allBlocks(doc).length > 0
  const base = fileBaseName(doc)
  // The document as it is now, for the PDF's commentary (a function declared
  // below doesn't keep the null check above).
  const current = doc

  // One widget alone keeps its own file name; a stacked figure is "-figure".
  const stackedName = widgets.length === 1 ? `${base}-${FILE_PART[widgets[0]]}` : `${base}-figure`
  const saved = splitting ? files.map((f) => ({ svg: f.svg, name: `${base}-${FILE_PART[f.type]}` })) : [{ svg, name: stackedName }]

  function saveSvg() {
    for (const f of saved) downloadBlob(new Blob([f.svg], { type: 'image/svg+xml' }), `${f.name}.svg`)
  }

  async function savePng() {
    try {
      for (const f of saved) downloadBlob(await svgToPng(f.svg, 2), `${f.name}.png`)
    } catch (e) {
      showAppMessage("Couldn't make the PNG", [e instanceof Error ? e.message : String(e), 'You can still download the SVG.'])
    }
  }

  async function savePdf() {
    try {
      // Empty when no commentary falls in the range: then the figure prints alone.
      const commentary = includeCommentary && hasCommentary && range ? await commentarySectionsHtml(current, range) : ''
      await printFigure(svg, stackedName, commentary || undefined)
    } catch (e) {
      showAppMessage("Couldn't open the print page", [e instanceof Error ? e.message : String(e), 'You can still download the SVG.'])
    }
  }

  const radio = (value: RangeMode, label: string, disabled = false) => (
    <label className={`flex items-center gap-1.5 text-xs ${disabled ? 'opacity-40' : ''}`}>
      <input
        type="radio"
        name="export-range"
        id={`export-range-${value}`}
        checked={mode === value}
        disabled={disabled}
        onChange={() => setMode(value)}
      />
      {label}
    </label>
  )

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Export a figure</DialogTitle>
          <DialogDescription>Choose the widgets, their layers and the time range.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="text-xs font-medium text-foreground">Range</span>
            {radio('all', 'Whole track')}
            {radio('selection', 'Selected spans', !selRange)}
            {radio('custom', 'Custom')}
            {mode === 'custom' && (
              <span className="flex items-center gap-1.5">
                <TimeInput value={custom[0]} title="Start" onCommit={(t) => setCustom([Math.max(0, t), custom[1]])} />
                <span className="text-xs text-muted-foreground">to</span>
                <TimeInput value={custom[1]} title="End" onCommit={(t) => setCustom([custom[0], Math.min(doc.duration, t)])} />
              </span>
            )}
          </div>

          {available.length > 1 && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Widgets">
              <span className="text-xs font-medium text-foreground">Widgets</span>
              {available.map((w) => (
                <label key={w.type} className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={widgets.includes(w.type)}
                    onChange={(e) => setWidgets(e.target.checked ? [...widgets, w.type] : widgets.filter((t) => t !== w.type))}
                  />
                  {WIDGET_LABEL[w.type]}
                </label>
              ))}
              {widgets.length > 1 && (
                <label
                  className="flex items-center gap-1.5 text-xs"
                  htmlFor="export-separate"
                  title="One SVG or PNG per widget, with the same range, width and margins, so they line up. The PDF stays one figure."
                >
                  <input id="export-separate" type="checkbox" checked={separate} onChange={(e) => setSeparate(e.target.checked)} />
                  Separate files
                </label>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2" role="group" aria-label="Layers">
            <span className="text-xs font-medium text-foreground">Layers</span>
            {allLayers.map((l) => (
              <label key={l.id} className="flex items-center gap-1.5 text-xs">
                <input
                  type="checkbox"
                  checked={layerIds.includes(l.id)}
                  onChange={(e) => setLayerIds(e.target.checked ? [...layerIds, l.id] : layerIds.filter((id) => id !== l.id))}
                />
                {l.label || 'Untitled layer'}
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <label className="flex items-center gap-1.5 text-xs" htmlFor="export-width">
              Width
              <input
                id="export-width"
                type="number"
                min={300}
                max={6000}
                step={100}
                value={width}
                onChange={(e) => setWidth(Math.max(300, Math.min(6000, Number(e.target.value) || 1200)))}
                className="w-20 rounded border border-border bg-card px-1.5 py-0.5 text-xs tabular-nums"
              />
              px
            </label>
            {hasSegments && (
              <label className="flex items-center gap-1.5 text-xs" htmlFor="export-markers">
                <input id="export-markers" type="checkbox" checked={includeMarkers} onChange={(e) => setIncludeMarkers(e.target.checked)} />
                Point markers
              </label>
            )}
            <label className="flex items-center gap-1.5 text-xs" htmlFor="export-axis">
              <input id="export-axis" type="checkbox" checked={includeAxis} onChange={(e) => setIncludeAxis(e.target.checked)} />
              Time axis
            </label>
            {hasCommentary && (
              <label
                className="flex items-center gap-1.5 text-xs"
                htmlFor="export-commentary"
                title="In the PDF only: the commentary in this range, in time order, after the figure"
              >
                <input
                  id="export-commentary"
                  type="checkbox"
                  checked={includeCommentary}
                  onChange={(e) => setIncludeCommentary(e.target.checked)}
                />
                Commentary in the PDF
              </label>
            )}
          </div>

          <div className="max-h-[50vh] overflow-auto rounded border border-border bg-white p-2">
            {noLayers ? (
              <p className="p-6 text-center text-xs text-muted-foreground">Choose at least one layer to export.</p>
            ) : (
              // The exported SVGs themselves, scaled to fit: the preview is the file.
              <div className="flex flex-col gap-3">
                {saved.map((f) => (
                  <div key={f.name} className="[&>svg]:h-auto [&>svg]:max-w-full" dangerouslySetInnerHTML={{ __html: f.svg }} />
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {hasCommentary && (
              <Button
                variant="ghost"
                size="sm"
                className="mr-auto"
                title="All commentary as one web page, in time order"
                onClick={async () => downloadBlob(new Blob([await commentaryToHtml(doc)], { type: 'text/html' }), `${base}-commentary.html`)}
              >
                <Download size={13} aria-hidden /> Commentary (HTML)
              </Button>
            )}
            {hasCommentary && (
              <Button
                variant="ghost"
                size="sm"
                title="All commentary as Markdown, in time order"
                onClick={() =>
                  downloadBlob(new Blob([commentaryToMarkdown(doc)], { type: 'text/markdown' }), `${base}-commentary.md`)
                }
              >
                <Download size={13} aria-hidden /> Markdown
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={!svg || noLayers}
              title="Choose Save as PDF in the print dialog"
              onClick={savePdf}
            >
              <Printer size={13} aria-hidden /> PDF
            </Button>
            <Button variant="outline" size="sm" disabled={!svg || noLayers} onClick={savePng}>
              <Download size={13} aria-hidden /> PNG
            </Button>
            <Button
              size="sm"
              disabled={!svg || noLayers}
              onClick={saveSvg}
            >
              <Download size={13} aria-hidden /> SVG
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
