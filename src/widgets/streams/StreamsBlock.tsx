/**
 * StreamsBlock — the Streams widget's block (widgets/streams.md;
 * docs/decisions.md, "Streams Are Made of Sections"): a framed card on the
 * shared timeline, one row per stream, grouped when the analyst groups them.
 *
 * While it is the widget being edited it shows, top to bottom:
 * - the tool row: + Stream, the prominence steps (a brush),
 *   Split ▾, Group (two or more streams selected), a chip naming the tool or
 *   stretch in hand, and the Guides chip;
 * - the section strip: a clickable row per guide layer (and the grid's bars);
 * - the streams: a header column (grip, name, ⋯) and the canvas
 *   (./StreamsCanvas.tsx), where every pointer gesture lives.
 * The keys are in ./keys.ts; the Inspector's content in ./StreamSpanPanel.tsx.
 */
import { useState, type ReactNode } from 'react'
import { BlockBar } from '@/components/workArea/BlockBar'
import { startsEditing } from '@/lib/startsEditing'
import { KEY } from '@/lib/platform'
import { ChevronDown, ChevronRight, GripVertical, MoreHorizontal, Plus, X } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { computePps } from '@/lib/timeline'
import { segmentSpans } from '@/lib/layers'
import { formatClock } from '@/lib/youtube'
import { spanTypeName } from '@/lib/vocabulary'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { inputClass } from '@/components/Field'
import { EditingTag } from '@/components/EditingTag'
import { PreviewTag } from '@/components/PreviewTag'
import { RemoveWarning } from '@/components/RemoveWarning'
import { TOOL, TOOL_NOTE } from '@/lib/toolRow'
import { NamedMenu } from '@/components/NamedMenu'
import { GRID_BARS, GRID_BEATS, chosenGrid, clearStream, fillStream, gridBars, guideLayers, guideLines, hasGrid, isCovered, splitStreamSpan, stripLayers } from '@/lib/streamPaint'
import {
  addStream,
  blockSteps,
  clampSteps,
  DEPTH_SHOWN,
  findStreamSpan,
  losesData,
  moveGroupBefore,
  moveStreamBeside,
  moveStreamToGroup,
  orderedStreams,
  removalCost,
  removeGroup,
  removeStream,
  renameStreamTerm,
  setStreamsBlock,
  setStreamType,
  stepName,
  stepsNamed,
  streamColor,
  streamGroups,
  streamTerm,
  updateGroup,
  updateStream,
  addGroup,
  fromStep,
  toStep,
} from '@/lib/streams'
import { rampStart, sectionAt, sectionLevel, setLevels, updateSections, withRamp } from '@/lib/streamSections'
import { groupByFamily, groupStreams } from '@/lib/streamGroups'
import { withOwnTerm } from '@/lib/streamVocab'
import { StreamsCanvas } from './StreamsCanvas'
import { StreamTermPicker } from './StreamTermPicker'
import { STREAM_GROUP_H, STREAM_ROW_H, groupHeight, streamsLayout, type StreamsRow } from './theme'
import type { StrataDocument, StreamSpan, StreamsLayer } from '@/types/strata'

const STRIP_H = 16
/** The Group list's last row, which asks for a new group's name. */
const NEW_GROUP = '__new-group__'

export function StreamsBlock({ headerWidth, reading, controls }: { headerWidth: number; reading: boolean; controls?: ReactNode }) {
  const doc = useDocumentStore((s) => s.document)
  const active = useUIStore((s) => s.activeWidget === 'streams') && !reading
  const setActiveWidget = useUIStore((s) => s.setActiveWidget)
  const [folded, setFolded] = useState<Set<string>>(new Set())
  if (!doc) return null
  const { rows, height } = streamsLayout(doc, folded)
  const toggleFold = (id: string) => setFolded((f) => (f.has(id) ? new Set([...f].filter((x) => x !== id)) : new Set([...f, id])))

  return (
    <div
      data-keeps-selection
      data-touch-pan
      data-diagram-top
      className="relative shrink-0 overflow-hidden bg-(--canvas)"
      style={{ marginBottom: 4 }}
      onPointerDownCapture={(e) => !reading && startsEditing(e) && setActiveWidget('streams')}
    >
      <StreamsBar doc={doc} active={active} reading={reading} controls={controls} />
      {rows.length === 0 ? (
        <p className="px-2 py-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          {reading ? 'No streams yet.' : active ? 'Add a stream with + Stream: an instrument, a voice, an effect.' : 'Click here to edit Streams, then add a stream.'}
        </p>
      ) : (
        <>
          {!reading && <SectionStrip doc={doc} headerWidth={headerWidth} />}
          <div className="flex w-full">
            <RowHeaders doc={doc} rows={rows} height={height} width={headerWidth} reading={reading} onFold={toggleFold} />
            <StreamsCanvas doc={doc} rows={rows} height={height} reading={reading} />
          </div>
        </>
      )}
      {/* The frame: strong while this is the widget being edited. */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ border: active ? '2px solid var(--ink-primary)' : '1px solid var(--ruler)' }} />
    </div>
  )
}

// ── The section strip ──

/**
 * A clickable row per guide layer above the streams, top to bottom as
 * Segments shows them, and one of bar numbers when the grid is a guide
 * (docs/decisions.md, "Streams Are Made of Sections"). A click goes to a
 * section's start and a double-click plays from there, as on Segments.
 * Shift-click picks the section as a stretch over the selected streams, for
 * a prominence step to paint (a second Shift-click stretches it).
 */
