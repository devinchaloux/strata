/**
 * StreamsBlock — the Streams widget's block (widgets/streams.md): a framed
 * card on the shared timeline, one row per stream, grouped when the analyst
 * groups them. Each span is drawn by the shared figure (./figure.tsx):
 * thickness is prominence, colour strength is depth.
 *
 * A click anywhere in the block makes Streams the widget being edited: its
 * frame takes a strong outline and an Editing tag, and its keys work
 * (./keys.ts). While editing, a tool row holds Add stream, the prominence and
 * depth steps for the selected span, Ramp, the step count and the guides; a
 * drag in an empty stretch of a row draws a span, a drag on a span's end
 * moves it (onto a moment, when near one; Alt keeps it free), and an amber
 * mark on an end near a moment offers to move it there or leave it short.
 */
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, MoreHorizontal, Plus } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { computePps, scrollableWidth } from '@/lib/timeline'
import { segmentSpans } from '@/lib/layers'
import { slugify } from '@/lib/slug'
import { formatClock } from '@/lib/youtube'
import { Playhead } from '@/components/Playhead'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { inputClass } from '@/components/Field'
import { EditingTag } from '@/components/EditingTag'
import { RemoveWarning } from '@/components/RemoveWarning'
import { NamedMenu } from '@/components/NamedMenu'
import { GRID_BARS, GRID_BEATS, cellAt, cellsBetween, chosenGrid, clearStream, fillStream, guideInside, guideLayers, guideLines, hasGrid, isCovered, setValueBetween, splitStreamSpan, streamEnds, stripLayers } from '@/lib/streamPaint'
import {
  STREAM_LIBRARY,
  addGroup,
  addStream,
  addStreamSpan,
  renameStreamTerm,
  blockSteps,
  clampSteps,
  DEPTH_SHOWN,
  findStreamSpan,
  fromStep,
  isAttached,
  moments,
  moveStreamEnd,
  moveSharedEdge,
  touchingSpan,
  nearMoment,
  removeGroup,
  removeStream,
  removalCost,
  losesData,
  setStreamType,
  moveStreamSpan,
  moveStreamBeside,
  moveStreamToGroup,
  moveGroupBefore,
  searchStreamTerms,
  setStreamsBlock,
  snapToMoment,
  stepName,
  streamGroups,
  streamTerm,
  updateGroup,
  updateStream,
  updateStreamSpan,
} from '@/lib/streams'
import { StreamsFigure, type SpanMark } from './figure'
import { STREAM_GROUP_H, STREAM_ROW_GAP, STREAM_ROW_H, streamsLayout, type StreamsRow } from './theme'
import type { StrataDocument, StreamSpan, StreamsLayer, VocabTerm } from '@/types/strata'