function SectionStrip({ doc, headerWidth }: { doc: StrataDocument; headerWidth: number }) {
  const on = useUIStore((s) => s.streamGuides)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const range = useUIStore((s) => s.streamRange)
  if (!on) return null
  const layers = stripLayers(doc, guideIds)
  const bars = gridBars(doc, guideIds)
  if (!layers.length && !bars.length) return null
  const pps = computePps(zoom)
  type Cell = { id: string; from: number; to: number; text: string; full: string; kind: string }
  const rowsOf: Array<{ key: string; name: string; cells: Cell[] }> = [
    ...layers.map((layer) => ({
      key: layer.id,
      name: layer.label || 'Untitled',
      cells: segmentSpans(layer).map((sp) => {
        // An unnamed section shows its type's letter, or nothing; it is still a place to click.
        const text = (sp.label ?? '').trim() || (sp.type ? (spanTypeName(sp.type, doc.vocabulary.spanTypes) ?? '') : '')
        // What makes two sections "the same kind": their type, else their label.
        const kind = sp.type ?? ((sp.label ?? '').trim() ? `label:${(sp.label ?? '').trim()}` : '')
        return { id: sp.id, from: sp.startTime, to: sp.endTime, text, full: text || `${formatClock(sp.startTime)}–${formatClock(sp.endTime)}`, kind }
      }),
    })),
    ...(bars.length ? [{ key: 'grid', name: 'Bars', cells: bars.map((b) => ({ id: `bar-${b.from}`, from: b.from, to: b.to, text: String(b.bar), full: `Bar ${b.bar}`, kind: '' })) }] : []),
  ]
  const pick = (e: React.MouseEvent, cell: Cell, row: Cell[]) => {
    const ui = useUIStore.getState()
    // Alt-click: the selected streams on in every section of this kind (every
    // Drop), or, when they are on in all of them already, off in all of them.
    if (e.altKey) {
      const streams = ui.streamLayerIds
      if (!streams.length) {
        ui.showToast('Select the streams first: click a name, Shift-click more', { undo: false })
        return
      }
      const same = cell.kind ? row.filter((c) => c.kind === cell.kind) : [cell]
      const d0 = useDocumentStore.getState().document
      if (!d0) return
      const allOn = streams.every((id) => same.every((c) => isCovered(d0, id, c.from, c.to)))
      useDocumentStore.getState().applyStreams((d) =>
        streams.reduce((acc, id) => same.reduce((a2, c) => (allOn ? clearStream(a2, id, c.from, c.to) : fillStream(a2, id, c.from, c.to, blockSteps(a2).prominence)), acc), d),
      )
      const who = streams.length === 1 ? (orderedStreams(d0).find((l) => l.id === streams[0])?.label ?? '1 stream') : `${streams.length} streams`
      ui.showToast(`${who} ${allOn ? 'off' : 'on'} in ${same.length === 1 ? cell.full : `every ${cell.text || 'section like it'} (${same.length})`}`)
      return
    }
    if (e.shiftKey) {
      if (!ui.streamLayerIds.length) {
        ui.showToast('Select the streams first: click a name, Shift-click more', { undo: false })
        return
      }
      const r = ui.streamRange
      // A second Shift-click stretches the pick to take in this section too.
      const next = r ? { from: Math.min(r.from, cell.from), to: Math.max(r.to, cell.to), label: r.from <= cell.from ? `${r.label.split('–')[0]}–${cell.full}` : `${cell.full}–${r.label.split('–').pop()}` } : { from: cell.from, to: cell.to, label: cell.full }
      ui.setStreamRange(next)
      return
    }
    ui.requestSeek(cell.from)
  }
  return (
    <div className="flex w-full flex-col border-b" style={{ borderColor: 'var(--hairline)' }}>
      {rowsOf.map((row) => (
        <div key={row.key} className="flex w-full" style={{ height: STRIP_H }} aria-label={`Sections from ${row.name}`}>
          {/* The layer's name, drawn by CSS from data-name, so it isn't a second copy of the name in the page's text. */}
          <div className="shrink-0 truncate pl-2 text-[10px] leading-4 before:content-[attr(data-name)]" style={{ width: headerWidth, color: 'var(--ink-faint)' }} data-name={row.name} title={row.name} />
          <div className="relative min-w-0 flex-1 overflow-hidden">
            {row.cells.map((c) => {
              const inRange = !!range && c.from >= range.from - 1e-3 && c.to <= range.to + 1e-3
              return (
                <button
                  key={c.id}
                  type="button"
                  data-strip-cell={c.id}
                  className="absolute top-0 truncate border-l px-1 text-left text-[10px] leading-4 hover:bg-accent"
                  style={{
                    left: c.from * pps - scrollOffset,
                    width: (c.to - c.from) * pps,
                    height: STRIP_H,
                    borderColor: 'var(--ink-faint)',
                    color: 'var(--ink-muted)',
                    background: inRange ? 'var(--guide-faint)' : undefined,
                    fontWeight: inRange ? 600 : undefined,
                  }}
                  title={`${c.full}: click to go to ${formatClock(c.from)}, double-click to play. With streams selected: Shift-click picks it, Alt-click switches them on in every ${c.text || 'section like it'}`}
                  onClick={(e) => pick(e, c, row.cells)}
                  onDoubleClick={() => useUIStore.getState().requestSeek(c.from, true)}
                >
                  {c.text}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── The tool row ──

/** A tool in the hand is a solid cell; the rest are the row's plain ones. */
const toolCell = (on: boolean) => `${TOOL} ${on ? 'bg-(--ink-primary)! text-(--canvas)!' : ''}`

/** The name bar, and the tools in it while Streams is being edited. */
function StreamsBar({ doc, active, reading, controls }: { doc: StrataDocument; active: boolean; reading: boolean; controls?: ReactNode }) {
  const setPaint = useUIStore((s) => s.setStreamPaint)
  const setPending = useUIStore((s) => s.setStreamPendingStart)
  const setRange = useUIStore((s) => s.setStreamRange)
  const spanId = useUIStore((s) => s.streamSpanId)
  const pending = useUIStore((s) => s.streamPendingStart)
  const currentTime = useUIStore((s) => s.currentTime)
  const paint = useUIStore((s) => s.streamPaint)
  const step = useUIStore((s) => s.streamPaintStep)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const range = useUIStore((s) => s.streamRange)
  const layerIds = useUIStore((s) => s.streamLayerIds)
  const hit = spanId ? findStreamSpan(doc, spanId) : null
  const t = hit ? Math.max(hit.span.startTime, Math.min(hit.span.endTime, currentTime)) : currentTime
  const hasGuides = guideLines(doc, guideIds).length > 0
  const steps = blockSteps(doc).prominence

  // What is in hand, named in one chip that puts it down. Nothing in hand: a hint.
  const inHand: { text: string; stop: () => void } | null =
    pending !== null
      ? { text: `● From ${formatClock(pending)}: press B where it stops`, stop: () => setPending(null) }
      : paint === 'value'
        ? { text: `Painting ${stepName('prominence', step, steps)}`, stop: () => setPaint(null) }
        : paint === 'erase'
          ? { text: 'Erasing', stop: () => setPaint(null) }
          : paint === 'split'
            ? { text: 'Splitting at a guide line', stop: () => setPaint(null) }
            : range
              ? { text: `${range.label} in ${layerIds.length === 1 ? '1 stream' : `${layerIds.length} streams`}: press 1–${Math.min(9, steps)}`, stop: () => setRange(null) }
              : null
  const hint = hit ? null : hasGuides ? 'Drag over blank space to add; click or drag over sections to select them' : 'Drag in a row, or press B to start and stop'
  const splits = ((hit && !paint) || paint === 'split') && pending === null
  const several = layerIds.length > 1
  const brushes = hasGuides || !!hit

  return (
    <BlockBar
      name="Streams"
      tags={
        <>
          {!reading && <PreviewTag />}
          {active && <EditingTag />}
        </>
      }
      tools={
        active
          ? (short) => (
              <>
                <AddStreamMenu doc={doc} />
                {brushes && <PaintControls doc={doc} short={short} />}
                <button
                  type="button"
                  aria-pressed={paint === 'erase'}
                  onClick={() => setPaint(paint === 'erase' ? null : 'erase')}
                  title="Click or drag over sections to erase them"
                  className={toolCell(paint === 'erase')}
                >
                  Eraser
                </button>
                {splits && <SplitMenu doc={doc} span={hit?.span ?? null} t={t} />}
                {pending === null && <RampMenu doc={doc} />}
                {several && <SelectSectionsMenu doc={doc} />}
                {several && <GroupButton />}
                <GuidesChip doc={doc} short={short} />
              </>
            )
          : undefined
      }
      toolsKey={[active, brushes, steps, splits, pending === null, several, !!inHand, guideIds?.join()].join('|')}
      note={
        active &&
        (inHand ? (
          <button
            type="button"
            data-in-hand
            onClick={inHand.stop}
            title={`${inHand.text}. Click, or press Esc, to stop.`}
            className="flex min-w-24 items-center gap-1 rounded px-1.5 text-[11px] font-medium"
            style={{ background: 'var(--ink-primary)', color: 'var(--canvas)', lineHeight: '20px' }}
          >
            <span className="truncate">{inHand.text}</span>
            <span className="shrink-0 opacity-70">Esc</span>
            <X size={11} className="shrink-0" aria-label="Stop" />
          </button>
        ) : (
          hint && (
            <span className={TOOL_NOTE} title={hint} style={{ color: 'var(--ink-muted)' }}>
              {hint}
            </span>
          )
        ))
      }
      controls={controls}
    />
  )
}

/** + Stream: the instruments browser; the new stream is selected, ready for B or a drag. */
function AddStreamMenu({ doc }: { doc: StrataDocument }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  return (
    <StreamTermPicker
      kind="instrument"
      own={doc.vocabulary.streamTypes ?? []}
      onPick={(p) => {
        let made: string | null = null
        applyStreams((d) => {
          const r = addStream(p.own ? withOwnTerm(d, 'instrument', p.own) : d, { type: p.id, label: p.label })
          made = r.layerId
          return r.doc
        })
        if (made) useUIStore.getState().selectStream(made, null)
      }}
      trigger={
        <button type="button" className={TOOL}>
          <Plus size={11} /> Stream
        </button>
      }
    />
  )
}

/**
 * Prominence by name, as the Inspector names it; 1 2 3 are the keys. With
 * sections selected, a name sets them, and the one they share shows pressed.
 * With none, it is a brush: blank space it crosses starts sounding at its
 * level, and sections take it. `short`, or with more steps than can be read
 * side by side, it is a menu.
 */
function PaintControls({ doc, short }: { doc: StrataDocument; short: boolean }) {
  const paint = useUIStore((s) => s.streamPaint)
  const step = useUIStore((s) => s.streamPaintStep)
  const setPaint = useUIStore((s) => s.setStreamPaint)
  const ids = useUIStore((s) => s.streamSpanIds)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const steps = blockSteps(doc).prominence
  const levels = new Set(ids.flatMap((id) => findStreamSpan(doc, id)?.span ?? []).map((x) => toStep(sectionLevel(x), steps)))
  // With a brush in hand, another name changes the brush.
  const setsSelection = paint !== 'value' && levels.size > 0
  const name = (i: number) => stepName('prominence', i, steps)
  const isOn = (i: number) => (setsSelection ? levels.size === 1 && levels.has(i) : paint === 'value' && step === i)
  const press = (i: number) => (setsSelection ? applyStreams((d) => setLevels(d, ids, fromStep(i, steps))) : setPaint(isOn(i) ? null : 'value', i))
  const says = (i: number) => (setsSelection ? `Set the selected sections to ${name(i)}.` : `Paint ${name(i)} where you drag.`)
  const levelsShown = Array.from({ length: steps }, (_, i) => i)

  if (short || steps > 5) {
    const now = levelsShown.find(isOn)
    return (
      <NamedMenu
        rest={setsSelection ? 'Sets the selected sections.' : 'Paints where you drag, until you press Esc.'}
        trigger={
          <button type="button" className={TOOL}>
            {now === undefined ? 'Prominence' : `Prominence: ${name(now)}`} <ChevronDown size={11} />
          </button>
        }
        // Loudest at the top, as a fader reads.
        items={levelsShown.map((i) => ({ name: name(i), shortcut: i < 9 ? String(i + 1) : undefined, hint: says(i), onSelect: () => press(i) })).reverse()}
      />
    )
  }
  return (
    <span className="flex shrink-0 items-center rounded bg-(--guide-faint)" role="group" aria-label="Prominence tools">
      {levelsShown.map((i) => (
        <button key={i} type="button" aria-pressed={isOn(i)} onClick={() => press(i)} title={`${says(i)} (${i + 1} sets selected sections)`} className={toolCell(isOn(i))}>
          {steps <= 3 || stepsNamed('prominence', steps) ? name(i) : i + 1}
        </button>
      ))}
    </span>
  )
}

/** Split ▾: the selected section at the playhead (S), at a guide line you click, or at every guide line inside it. */
function SplitMenu({ doc, span, t }: { doc: StrataDocument; span: StreamSpan | null; t: number }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const paint = useUIStore((s) => s.streamPaint)
  const setPaint = useUIStore((s) => s.setStreamPaint)
  const showToast = useUIStore((s) => s.showToast)
  const all = guideLines(doc, guideIds)
  const lines = span ? all.filter((x) => x > span.startTime + 0.05 && x < span.endTime - 0.05) : []
  const inside = !!span && t > span.startTime + 0.05 && t < span.endTime - 0.05
  const split = (times: number[]) => {
    if (!span) return
    let pieces = 1
    applyStreams((d) => {
      const r = splitStreamSpan(d, span.id, times)
      pieces = r.pieces
      return r.pieces > 1 ? r.doc : null
    })
    showToast(pieces > 1 ? `Split into ${pieces} sections` : 'Nothing to split there', { undo: pieces > 1 })
  }
  return (
    <NamedMenu
      trigger={
        <button type="button" aria-pressed={paint === 'split'} className={toolCell(paint === 'split')}>
          Split <ChevronDown size={11} />
        </button>
      }
      items={[
        { name: 'At the playhead', shortcut: 'S', hint: 'Cut this section where the playhead is.', reason: !inside && (span ? 'Put the playhead inside the section first.' : 'Select a section first.'), onSelect: () => split([t]) },
        {
          name: paint === 'split' ? 'Stop splitting where I click' : 'At a guide line I click',
          hint: 'Click inside a section to cut it at the guide line nearest the click; Esc stops.',
          reason: !all.length && 'Turn on guides first.',
          onSelect: () => setPaint(paint === 'split' ? null : 'split'),
        },
        {
          name: `At every guide line (${lines.length})`,
          hint: 'Cut this section at each guide line inside it.',
          reason: !lines.length && (span ? 'No guide line falls inside this section.' : 'Select a section first.'),
          onSelect: () => split(lines),
        },
      ]}
    />
  )
}

/** Ramp ▾: where the selected sections start to ramp, into whatever follows each. */
function RampMenu({ doc }: { doc: StrataDocument }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const ids = useUIStore((s) => s.streamSpanIds)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  // Whether the playhead is inside a selected section, not the time: it changes at the ends, not on every frame.
  const playheadInside = useUIStore((s) => ids.some((id) => { const x = findStreamSpan(doc, id)?.span; return !!x && holds(x, s.currentTime) }))
  const spans = ids.flatMap((id) => findStreamSpan(doc, id)?.span ?? [])
  const lines = guideLines(doc, guideIds)
  const lastLine = (x: StreamSpan) => [...lines].reverse().find((t) => holds(x, t))
  const none = !spans.length && 'Select a section first.'
  const ramp = (at: (x: StreamSpan) => number | null | undefined) =>
    applyStreams((d) => updateSections(d, ids, (x) => {
      const t = at(x)
      return t === undefined ? x : withRamp(x, t)
    }))
  return (
    <NamedMenu
      rest="A ramp runs into the next section, or fades to silence."
      trigger={
        <button type="button" className={TOOL}>
          Ramp <ChevronDown size={11} />
        </button>
      }
      items={[
        {
          name: 'From the playhead',
          shortcut: 'R',
          hint: 'Start the ramp where the playhead is.',
          reason: none || (!playheadInside && 'Put the playhead inside the section first.'),
          onSelect: () => {
            const t = useUIStore.getState().currentTime
            ramp((x) => (holds(x, t) ? t : undefined))
          },
        },
        {
          name: 'From the last guide line',
          hint: 'Start at the last guide line inside the section.',
          reason: none || (!spans.some((x) => lastLine(x) !== undefined) && 'No guide line falls inside this section.'),
          onSelect: () => ramp(lastLine),
        },
        { name: 'Across the whole section', hint: 'Ramp from its start to its end.', reason: none, onSelect: () => ramp((x) => x.startTime) },
        { name: 'No ramp', hint: 'Hold one level to the end.', separator: true, reason: none || (!spans.some((x) => rampStart(x) !== null) && 'This section has no ramp.'), onSelect: () => ramp(() => null) },
      ]}
    />
  )
}

/**
 * Select ▾, with two or more streams picked by name: the sections to change
 * together. Once they are selected, the tool row, the keys and the Inspector
 * all act on every one.
 */
function SelectSectionsMenu({ doc }: { doc: StrataDocument }) {
  const layerIds = useUIStore((s) => s.streamLayerIds)
  const range = useUIStore((s) => s.streamRange)
  const sections = orderedStreams(doc).filter((l) => layerIds.includes(l.id)).flatMap((l) => l.data.spans)
  const select = (keep: (x: StreamSpan) => boolean) => {
    const ui = useUIStore.getState()
    const ids = sections.filter(keep).map((x) => x.id)
    if (!ids.length) return ui.showToast('None of these streams sound there', { undo: false })
    ui.setStreamPaint(null)
    ui.selectStreamSpans(ids)
  }
  const silent = !sections.length && 'Nothing sounds in these streams yet.'
  return (
    <NamedMenu
      rest="Then change them all at once: prominence, a ramp, or anything in the Inspector."
      trigger={
        <button type="button" className={TOOL}>
          Select sections <ChevronDown size={11} />
        </button>
      }
      items={[
        {
          name: 'At the playhead',
          hint: 'The section sounding at the playhead in each stream.',
          reason: silent,
          onSelect: () => {
            const t = useUIStore.getState().currentTime
            select((x) => x.startTime <= t + 1e-3 && x.endTime > t + 1e-3)
          },
        },
        {
          name: range ? `In ${range.label}` : 'In a stretch of the strip',
          hint: 'Every section that sounds in the stretch you picked.',
          reason: silent || (!range && 'Shift-click a section in the strip first.'),
          onSelect: () => range && select((x) => x.startTime < range.to - 0.05 && x.endTime > range.from + 0.05),
        },
        { name: `All of them (${sections.length})`, hint: 'Every section in these streams.', reason: silent, onSelect: () => select(() => true) },
      ]}
    />
  )
}

/** Whether a time falls inside a section, clear of its ends. */
const holds = (x: StreamSpan, t: number) => t > x.startTime + 0.05 && t < x.endTime - 0.05

/** Group: the selected streams into a new group (⌘G). */
function GroupButton() {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const layerIds = useUIStore((s) => s.streamLayerIds)
  return (
    <button
      type="button"
      className={TOOL}
      title={`Put the selected streams in a new group (${KEY}G)`}
      onClick={() => {
        applyStreams((d) => groupStreams(d, layerIds, (id) => {
          const l = orderedStreams(d).find((x) => x.id === id)
          return l ? streamColor(d, l) : '#475569'
        }).doc)
        useUIStore.getState().showToast(`Grouped ${layerIds.length} streams`)
      }}
    >
      Group {layerIds.length}
    </button>
  )
}

/**
 * The Guides chip: whether the guides show, and which Segments layers (or
 * the grid's bars or beats) they come from, or none. Snapping, painting and
 * the strip all run on them.
 */
function GuidesChip({ doc, short }: { doc: StrataDocument; short: boolean }) {
  const on = useUIStore((s) => s.streamGuides)
  const setOn = useUIStore((s) => s.setStreamGuides)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const setGuideIds = useUIStore((s) => s.setStreamGuideLayerIds)
  const formLayers = doc.layers.filter((l) => l.type === 'segmentation' && segmentSpans(l).length > 0).sort((a, b) => b.displayOrder - a.displayOrder)
  const grid = hasGrid(doc)
  if (!formLayers.length && !grid) return null
  const chosen = guideLayers(doc, guideIds)
  const gridOn = chosenGrid(doc, guideIds)
  // The chosen ids as the chip shows them: layers, then the grid's choice.
  const ids = [...chosen.map((c) => c.id), ...(gridOn === 'beats' ? [GRID_BEATS] : gridOn === 'bars' ? [GRID_BARS] : [])]
  const toggle = (id: string, picked: boolean) => {
    // Bars and beats are one choice: picking one drops the other.
    const rest = ids.filter((x) => x !== id && !((id === GRID_BARS || id === GRID_BEATS) && (x === GRID_BARS || x === GRID_BEATS)))
    // An empty list is a choice too: no guides, not the default layer.
    setGuideIds(picked ? rest : [...rest, id])
    if (!on) setOn(true)
  }
  const names = [...chosen.map((l) => l.label || 'Untitled'), ...(gridOn ? [gridOn === 'beats' ? 'grid beats' : 'grid bars'] : [])]
  const label = on ? `Guides: ${names.join(', ') || 'none'}` : 'Guides off'
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`${TOOL} max-w-56 ${on ? '' : 'text-muted-foreground!'}`}
          title="Where the guides come from: stream ends snap to them, painting fills between them, and the strip names them"
          aria-label={label}
        >
          <span className="truncate">{short ? 'Guides' : label}</span> <ChevronDown size={11} className="shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-56 flex-col gap-1 p-2 text-xs">
        <label className="flex items-center gap-1.5 font-medium">
          <input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} />
          Show guides
        </label>
        <div className="my-1 border-t border-border" />
        <span className="text-muted-foreground">From</span>
        {formLayers.map((l) => {
          const picked = chosen.some((c) => c.id === l.id)
          return (
            <label key={l.id} className="flex items-center gap-1.5">
              <input type="checkbox" checked={picked} onChange={() => toggle(l.id, picked)} />
              {l.label || 'Untitled'}
            </label>
          )
        })}
        {grid && (
          <>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={gridOn === 'bars'} onChange={() => toggle(GRID_BARS, gridOn === 'bars')} />
              Beat grid: bars
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={gridOn === 'beats'} onChange={() => toggle(GRID_BEATS, gridOn === 'beats')} />
              Beat grid: beats
            </label>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

/**
 * Streams' settings, in its block ⋯: how finely prominence is marked, and
 * Group by family. Set once per analysis, so not in the tool row.
 */
export function StreamsSettings() {
  const doc = useDocumentStore((s) => s.document)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  if (!doc) return null
  const steps = blockSteps(doc).prominence
  const preset = steps === 3 || steps === 5
  const setSteps = (n: number) => applyStreams((d) => setStreamsBlock(d, { steps: { prominence: n, depth: n } }))
  return (
    <>
      <label className="flex flex-col gap-0.5" htmlFor="stream-steps">
        <span className="text-muted-foreground">{DEPTH_SHOWN ? 'Mark prominence and depth in' : 'Mark prominence in'}</span>
        <span className="flex items-center gap-1">
          <select
            id="stream-steps"
            className={inputClass}
            value={preset ? String(steps) : 'custom'}
            onChange={(e) => {
              // Other takes effect at once, at 7: left unsaved until a number
              // was typed, it went back to 3 or 5 as the menu closed.
              if (e.target.value !== 'custom') setSteps(Number(e.target.value))
              else if (preset) setSteps(7)
            }}
          >
            <option value="3">3 steps</option>
            <option value="5">5 steps</option>
            <option value="custom">Other</option>
          </select>
          {!preset && (
            <StepsInput key={steps} steps={steps} onChange={setSteps} />
          )}
        </span>
      </label>
      <button
        type="button"
        className="self-start rounded border border-border px-2 py-0.5 hover:bg-accent"
        title="Put each stream in a group named after its family (all the synths together); streams already in a group stay"
        onClick={() => {
          let moved = 0
          applyStreams((d) => {
            const r = groupByFamily(d)
            moved = r.moved
            return r.moved ? r.doc : null
          })
          useUIStore.getState().showToast(moved ? `Grouped ${moved} streams by family` : 'Every stream with a family is already in a group', { undo: moved > 0 })
        }}
      >
        Group by family
      </button>
    </>
  )
}

/**
 * How many steps, typed. It saves when you press Enter or leave the field, so
 * the 1 of "10" isn't corrected to 2 while you are still typing.
 */
function StepsInput({ steps, onChange }: { steps: number; onChange: (n: number) => void }) {
  const commit = (input: HTMLInputElement) => {
    const n = clampSteps(Number(input.value) || steps)
    input.value = String(n)
    if (n !== steps) onChange(n)
  }
  return (
    <span className="w-14 shrink-0">
      <input
        aria-label="How many steps"
        type="number"
        min={2}
        max={11}
        className={inputClass}
        defaultValue={steps}
        onBlur={(e) => commit(e.currentTarget)}
        onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget)}
      />
    </span>
  )
}

// ── The header column ──

const STREAM_MIME = 'application/x-strata-stream'
const GROUP_MIME = 'application/x-strata-group'

function RowHeaders({ doc, rows, height, width, reading, onFold }: { doc: StrataDocument; rows: StreamsRow[]; height: number; width: number; reading: boolean; onFold: (id: string) => void }) {
  const selectedLayers = useUIStore((s) => s.streamLayerIds)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  // Where a drop would land: on which row, and above or below it (a stream's row only).
  const [over, setOver] = useState<{ id: string; side: 'before' | 'after' } | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const narrow = width <= 60
  // A stream's grip drags it: dropped on the top half of another stream it
  // goes just above it, on the bottom half just below, in that stream's
  // group; onto a group's heading or an empty group's drop zone, it joins the
  // group. A group's heading drags onto another to reorder groups.
  const sideOf = (e: React.DragEvent): 'before' | 'after' => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return e.clientY > r.top + r.height / 2 ? 'after' : 'before'
  }
  const dropProps = (kind: 'stream' | 'group' | 'empty', id: string) =>
    reading
      ? {}
      : {
          onDragOver: (e: React.DragEvent) => {
            const types = e.dataTransfer.types
            if (types.includes(STREAM_MIME) || (kind === 'group' && types.includes(GROUP_MIME))) {
              e.preventDefault()
              const side = kind === 'stream' && types.includes(STREAM_MIME) ? sideOf(e) : 'before'
              setOver((o) => (o?.id === id && o.side === side ? o : { id, side }))
            }
          },
          onDragLeave: () => setOver((o) => (o?.id === id ? null : o)),
          onDrop: (e: React.DragEvent) => {
            e.preventDefault()
            setOver(null)
            const stream = e.dataTransfer.getData(STREAM_MIME)
            const group = e.dataTransfer.getData(GROUP_MIME)
            if (stream && kind === 'stream') {
              const side = sideOf(e)
              applyStreams((d) => moveStreamBeside(d, stream, id, side))
            } else if (stream && (kind === 'group' || kind === 'empty')) applyStreams((d) => moveStreamToGroup(d, stream, id))
            else if (group && kind === 'group') applyStreams((d) => moveGroupBefore(d, group, id))
          },
        }
  const dragFrom = (mime: string, id: string) =>
    reading
      ? {}
      : {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            e.dataTransfer.setData(mime, id)
            e.dataTransfer.effectAllowed = 'move'
            // The whole row moves under the pointer, not just the grip.
            const row = (e.currentTarget as HTMLElement).closest('[data-stream-row], [data-group-row]') as HTMLElement | null
            if (row) e.dataTransfer.setDragImage(row, 8, row.offsetHeight / 2)
          },
          onDragEnd: () => setOver(null),
        }
  // A line where the drop lands; onto a heading or a drop zone, a frame, since the stream joins the group.
  const dropMark = (id: string, kind: 'stream' | 'group' | 'empty') =>
    over?.id !== id
      ? {}
      : kind === 'stream'
        ? { boxShadow: over.side === 'after' ? 'inset 0 -2px 0 var(--ink-primary)' : 'inset 0 2px 0 var(--ink-primary)' }
        : { boxShadow: 'inset 0 0 0 2px var(--ink-primary)', borderRadius: 3 }
  const grip = (label: string) => (
    <span className="shrink-0 cursor-grab active:cursor-grabbing" style={{ color: 'var(--ink-muted)' }} title={`Drag ${label} to reorder`} aria-label={`Drag ${label} to reorder`}>
      <GripVertical size={13} />
    </span>
  )
  return (
    <div className="relative shrink-0 border-r" style={{ width, height, borderColor: 'var(--hairline)' }}>
      {rows.map((row) => {
        if (row.kind === 'empty')
          return (
            <div
              key={`empty-${row.groupId}`}
              {...dropProps('empty', row.groupId)}
              className="absolute left-0 right-0 flex items-center pl-4 text-[11px] italic"
              style={{ top: row.y, height: STREAM_ROW_H, color: 'var(--ink-faint)', ...dropMark(row.groupId, 'empty') }}
            >
              {!narrow && 'Drop a stream here'}
            </div>
          )
        if (row.kind === 'group')
          return (
            <div key={row.group.id} data-group-row {...dropProps('group', row.group.id)} className="absolute left-0 right-0 flex items-center gap-1 pl-1 pr-1" style={{ top: row.y, height: STREAM_GROUP_H, ...dropMark(row.group.id, 'group') }}>
              <span aria-hidden className="absolute left-0 rounded-sm" style={{ top: 4, width: 3, height: (row.folded ? STREAM_GROUP_H : groupHeight(rows, row.group.id)) - 4, background: row.group.color }} />
              {!reading && !narrow && <span {...dragFrom(GROUP_MIME, row.group.id)}>{grip(row.group.label)}</span>}
              <button type="button" className="shrink-0" style={{ color: 'var(--ink-muted)' }} onClick={() => onFold(row.group.id)} aria-expanded={!row.folded} aria-label={row.folded ? `Show ${row.group.label}` : `Fold ${row.group.label}`}>
                {row.folded ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
              </button>
              {!narrow &&
                (renaming === row.group.id ? (
                  <RenameField value={row.group.label} onDone={(v) => { setRenaming(null); if (v && v !== row.group.label) applyStreams((d) => updateGroup(d, row.group.id, { label: v })) }} />
                ) : (
                  <span className="min-w-0 truncate text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--ink-muted)' }} title="Double-click to rename" onDoubleClick={() => !reading && setRenaming(row.group.id)}>
                    {row.group.label}
                  </span>
                ))}
              {!reading && !narrow && <GroupMenu doc={doc} groupId={row.group.id} />}
            </div>
          )
        const isSelected = !reading && selectedLayers.includes(row.layer.id)
        return (
          <div
            key={row.layer.id}
            data-stream-row={row.layer.id}
            {...dropProps('stream', row.layer.id)}
            className="absolute left-0 right-0 flex items-center gap-1 pr-1"
            style={{ top: row.y, height: row.h, paddingLeft: row.indent ? 10 : 4, background: isSelected ? 'var(--guide-faint)' : undefined, ...dropMark(row.layer.id, 'stream') }}
          >
            {!reading && !narrow && <span {...dragFrom(STREAM_MIME, row.layer.id)}>{grip(row.layer.label)}</span>}
            {renaming === row.layer.id ? (
              <RenameField value={row.layer.label} onDone={(v) => { setRenaming(null); if (v && v !== row.layer.label) applyStreams((d) => updateStream(d, row.layer.id, { label: v })) }} />
            ) : (
              <button
                type="button"
                className="min-w-0 flex-1 truncate text-left text-[12px]"
                style={{ color: 'var(--ink-primary)', fontWeight: isSelected ? 600 : 400 }}
                title={reading ? row.layer.label : `${row.layer.label}. Click to select; Shift-click to select more; double-click to rename.`}
                onClick={(e) => {
                  if (reading) return
                  const ui = useUIStore.getState()
                  if (e.shiftKey || e.metaKey || e.ctrlKey) ui.toggleStreamLayer(row.layer.id)
                  else {
                    // The stream, and its section under the playhead, so the Inspector shows it.
                    const s = sectionAt(row.layer, ui.currentTime)
                    ui.selectStream(row.layer.id, s?.id ?? null)
                  }
                }}
                onDoubleClick={() => !reading && setRenaming(row.layer.id)}
              >
                {narrow ? '' : row.layer.label}
              </button>
            )}
            {!reading && !narrow && <StreamMenu doc={doc} layer={row.layer} />}
          </div>
        )
      })}
    </div>
  )
}

/** A name typed in place, as a Segments layer's is: Enter or leaving keeps it, Esc puts it back. */
function RenameField({ value, onDone }: { value: string; onDone: (v: string | null) => void }) {
  const [draft, setDraft] = useState(value)
  return (
    <input
      autoFocus
      aria-label="Name"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => onDone(draft.trim() || null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          onDone(draft.trim() || null)
        } else if (e.key === 'Escape') {
          e.preventDefault()
          onDone(null)
        }
      }}
      onClick={(e) => e.stopPropagation()}
      className="min-w-0 flex-1 rounded border bg-white px-1 text-xs outline-hidden"
      style={{ borderColor: 'hsl(var(--primary))', color: 'var(--ink-primary)' }}
    />
  )
}

/** A stream's ⋯: what it is (the instruments browser), its group, the file's own term, and removing it. Renaming is a double-click on its name. */
function StreamMenu({ doc, layer }: { doc: StrataDocument; layer: StreamsLayer }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const [newGroup, setNewGroup] = useState('')
  const [naming, setNaming] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const groups = streamGroups(doc)
  const own = doc.vocabulary.streamTypes ?? []
  const term = streamTerm(layer.data.type, own)
  const ownTerm = own.find((t) => t.id === layer.data.type)
  const cost = removalCost(doc, [layer.id])
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="rounded p-0.5 hover:bg-accent" style={{ color: 'var(--ink-muted)' }} aria-label={`${layer.label} settings`} title="Settings">
          <MoreHorizontal size={13} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-64 flex-col gap-2 p-2 text-xs">
        <div className="flex flex-col gap-0.5">
          <span className="text-muted-foreground">What plays</span>
          <StreamTermPicker
            kind="instrument"
            own={own}
            current={layer.data.type}
            allowNone
            onPick={(p) => applyStreams((d) => setStreamType(p.own ? withOwnTerm(d, 'instrument', p.own) : d, layer.id, p.id))}
            trigger={
              <button type="button" className={`${inputClass} flex items-center justify-between text-left`} aria-label="What plays">
                <span className={term ? '' : 'text-muted-foreground'}>{term?.label ?? 'Not named'}</span>
                <ChevronDown size={12} className="shrink-0 text-muted-foreground" />
              </button>
            }
          />
          {term?.definition && <span className="text-muted-foreground">{term.definition}</span>}
        </div>
        {ownTerm && (
          // The file's own term can be renamed; its id stays, and streams still named after it follow.
          <label className="flex flex-col gap-0.5" htmlFor={`stream-term-${layer.id}`}>
            <span className="text-muted-foreground">This file’s term, renamed everywhere</span>
            <input key={ownTerm.label} id={`stream-term-${layer.id}`} className={inputClass} defaultValue={ownTerm.label} onBlur={(e) => applyStreams((d) => renameStreamTerm(d, ownTerm.id, e.target.value))} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
          </label>
        )}
        <label className="flex flex-col gap-0.5" htmlFor={`stream-group-${layer.id}`}>
          <span className="text-muted-foreground">Group</span>
          <select
            id={`stream-group-${layer.id}`}
            className={inputClass}
            value={naming ? NEW_GROUP : (layer.data.group ?? '')}
            onChange={(e) => {
              if (e.target.value === NEW_GROUP) return setNaming(true)
              setNaming(false)
              applyStreams((d) => updateStream(d, layer.id, { group: e.target.value || null }))
            }}
          >
            <option value="">None</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
            <option value={NEW_GROUP}>New group…</option>
          </select>
        </label>
        {naming && (
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              const label = newGroup.trim()
              if (!label) return
              applyStreams((d) => {
                const r = addGroup(d, label, term?.color ?? streamColor(d, layer))
                return updateStream(r.doc, layer.id, { group: r.groupId })
              })
              setNewGroup('')
              setNaming(false)
            }}
          >
            <input aria-label="New group's name" autoFocus className={inputClass} placeholder="Name the group" value={newGroup} onChange={(e) => setNewGroup(e.target.value)} />
            <button type="submit" className="rounded border border-border px-2 hover:bg-accent">
              Add
            </button>
          </form>
        )}
        <button
          type="button"
          className="self-start rounded px-1 hover:bg-accent"
          style={{ color: 'hsl(var(--destructive))' }}
          onClick={() => {
            // An empty stream goes at once; one with sections gets the warning.
            if (losesData(cost)) setConfirming(true)
            else applyStreams((d) => removeStream(d, layer.id))
          }}
        >
          Remove stream
        </button>
      </PopoverContent>
      <RemoveWarning open={confirming} onOpenChange={setConfirming} what={layer.label} layerWord="stream" cost={cost} onRemove={() => applyStreams((d) => removeStream(d, layer.id))} />
    </Popover>
  )
}

/** A group's ⋯: its colour, and removing it (its streams stay). Renaming is a double-click on its name. */
function GroupMenu({ doc, groupId }: { doc: StrataDocument; groupId: string }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const g = streamGroups(doc).find((x) => x.id === groupId)
  if (!g) return null
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="ml-auto rounded p-0.5 hover:bg-accent" style={{ color: 'var(--ink-muted)' }} aria-label={`${g.label} settings`} title="Group settings">
          <MoreHorizontal size={13} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-60 flex-col gap-2 p-2 text-xs">
        <label className="flex flex-col gap-0.5" htmlFor={`group-name-${g.id}`}>
          <span className="text-muted-foreground">Name</span>
          <input id={`group-name-${g.id}`} className={inputClass} defaultValue={g.label} onBlur={(e) => e.target.value.trim() && applyStreams((d) => updateGroup(d, g.id, { label: e.target.value.trim() }))} />
        </label>
        <label className="flex items-center gap-2" htmlFor={`group-color-${g.id}`}>
          <span className="text-muted-foreground">Colour family</span>
          <input id={`group-color-${g.id}`} type="color" value={g.color} onChange={(e) => applyStreams((d) => updateGroup(d, g.id, { color: e.target.value }))} />
        </label>
        <button type="button" className="self-start rounded px-1 hover:bg-accent" style={{ color: 'hsl(var(--destructive))' }} onClick={() => applyStreams((d) => removeGroup(d, g.id))}>
          Remove group (its streams stay)
        </button>
      </PopoverContent>
    </Popover>
  )
}