const TOP_BAR_HEIGHT = 24
/** The Group list's last row, which asks for a new group's name. */
const NEW_GROUP = '__new-group__'
const SNAP_PX = 6
/** With Guides on there are far fewer lines to land on, so they reach further. */
const GUIDE_SNAP_PX = 12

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
      className="relative shrink-0 overflow-hidden rounded-md bg-(--canvas)"
      style={{ marginBottom: 4 }}
      onPointerDownCapture={() => !reading && setActiveWidget('streams')}
    >
      <div className="flex items-center gap-1.5 border-b pl-2 pr-2" style={{ height: TOP_BAR_HEIGHT, borderColor: 'var(--hairline)' }}>
        <span className="text-[12px] font-medium" style={{ color: 'var(--ink-primary)' }}>
          Streams
        </span>
        {active && <EditingTag />}
        <div className="ml-auto flex items-center gap-0.5">{controls}</div>
      </div>
      {!reading && active && <ToolRow doc={doc} />}
      {rows.length === 0 ? (
        <p className="px-2 py-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          {reading ? 'No streams yet.' : active ? 'Add a stream with + Stream: an instrument, an effect or a melody.' : 'Click here to edit Streams, then add a stream.'}
        </p>
      ) : (
        <>
          {active && <SectionStrip doc={doc} headerWidth={headerWidth} />}
          <div className="flex w-full">
            <RowHeaders doc={doc} rows={rows} height={height} width={headerWidth} reading={reading} onFold={toggleFold} />
            <StreamsCanvas doc={doc} rows={rows} height={height} reading={reading} />
          </div>
        </>
      )}
      {/* The frame: strong while this is the widget being edited. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-md"
        style={{ border: active ? '2px solid var(--ink-primary)' : '1px solid var(--ruler)' }}
      />
    </div>
  )
}

// ── The section strip ──

/**
 * The names of the sections the streams are painted from, over the first
 * stream, on the guides' lines ("Streams UI Pass"): one thin row per guide
 * layer with names, or, when none has any, the coarsest named Segments layer
 * that isn't the bar layer (stripLayers). While editing with Guides on only;
 * the reading view and exports leave it out.
 */
const STRIP_H = 16

function SectionStrip({ doc, headerWidth }: { doc: StrataDocument; headerWidth: number }) {
  const on = useUIStore((s) => s.streamGuides)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const layers = on ? stripLayers(doc, guideIds) : []
  if (!layers.length) return null
  const pps = computePps(zoom)
  return (
    <div className="flex w-full flex-col border-b" style={{ borderColor: 'var(--hairline)' }}>
      {layers.map((layer) => (
        <div key={layer.id} className="flex w-full" style={{ height: STRIP_H }} aria-label={`Sections from ${layer.label}`}>
          {/* The layer's name, drawn by CSS from data-name, so it isn't a second copy of the name in the page's text. */}
          <div
            className="shrink-0 truncate pl-2 text-[10px] leading-4 before:content-[attr(data-name)]"
            style={{ width: headerWidth, color: 'var(--ink-faint)' }}
            data-name={layer.label}
            title={layer.label}
          />
          <div className="relative min-w-0 flex-1 overflow-hidden">
            {segmentSpans(layer).map((sp) => {
              const left = sp.startTime * pps - scrollOffset
              const width = (sp.endTime - sp.startTime) * pps
              const text = (sp.label ?? '').trim()
              return (
                // A click goes to the section's start; a double-click plays from there, as on Segments.
                <button
                  key={sp.id}
                  type="button"
                  className="absolute top-0 truncate border-l px-1 text-left text-[10px] leading-4 hover:bg-accent"
                  style={{ left, width, borderColor: 'var(--ink-faint)', color: 'var(--ink-muted)' }}
                  title={`Go to ${text || 'this section'} (${formatClock(sp.startTime)}); double-click to play from there`}
                  onClick={() => useUIStore.getState().requestSeek(sp.startTime)}
                  onDoubleClick={() => useUIStore.getState().requestSeek(sp.startTime, true)}
                >
                  {text}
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

/**
 * Streams' tool row while it is being edited (docs/decisions.md, "Streams UI
 * Pass"): + Stream, Fill sections (P), the prominence steps as a brush,
 * Split ▾ with a span selected, a short hint, and the Guides chip. Ramp is
 * on R and in the span's panel; ↑ / ↓ set prominence at the playhead.
 */
function ToolRow({ doc }: { doc: StrataDocument }) {
  const spanId = useUIStore((s) => s.streamSpanId)
  const pending = useUIStore((s) => s.streamPendingStart)
  const currentTime = useUIStore((s) => s.currentTime)
  const paint = useUIStore((s) => s.streamPaint)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const hit = spanId ? findStreamSpan(doc, spanId) : null
  const t = hit ? Math.max(hit.span.startTime, Math.min(hit.span.endTime, currentTime)) : currentTime
  const hasGuides = guideLines(doc, guideIds).length > 0

  // One line of help, following what you're doing.
  const hint =
    pending !== null
      ? `● From ${formatClock(pending)}: press B where it stops`
      : paint === 'spans'
        ? 'Click or drag along a stream to fill sections; start on a filled one to clear it'
        : paint === 'value'
          ? 'Click or drag inside a span to paint its prominence'
          : paint === 'split'
            ? 'Click inside a span to split it at the nearest guide line; Esc stops'
            : hit
            ? null
            : hasGuides
              ? 'Fill sections, drag in a row, or press B to start and stop'
              : 'Drag in a row, or press B to start and stop'

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-2 py-1" style={{ borderColor: 'var(--hairline)', background: 'var(--guide-faint)' }}>
      <AddStreamMenu doc={doc} />
      {hasGuides && <PaintControls doc={doc} />}
      {((hit && !paint) || paint === 'split') && pending === null && <SplitMenu doc={doc} span={hit?.span ?? null} t={t} />}
      {hint && (
        <span className="text-[11px]" style={{ color: pending !== null || paint ? 'var(--ink-primary)' : 'var(--ink-muted)' }}>
          {hint}
        </span>
      )}
      <GuidesChip doc={doc} />
    </div>
  )
}

const toolBox = (on: boolean) => ({
  borderColor: on ? 'var(--ink-primary)' : 'var(--hairline)',
  background: on ? 'var(--ink-primary)' : 'transparent',
  color: on ? 'var(--canvas)' : 'var(--ink-primary)',
})

/**
 * Painting from the sections (docs/decisions.md, "Streams From the
 * Sections" and "Streams UI Pass"): **Fill sections** fills or clears the
 * stretch between two guide lines; a **Prominence** step is a brush that
 * sets that value for the sections painted inside a span. Pressing the lit
 * one again stops. Painting needs guides, so it shows only when there are some.
 */
function PaintControls({ doc }: { doc: StrataDocument }) {
  const paint = useUIStore((s) => s.streamPaint)
  const step = useUIStore((s) => s.streamPaintStep)
  const setPaint = useUIStore((s) => s.setStreamPaint)
  const steps = blockSteps(doc).prominence
  return (
    <>
      <button
        type="button"
        aria-pressed={paint === 'spans'}
        onClick={() => setPaint(paint === 'spans' ? null : 'spans')}
        title="Fill a stream section by section from your Segments, or clear a filled section (P)"
        className="h-5 rounded border px-1.5 text-[11px]"
        style={toolBox(paint === 'spans')}
      >
        Fill sections
      </button>
      <span className="flex items-center gap-0.5" role="group" aria-label="Prominence">
        <span className="mr-0.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          Prominence
        </span>
        {Array.from({ length: steps }, (_, i) => {
          const on = paint === 'value' && step === i
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              onClick={() => setPaint(on ? null : 'value', i)}
              title={`Paint ${stepName('prominence', i, steps)} section by section inside a span. ↑ / ↓ set it at the playhead.`}
              className="h-5 min-w-5 rounded border text-[10px]"
              style={toolBox(on)}
            >
              {i + 1}
            </button>
          )
        })}
      </span>
    </>
  )
}

/** Split ▾: the selected span at the playhead (S), or at every guide line inside it. */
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
    showToast(pieces > 1 ? `Split into ${pieces} spans` : 'Nothing to split there', { undo: pieces > 1 })
  }
  return (
    <NamedMenu
      trigger={
        <button type="button" aria-pressed={paint === 'split'} className="flex items-center gap-0.5 rounded border px-1.5 text-[11px]" style={{ ...toolBox(paint === 'split'), lineHeight: '18px' }}>
          Split <ChevronDown size={11} />
        </button>
      }
      items={[
        { name: 'At the playhead', shortcut: 'S', hint: 'Cut this span where the playhead is.', reason: !inside && (span ? 'Put the playhead inside the span first.' : 'Select a span first.'), onSelect: () => split([t]) },
        {
          name: paint === 'split' ? 'Stop splitting where I click' : 'At a guide line I click',
          hint: 'Click inside a span to cut it at the guide line nearest the click; Esc stops.',
          reason: !all.length && 'Turn on guides first.',
          onSelect: () => setPaint(paint === 'split' ? null : 'split'),
        },
        {
          name: `At every guide line (${lines.length})`,
          hint: 'Cut this span at each guide line inside it.',
          reason: !lines.length && (span ? 'No guide line falls inside this span.' : 'Select a span first.'),
          onSelect: () => split(lines),
        },
      ]}
    />
  )
}

/**
 * The Guides chip: whether the guides show, and which Segments layers they
 * come from, in one place ("Streams UI Pass"). Snapping and painting both run
 * on them.
 */
function GuidesChip({ doc }: { doc: StrataDocument }) {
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
    const next = picked ? rest : [...rest, id]
    // An empty list is a choice too: no guides, not the default layer.
    setGuideIds(next)
    if (!on) setOn(true)
  }
  const names = [...chosen.map((l) => l.label || 'Untitled'), ...(gridOn ? [gridOn === 'beats' ? 'grid beats' : 'grid bars'] : [])]
  const label = on ? `Guides: ${names.join(', ') || 'none'}` : 'Guides off'
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="ml-auto flex max-w-[40%] items-center gap-0.5 truncate rounded border px-1.5 text-[11px]"
          style={{ borderColor: 'var(--hairline)', lineHeight: '18px', color: on ? 'var(--ink-primary)' : 'var(--ink-muted)' }}
          title="Where the guides come from: stream ends snap to them, and painting fills between them"
        >
          <span className="truncate">{label}</span> <ChevronDown size={11} className="shrink-0" />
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
 * Streams' settings, in its block ⋯ (docs/decisions.md, "UI Pass After
 * Streams"): how finely prominence is marked. Set once per analysis, so not
 * in the tool row. The guides' layers moved to the Guides chip ("Streams UI
 * Pass").
 */
export function StreamsSettings() {
  const doc = useDocumentStore((s) => s.document)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const [custom, setCustom] = useState<number | null>(null)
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
            value={custom !== null || !preset ? 'custom' : String(steps)}
            onChange={(e) => {
              if (e.target.value === 'custom') setCustom(preset ? 7 : steps)
              else {
                setCustom(null)
                setSteps(Number(e.target.value))
              }
            }}
          >
            <option value="3">3 steps</option>
            <option value="5">5 steps</option>
            <option value="custom">Other</option>
          </select>
          {(custom !== null || !preset) && (
            <input
              aria-label="How many steps"
              type="number"
              min={2}
              max={11}
              className={`${inputClass} w-14`}
              value={custom ?? steps}
              onChange={(e) => {
                const n = clampSteps(Number(e.target.value) || 2)
                setCustom(n)
                setSteps(n)
              }}
            />
          )}
        </span>
      </label>
    </>
  )
}

/**
 * Add stream, laid out like a DAW's browser: the families down the left, the
 * names in the family you point at as a plain list on the right; typing
 * searches every name, each shown with its family. A name of your own gets a
 * one-line definition. Enter adds the first match.
 */
function AddStreamMenu({ doc }: { doc: StrataDocument }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const selectStream = useUIStore((s) => s.selectStream)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [definition, setDefinition] = useState('')
  const [family, setFamily] = useState<string>(STREAM_LIBRARY[0].group)
  const own = doc.vocabulary.streamTypes ?? []
  const hits = searchStreamTerms(query, own)
  const newId = slugify(query)
  const isNew = !!newId && !streamTerm(newId, own)
  const families = [
    ...STREAM_LIBRARY.map((g) => ({ group: g.group, color: g.color as string | undefined, terms: g.terms })),
    ...(own.length ? [{ group: 'This file', color: undefined, terms: own.map((o) => ({ id: o.id, label: o.label })) }] : []),
  ]
  const shown = families.find((f) => f.group === family) ?? families[0]

  const add = (type: string | null, label: string, ownTerm?: VocabTerm) => {
    let made: string | null = null
    applyStreams((d) => {
      const withTerm = ownTerm ? { ...d, vocabulary: { ...d.vocabulary, streamTypes: [...(d.vocabulary.streamTypes ?? []), ownTerm] } } : d
      const r = addStream(withTerm, { type, label })
      made = r.layerId
      return r.doc
    })
    if (made) selectStream(made, null)
    setOpen(false)
    setQuery('')
    setDefinition('')
  }
  const row = 'flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[12px] hover:bg-accent focus:bg-accent focus:outline-none'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className="flex items-center gap-0.5 rounded border px-1.5 text-[11px]" style={{ borderColor: 'var(--hairline)', lineHeight: '18px', color: 'var(--ink-primary)' }}>
          <Plus size={11} /> Stream
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-[min(30rem,calc(100vw-2rem))] flex-col gap-1.5 p-2 text-xs">
        <input
          autoFocus
          aria-label="Search stream names"
          className={inputClass}
          placeholder="Search, or type a name of your own"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !query.trim()) return
            e.preventDefault()
            const first = hits[0]
            if (first) add(first.id, first.label)
          }}
        />
        {query.trim() ? (
          <div className="max-h-72 overflow-y-auto" role="listbox" aria-label="Matching stream names">
            {hits.map((term) => (
              <button key={term.id} type="button" role="option" aria-selected={false} className={row} onClick={() => add(term.id, term.label)}>
                <span className="truncate">{term.label}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">{term.family ?? 'This file'}</span>
              </button>
            ))}
            {!hits.length && !isNew && <p className="px-2 py-1 text-muted-foreground">No match</p>}
          </div>
        ) : (
          <div className="flex h-72 min-h-0 gap-1">
            <div className="flex w-52 shrink-0 flex-col overflow-y-auto border-r border-border pr-1" role="tablist" aria-label="Families" aria-orientation="vertical">
              {families.map((f) => (
                <button
                  key={f.group}
                  type="button"
                  role="tab"
                  aria-selected={f.group === shown.group}
                  className={`${row} ${f.group === shown.group ? 'bg-accent font-medium' : ''}`}
                  onMouseEnter={() => setFamily(f.group)}
                  onFocus={() => setFamily(f.group)}
                  onClick={() => setFamily(f.group)}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: f.color ?? 'var(--ink-faint)' }} />
                    <span className="truncate">{f.group}</span>
                  </span>
                  <ChevronRight size={11} className="shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
            <div className="min-w-0 flex-1 overflow-y-auto" role="listbox" aria-label={`${shown.group} names`}>
              {shown.terms.map((term) => (
                <button key={term.id} type="button" role="option" aria-selected={false} className={row} onClick={() => add(term.id, term.label)}>
                  <span className="truncate">{term.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {isNew && (
          <form
            className="flex flex-col gap-1 border-t border-border pt-1.5"
            onSubmit={(e) => {
              e.preventDefault()
              const text = definition.trim()
              add(newId, query.trim(), { id: newId, label: query.trim(), kind: 'span', ...(text ? { description: text } : {}) })
            }}
          >
            <label htmlFor="new-stream-definition" className="font-medium text-foreground">
              Add “{query.trim()}”. What is it?
            </label>
            <input id="new-stream-definition" className={inputClass} placeholder="One line, optional" value={definition} onChange={(e) => setDefinition(e.target.value)} />
            <button type="submit" className="self-end rounded border border-border px-2 py-0.5 font-medium hover:bg-accent">
              Add stream
            </button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  )
}

// ── The header column ──

const STREAM_MIME = 'application/x-strata-stream'
const GROUP_MIME = 'application/x-strata-group'

function RowHeaders({ doc, rows, height, width, reading, onFold }: { doc: StrataDocument; rows: StreamsRow[]; height: number; width: number; reading: boolean; onFold: (id: string) => void }) {
  const selected = useUIStore((s) => s.streamLayerId)
  const selectStream = useUIStore((s) => s.selectStream)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  // Where a drop would land: on which row, and above or below it (a stream's row only).
  const [over, setOver] = useState<{ id: string; side: 'before' | 'after' } | null>(null)
  const narrow = width <= 60
  // Drag a stream's name onto another stream: the top half puts it just
  // above, the bottom half just below, in that stream's group; below a
  // group's last stream is the end of the group. Onto a group's heading, it
  // joins the group at its top. A group's heading onto another reorders groups.
  const sideOf = (e: React.DragEvent): 'before' | 'after' => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return e.clientY > r.top + r.height / 2 ? 'after' : 'before'
  }
  const dragProps = (kind: 'stream' | 'group', id: string) =>
    reading
      ? {}
      : {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            e.dataTransfer.setData(kind === 'stream' ? STREAM_MIME : GROUP_MIME, id)
            e.dataTransfer.effectAllowed = 'move'
          },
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
            } else if (stream && kind === 'group') applyStreams((d) => moveStreamToGroup(d, stream, id))
            else if (group && kind === 'group') applyStreams((d) => moveGroupBefore(d, group, id))
          },
          onDragEnd: () => setOver(null),
        }
  // A line where the drop lands; onto a heading, the whole heading lights up, since the stream joins the group.
  const dropLine = (id: string, kind: 'stream' | 'group') =>
    over?.id !== id
      ? {}
      : kind === 'group'
        ? { boxShadow: 'inset 0 0 0 2px var(--ink-primary)', borderRadius: 3 }
        : { boxShadow: over.side === 'after' ? 'inset 0 -2px 0 var(--ink-primary)' : 'inset 0 2px 0 var(--ink-primary)' }
  return (
    <div className="relative shrink-0 border-r" style={{ width, height, borderColor: 'var(--hairline)' }}>
      {rows.map((row) =>
        row.kind === 'group' ? (
          <div key={row.group.id} {...dragProps('group', row.group.id)} className="absolute left-0 right-0 flex items-center gap-1 pl-1 pr-1" style={{ top: row.y, height: STREAM_GROUP_H, ...dropLine(row.group.id, 'group') }}>
            <span aria-hidden className="absolute left-0 rounded-sm" style={{ top: 4, width: 3, height: STREAM_GROUP_H - 4 + (row.folded ? 0 : row.count * (STREAM_ROW_H + STREAM_ROW_GAP)), background: row.group.color }} />
            <button type="button" className="ml-1 flex min-w-0 items-center gap-0.5 text-[10px] font-semibold uppercase tracking-wide" style={{ color: 'var(--ink-muted)' }} onClick={() => onFold(row.group.id)} aria-expanded={!row.folded} title={row.folded ? `Show ${row.group.label}` : `Fold ${row.group.label}`}>
              {row.folded ? <ChevronRight size={11} /> : <ChevronDown size={11} />}
              {!narrow && <span className="truncate">{row.group.label}</span>}
            </button>
            {!reading && !narrow && <GroupMenu doc={doc} groupId={row.group.id} />}
          </div>
        ) : (
          <div
            key={row.layer.id}
            {...dragProps('stream', row.layer.id)}
            title={reading ? undefined : 'Drag to reorder: drop above or below a stream to sit beside it in its group, or onto a group’s name to join it'}
            className="absolute left-0 right-0 flex items-center justify-between gap-1 pr-1"
            style={{ top: row.y, height: STREAM_ROW_H, paddingLeft: row.indent ? 14 : 8, background: !reading && selected === row.layer.id ? 'var(--guide-faint)' : undefined, ...dropLine(row.layer.id, 'stream') }}
          >
            <button type="button" className="min-w-0 truncate text-left text-[12px]" style={{ color: 'var(--ink-primary)', fontWeight: !reading && selected === row.layer.id ? 600 : 400 }} title={row.layer.label} onClick={() => !reading && selectStream(row.layer.id, null)}>
              {narrow ? '' : row.layer.label}
            </button>
            {!reading && !narrow && <StreamMenu doc={doc} layer={row.layer} />}
          </div>
        ),
      )}
    </div>
  )
}

/** A stream's ⋯: its name, what it is, its group, and removing it. */
function StreamMenu({ doc, layer }: { doc: StrataDocument; layer: StreamsLayer }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const [newGroup, setNewGroup] = useState('')
  const [naming, setNaming] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const groups = streamGroups(doc)
  const term = streamTerm(layer.data.type, doc.vocabulary.streamTypes)
  const ownTerm = (doc.vocabulary.streamTypes ?? []).find((t) => t.id === layer.data.type)
  const cost = removalCost(doc, [layer.id])
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="rounded p-0.5 hover:bg-accent" style={{ color: 'var(--ink-muted)' }} aria-label={`${layer.label} settings`} title="Settings">
          <MoreHorizontal size={13} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-64 flex-col gap-2 p-2 text-xs">
        <label className="flex flex-col gap-0.5" htmlFor={`stream-name-${layer.id}`}>
          <span className="text-muted-foreground">Name</span>
          <input key={layer.label} id={`stream-name-${layer.id}`} className={inputClass} defaultValue={layer.label} onBlur={(e) => e.target.value.trim() && e.target.value !== layer.label && applyStreams((d) => updateStream(d, layer.id, { label: e.target.value.trim() }))} />
        </label>
        <label className="flex flex-col gap-0.5" htmlFor={`stream-type-${layer.id}`}>
          <span className="text-muted-foreground">What it is</span>
          <select
            id={`stream-type-${layer.id}`}
            className={inputClass}
            value={layer.data.type ?? ''}
            onChange={(e) => applyStreams((d) => setStreamType(d, layer.id, e.target.value || null))}
          >
            <option value="">Not named</option>
            {STREAM_LIBRARY.map((g) => (
              <optgroup key={g.group} label={g.group}>
                {g.terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </optgroup>
            ))}
            {(doc.vocabulary.streamTypes ?? []).length > 0 && (
              <optgroup label="This file">
                {(doc.vocabulary.streamTypes ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {term?.definition && <span className="text-muted-foreground">{term.definition}</span>}
        </label>
        {ownTerm && (
          // The file's own term can be renamed; its id stays, and streams still named after it follow.
          <label className="flex flex-col gap-0.5" htmlFor={`stream-term-${layer.id}`}>
            <span className="text-muted-foreground">This file’s term, renamed everywhere</span>
            <input
              key={ownTerm.label}
              id={`stream-term-${layer.id}`}
              className={inputClass}
              defaultValue={ownTerm.label}
              onBlur={(e) => applyStreams((d) => renameStreamTerm(d, ownTerm.id, e.target.value))}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          </label>
        )}
        <label className="flex flex-col gap-0.5" htmlFor={`stream-group-${layer.id}`}>
          <span className="text-muted-foreground">Group</span>
          <select
            id={`stream-group-${layer.id}`}
            className={inputClass}
            value={naming ? NEW_GROUP : (layer.data.group ?? '')}
            onChange={(e) => {
              // "New group…" asks for its name; the field shows only then ("Streams UI Pass").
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
              const color = term?.color ?? '#0f766e'
              applyStreams((d) => {
                const r = addGroup(d, label, color)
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
            // An empty stream goes at once; one with spans gets the warning.
            if (losesData(cost)) setConfirming(true)
            else applyStreams((d) => removeStream(d, layer.id))
          }}
        >
          Remove stream
        </button>
      </PopoverContent>
      <RemoveWarning
        open={confirming}
        onOpenChange={setConfirming}
        what={layer.label}
        layerWord="stream"
        cost={cost}
        onRemove={() => applyStreams((d) => removeStream(d, layer.id))}
      />
    </Popover>
  )
}

/** A group's ⋯: its name, its colour, and removing it (its streams stay). */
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

// ── The canvas ──

type Drag =
  | { kind: 'end'; spanId: string; end: 'start' | 'end'; t: number }
  // The edge two touching spans of one stream share, moving for both, as a Segments boundary does.
  | { kind: 'edge'; leftId: string; rightId: string; t: number }
  | { kind: 'draw'; layerId: string; from: number; t: number }
  // The whole span: `grab` is where in it the pointer took hold; `start` is where it would begin.
  | { kind: 'move'; spanId: string; grab: number; start: number; from: number }
  // Painting by section: cells from where it began to where the pointer is, filled, cleared, or (in a span) set to a prominence.
  | { kind: 'paint'; layerId: string; from: number; t: number; how: 'fill' | 'clear' | 'value'; spanId?: string }

function StreamsCanvas({ doc, rows, height, reading }: { doc: StrataDocument; rows: StreamsRow[]; height: number; reading: boolean }) {
  const zoom = useUIStore((s) => s.zoom)
  const scrollOffset = useUIStore((s) => s.scrollOffset)
  const viewportWidth = useUIStore((s) => s.viewportWidth)
  const spanId = useUIStore((s) => s.streamSpanId)
  const active = useUIStore((s) => s.activeWidget === 'streams') && !reading
  const guidesOn = useUIStore((s) => s.streamGuides)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const paint = useUIStore((s) => s.streamPaint)
  const paintStep = useUIStore((s) => s.streamPaintStep)
  const selectStream = useUIStore((s) => s.selectStream)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const ref = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  // In split mode, the guide line a click would cut at, under the pointer.
  const [splitAt, setSplitAt] = useState<number | null>(null)
  const [nearMenu, setNearMenu] = useState<{ spanId: string; end: 'start' | 'end'; moment: number; x: number; y: number } | null>(null)
  const pps = computePps(zoom)
  const width = Math.max(scrollableWidth(doc.duration, zoom), viewportWidth)

  const guideTimes = useMemo(() => guideLines(doc, guideIds), [doc, guideIds])
  const showGuides = guidesOn && !reading
  const painting = active && paint !== null && guideTimes.length > 0
  /**
   * What ends line up with: with Guides on, the guide lines and other
   * streams' ends, so a bar line nearby doesn't win over the section the
   * analyst meant; with Guides off, every moment (docs/decisions.md,
   * "Streams From the Sections").
   */
  const targetsFor = useCallback(
    (d: StrataDocument, exceptId?: string) => (showGuides ? [...guideTimes, ...streamEnds(d, exceptId)] : moments(d, exceptId)),
    [showGuides, guideTimes],
  )

  /** The document as a paint drag would leave it. */
  const paintResult = useCallback(
    (d: StrataDocument, p: Extract<Drag, { kind: 'paint' }>): StrataDocument => {
      const [a, b] = cellsBetween(guideTimes, p.from, p.t, d.duration)
      if (p.how === 'fill') return fillStream(d, p.layerId, a, b, blockSteps(d).prominence)
      if (p.how === 'clear') return clearStream(d, p.layerId, a, b)
      return p.spanId ? updateStreamSpan(d, p.spanId, (s) => setValueBetween(s, a, b, { prominence: fromStep(paintStep, blockSteps(d).prominence) })) : d
    },
    [guideTimes, paintStep],
  )

  // While dragging, draw the document as it would be after the drop.
  const shown = useMemo(() => {
    if (!drag) return { doc, rows }
    let d = doc
    if (drag.kind === 'end') d = moveStreamEnd(doc, drag.spanId, drag.end, drag.t)
    else if (drag.kind === 'edge') d = moveSharedEdge(doc, drag.leftId, drag.rightId, drag.t)
    else if (drag.kind === 'move') d = moveStreamSpan(doc, drag.spanId, drag.start)
    else if (drag.kind === 'paint') d = paintResult(doc, drag)
    else {
      const made = addStreamSpan(doc, drag.layerId, drag.from, drag.t)
      if (made) d = made.doc
    }
    // Same rows and places; each stream as it would be. A row the drop would
    // open (an overlap) appears when it lands.
    const byId = new Map(d.layers.map((l) => [l.id, l]))
    return { doc: d, rows: rows.map((r) => (r.kind === 'stream' ? { ...r, layer: (byId.get(r.layer.id) as StreamsLayer | undefined) ?? r.layer } : r)) }
  }, [doc, rows, drag, paintResult])

  // Attached dots and near misses, while editing only.
  const marks = useMemo(() => {
    if (!active) return undefined
    const out = new Map<string, SpanMark>()
    for (const row of shown.rows) {
      if (row.kind !== 'stream') continue
      for (const s of row.layer.data.spans) {
        const at = targetsFor(shown.doc, s.id)
        const attached = (['start', 'end'] as const).filter((e) => isAttached(e === 'start' ? s.startTime : s.endTime, at))
        const near = (['start', 'end'] as const)
          .filter((e) => !(e === 'start' ? s.startApart : s.endApart))
          .map((e) => ({ end: e, moment: nearMoment(e === 'start' ? s.startTime : s.endTime, at) }))
          .filter((n): n is { end: 'start' | 'end'; moment: number } => n.moment !== null)
        out.set(s.id, { attached, near })
      }
    }
    return out
  }, [active, shown, targetsFor])

  const timeAt = (clientX: number) => {
    const rect = ref.current?.getBoundingClientRect()
    return rect ? Math.max(0, Math.min(doc.duration, (clientX - rect.left + scrollOffset) / pps)) : 0
  }
  const snapped = (t: number, alt: boolean, exceptId?: string) => {
    if (alt) return t
    return snapToMoment(t, targetsFor(doc, exceptId), (showGuides ? GUIDE_SNAP_PX : SNAP_PX) / pps)
  }

  /** Start painting in a stream's row at the pointer. */
  const startPaint = (e: React.PointerEvent, layerId: string, span: StreamSpan | null) => {
    const t = timeAt(e.clientX)
    if (paint === 'split') {
      // Split where you click: at the guide line nearest the click, inside the span.
      const toast = useUIStore.getState().showToast
      if (!span) return toast('Click inside a span to split it at a guide line', { undo: false })
      const at = guideInside(guideTimes, span, t)
      if (at === null) return toast('No guide line inside this span', { undo: false })
      selectStream(layerId, span.id)
      applyStreams((d) => splitStreamSpan(d, span.id, [at]).doc)
      return toast(`Split at ${formatClock(at)}`)
    }
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    if (paint === 'value') {
      if (!span) {
        useUIStore.getState().showToast('Paint prominence inside a span: fill the stretch first', { undo: false })
        return
      }
      selectStream(layerId, span.id)
      setDrag({ kind: 'paint', layerId, from: t, t, how: 'value', spanId: span.id })
      return
    }
    selectStream(layerId, null)
    const [a, b] = cellAt(guideTimes, t, doc.duration)
    setDrag({ kind: 'paint', layerId, from: t, t, how: isCovered(doc, layerId, a, b) ? 'clear' : 'fill' })
  }

  const onSpanPointerDown = (e: React.PointerEvent, layerId: string, span: StreamSpan, part: 'body' | 'start' | 'end') => {
    if (reading) return
    e.stopPropagation()
    // While painting, a span's body paints, but its end dots still drag: an end is
    // the one place a paint click never means "paint here".
    if (painting && part === 'body') return startPaint(e, layerId, span)
    selectStream(layerId, span.id)
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    if (part === 'body') {
      const t = timeAt(e.clientX)
      setDrag({ kind: 'move', spanId: span.id, grab: t - span.startTime, start: span.startTime, from: span.startTime })
      return
    }
    // Where another span of this stream touches this end, the edge they share
    // moves for both; Alt moves this end alone (docs/decisions.md, "Streams:
    // One Stretch per Value").
    const other = e.altKey ? null : touchingSpan(doc, span.id, part)
    if (other) {
      const [leftId, rightId] = part === 'end' ? [span.id, other.id] : [other.id, span.id]
      setDrag({ kind: 'edge', leftId, rightId, t: part === 'start' ? span.startTime : span.endTime })
      return
    }
    setDrag({ kind: 'end', spanId: span.id, end: part, t: part === 'start' ? span.startTime : span.endTime })
  }

  const onRowPointerDown = (e: React.PointerEvent) => {
    if (reading || e.button !== 0) return
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const y = e.clientY - rect.top
    const row = rows.find((r) => r.kind === 'stream' && y >= r.y && y < r.y + STREAM_ROW_H)
    if (!row || row.kind !== 'stream') return
    if (painting) return startPaint(e, row.layer.id, null)
    selectStream(row.layer.id, null)
    const t = snapped(timeAt(e.clientX), e.altKey)
    ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    setDrag({ kind: 'draw', layerId: row.layer.id, from: t, t })
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (painting && paint === 'split' && !drag) {
      // The span under the pointer, and its guide line nearest the pointer.
      const rect = ref.current?.getBoundingClientRect()
      const y = rect ? e.clientY - rect.top : -1
      const row = rows.find((r) => r.kind === 'stream' && y >= r.y && y < r.y + STREAM_ROW_H)
      const t = timeAt(e.clientX)
      const span = row && row.kind === 'stream' ? row.layer.data.spans.find((sp) => sp.startTime <= t && sp.endTime >= t) : undefined
      setSplitAt(span ? guideInside(guideTimes, span, t) : null)
      return
    }
    if (!drag) return
    if (drag.kind === 'paint') {
      setDrag({ ...drag, t: timeAt(e.clientX) })
      return
    }
    if (drag.kind === 'move') {
      // The span keeps its length; whichever end lands nearer a moment snaps to it.
      const hit = findStreamSpan(doc, drag.spanId)
      if (!hit) return
      const len = hit.span.endTime - hit.span.startTime
      const raw = timeAt(e.clientX) - drag.grab
      const byStart = snapped(raw, e.altKey, drag.spanId)
      const byEnd = snapped(raw + len, e.altKey, drag.spanId) - len
      // Of the ends that snapped, the one that moved least wins; neither, no snap.
      const options = [byStart, byEnd].filter((x) => x !== raw)
      const start = options.length ? options.reduce((a, c) => (Math.abs(c - raw) < Math.abs(a - raw) ? c : a)) : raw
      setDrag({ ...drag, start })
      return
    }
    if (drag.kind === 'edge') {
      // Snaps as an end does; where it began counts as a target, so it can go back.
      setDrag({ ...drag, t: snapped(timeAt(e.clientX), e.altKey, drag.leftId) })
      return
    }
    const t = snapped(timeAt(e.clientX), e.altKey, drag.kind === 'end' ? drag.spanId : undefined)
    setDrag({ ...drag, t })
  }

  const onPointerUp = () => {
    if (!drag) return
    const d = drag
    setDrag(null)
    if (d.kind === 'end') {
      applyStreams((doc0) => moveStreamEnd(doc0, d.spanId, d.end, d.t))
      return
    }
    if (d.kind === 'edge') {
      applyStreams((doc0) => moveSharedEdge(doc0, d.leftId, d.rightId, d.t))
      return
    }
    if (d.kind === 'paint') {
      applyStreams((doc0) => paintResult(doc0, d))
      return
    }
    if (d.kind === 'move') {
      // A click without a drag only selected it.
      if (Math.abs(d.start - d.from) * pps >= 3) applyStreams((doc0) => moveStreamSpan(doc0, d.spanId, d.start))
      return
    }
    // A click without a drag only selects the stream.
    if (Math.abs(d.t - d.from) * pps < 4) return
    let placed: { layerId: string; spanId: string } | null = null
    applyStreams((doc0) => {
      const made = addStreamSpan(doc0, d.layerId, d.from, d.t, blockSteps(doc0).prominence)
      if (!made) return null
      placed = made
      return made.doc
    })
    const p = placed as { layerId: string; spanId: string } | null
    if (p) {
      selectStream(p.layerId, p.spanId)
      if (p.layerId !== d.layerId) useUIStore.getState().showToast('It overlapped, so it went on a new row')
    }
  }

  return (
    <div
      ref={ref}
      className="relative min-w-0 flex-1 overflow-hidden"
      style={{ height }}
      onPointerDown={onRowPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDrag(null)}
      onPointerLeave={() => setSplitAt(null)}
    >
      <svg style={{ position: 'absolute', top: 0, left: -scrollOffset, width, height, display: 'block' }}>
        {showGuides &&
          guideTimes.map((t) => (
            <line key={t} x1={t * pps} x2={t * pps} y1={0} y2={height} stroke="var(--ink-faint)" strokeOpacity={0.5} strokeDasharray="2 3" pointerEvents="none" />
          ))}
        {/* Split mode: the line a click here would cut at. */}
        {painting && paint === 'split' && splitAt !== null && (
          <line x1={splitAt * pps} x2={splitAt * pps} y1={0} y2={height} stroke="var(--ink-primary)" strokeWidth={2} pointerEvents="none" data-split-target />
        )}
        <StreamsFigure
          rows={shown.rows}
          pps={pps}
          idPrefix="streams-edit"
          selectedSpanId={reading ? null : spanId}
          marks={marks}
          onSpanPointerDown={reading ? undefined : onSpanPointerDown}
          onNearMiss={(e, sid, end, moment) => {
            e.stopPropagation()
            const rect = ref.current?.getBoundingClientRect()
            // Kept inside the canvas: the menu is about 170 px wide.
            if (rect) setNearMenu({ spanId: sid, end, moment, x: Math.max(0, Math.min(e.clientX - rect.left, rect.width - 170)), y: e.clientY - rect.top })
          }}
          hairline="var(--hairline)"
          ink="var(--ink-primary)"
        />
      </svg>
      <Playhead height={height} opacity={0.5} />
      {nearMenu && (
        <div
          role="menu"
          className="absolute z-10 flex flex-col rounded border bg-popover p-1 text-[12px] shadow-md"
          style={{ left: nearMenu.x, top: nearMenu.y + 6, borderColor: 'var(--hairline)' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            role="menuitem"
            type="button"
            className="rounded px-2 py-1 text-left hover:bg-accent"
            onClick={() => {
              const m = nearMenu
              applyStreams((d) => moveStreamEnd(d, m.spanId, m.end, m.moment))
              setNearMenu(null)
            }}
          >
            Move onto the line
          </button>
          <button
            role="menuitem"
            type="button"
            className="rounded px-2 py-1 text-left hover:bg-accent"
            onClick={() => {
              const m = nearMenu
              applyStreams((d) => updateStreamSpan(d, m.spanId, (s) => ({ ...s, ...(m.end === 'start' ? { startApart: true } : { endApart: true }) })))
              setNearMenu(null)
            }}
          >
            Leave it short
          </button>
          <button role="menuitem" type="button" className="rounded px-2 py-1 text-left text-muted-foreground hover:bg-accent" onClick={() => setNearMenu(null)}>
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}
