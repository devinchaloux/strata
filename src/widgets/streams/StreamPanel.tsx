/**
 * StreamPanel — the Inspector for what is selected in Streams
 * (widgets/streams.md §5; docs/decisions.md, "Streams Is a Chart You Fill
 * In"). First what the quick picker has, by name and with its keys: how
 * prominent, and steady, growing or fading. Then where it starts and ends to
 * the millisecond, copying it to the other sections of its kind, and going
 * inside. What describes the sections there (playing, role, label, notes,
 * commentary) follows once something sounds.
 *
 * With several selected, each field sets them all and shows "Mixed" where
 * they differ; what only one section can have shows for one.
 */
import { useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { inputClass, quietClass } from '@/components/Field'
import { TimeInput } from '@/components/TimeInput'
import { PatternPicker } from '@/components/PatternPicker'
import { analysisLayers } from '@/lib/layers'
import { slugsInUse } from '@/lib/slug'
import { formatClock } from '@/lib/youtube'
import { blockSteps, findStreamSpan, fromStep, labelStreamSpan, setStreamsBlock, stepName, stepsNamed, toStep, touchingSpan, updateStreamSpan } from '@/lib/streams'
import { findStreamTerm, withOwnTerm, type StreamVocabKind } from '@/lib/streamVocab'
import { rampStart, rampTarget, sectionLevel, updateSections, withRamp } from '@/lib/streamSections'
import { offLine, sameKind } from '@/lib/streamChart'
import { edgeAfter, moveEdges, type StreamBlock } from '@/lib/streamBlock'
import { widgetBlocks } from '@/lib/widgets'
import { blockForSpan } from '@/widgets/written-analysis/commentary'
import { changeSections, clearSelection, copyToSameKind, ramp, selectionLook, setProminence } from './actions'
import { goInside } from './view'
import { LevelArt, ShapeArt } from './ShapeArt'
import { StreamTermPicker, type PickedTerm } from './StreamTermPicker'
import type { StrataDocument, StreamSpan, StreamsLayer } from '@/types/strata'

const MIXED = 'Mixed'
const BUTTON = 'rounded border border-border px-2 py-1 text-[12px] hover:bg-accent'

/** The value every section shares, or MIXED. */
function common<T>(spans: StreamSpan[], get: (s: StreamSpan) => T): T | typeof MIXED {
  const first = get(spans[0])
  return spans.every((s) => get(s) === first) ? first : MIXED
}

export function StreamPanel() {
  const doc = useDocumentStore((s) => s.document)
  const ids = useUIStore((s) => s.streamSpanIds)
  const range = useUIStore((s) => s.streamRange)
  const layerIds = useUIStore((s) => s.streamLayerIds)
  if (!doc) return null
  const block: StreamBlock | null = range && layerIds.length ? { layerIds, from: range.from, to: range.to, cuts: range.cuts } : null
  const hits = ids.map((id) => findStreamSpan(doc, id)).filter((h): h is NonNullable<typeof h> => !!h)
  if (!block && !hits.length) return <p className="p-3 text-xs text-muted-foreground">This section is gone.</p>
  const spans = hits.map((h) => h.span)
  const one = hits.length === 1 ? spans[0] : null
  const from = block?.from ?? Math.min(...spans.map((s) => s.startTime))
  const to = block?.to ?? Math.max(...spans.map((s) => s.endTime))
  const times = `${formatClock(from)}–${formatClock(to)}`
  const same = block && sameKind(doc, from, to)

  return (
    <div className="flex flex-col gap-3 p-3 text-[13px]">
      <p className="text-xs text-muted-foreground">{range && range.label !== times ? `${range.label} · ${times}` : times}</p>

      <ShapeField doc={doc} block={block} ids={ids} />
      {/* Keyed by the sections, so a field being typed in never carries over to the next selection. */}
      <div key={ids.join()} className="flex flex-col gap-3">
        {hits.length > 0 && <TimesField doc={doc} hits={hits} />}
        <div className="flex flex-col gap-1.5">
          {same && (
            <button type="button" className={BUTTON} onClick={copyToSameKind}>
              Copy to {same.label}
            </button>
          )}
          <button type="button" className={BUTTON} title="Zoom in to its phrases, bars or beats (Enter, or double-click the box). Esc comes back out." onClick={() => goInside(from, to)}>
            Go inside
          </button>
        </div>
        {hits.length > 0 && (
          <>
            {one && rampStart(one) !== null && <RampField doc={doc} span={one} start={rampStart(one)!} />}
            <TermField doc={doc} kind="playing" spans={spans} />
            <TermField doc={doc} kind="role" spans={spans} />
            <LabelField spans={spans} />
          </>
        )}
        {one && <EndsField span={one} />}
        {one && <NotesField span={one} />}
        {one && <CommentaryField doc={doc} span={one} />}
      </div>
    </div>
  )
}

/** What the Inspector is titled while Streams has a selection: the streams in it. */
export function StreamPanelTitle() {
  const doc = useDocumentStore((s) => s.document)
  const ids = useUIStore((s) => s.streamSpanIds)
  const layerIds = useUIStore((s) => s.streamLayerIds)
  const inBlock = useUIStore((s) => !!s.streamRange)
  if (!doc) return null
  const streams = doc.layers.filter((l) => l.type === 'streams' && (inBlock ? layerIds.includes(l.id) : l.data.spans.some((s) => ids.includes(s.id))))
  return <>{streams.length === 1 ? streams[0].label : streams.length === 2 ? streams.map((l) => l.label).join(' and ') : `${streams.length} streams`}</>
}

// ── Prominence and shape ──

/** The quick picker's shapes in words, with their keys: every step, silence, and steady, growing or fading. */
function ShapeField({ doc, block, ids }: { doc: StrataDocument; block: StreamBlock | null; ids: string[] }) {
  const steps = blockSteps(doc).prominence
  const look = selectionLook(doc, block, ids)
  const name = (i: number) => stepName('prominence', i, steps)
  const loudestFirst = Array.from({ length: steps }, (_, i) => steps - 1 - i)
  const row = (label: string, art: ReactNode, on: boolean, onClick: () => void, key?: string, disabled = false) => (
    <button key={label} type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={`flex items-center gap-2 rounded px-1.5 py-0.5 text-left disabled:opacity-40 ${on ? 'bg-accent font-medium' : 'enabled:hover:bg-accent'}`}>
      {art}
      <span className="flex-1">{label}</span>
      {key && <kbd className="text-[11px] font-normal text-muted-foreground">{key}</kbd>}
    </button>
  )
  return (
    <>
      <div className="flex flex-col" role="group" aria-label="Prominence">
        {steps <= 5 ? (
          loudestFirst.map((i) => row(name(i), <LevelArt level={fromStep(i, steps)} />, look.step === i, () => setProminence(i), String(i + 1)))
        ) : (
          <>
            {/* Too many steps for a line each: their numbers, wrapped. */}
            <div className="mb-1 flex flex-wrap gap-1">
              {[...loudestFirst].reverse().map((i) => (
                <button key={i} type="button" aria-pressed={look.step === i} title={name(i)} onClick={() => setProminence(i)} className={`min-w-7 rounded border px-1.5 py-0.5 text-[12px] tabular-nums ${look.step === i ? 'border-foreground bg-accent font-medium' : 'border-border hover:bg-accent'}`}>
                  {i + 1}
                </button>
              ))}
            </div>
            {!stepsNamed('prominence', steps) && (
              <span className="mb-1 text-[11px] text-muted-foreground">
                1 is {stepName('prominence', 0, 3)}, {steps} is {stepName('prominence', 2, 3)}
              </span>
            )}
          </>
        )}
        {row('Silent', <LevelArt level={null} />, look.step === -1, clearSelection, '0')}
      </div>
      <div className="flex flex-col" role="group" aria-label="Shape">
        {row('Steady', <ShapeArt shape="steady" />, look.shape === 'steady', () => ramp(null), undefined, look.shape === null && look.step === -1)}
        {row('Grows', <ShapeArt shape="up" />, look.shape === 'up', () => ramp('up'), 'R')}
        {row('Fades', <ShapeArt shape="down" />, look.shape === 'down', () => ramp('down'), 'Shift+R')}
      </div>
    </>
  )
}

// ── Starts and Ends ──

/**
 * Typed times, for the edges the analyst knows to the millisecond. Streams
 * that come in together move together; where they don't, it says Mixed. An
 * edge two sections share moves for both, as on Segments.
 */
function TimesField({ doc, hits }: { doc: StrataDocument; hits: Array<{ layer: StreamsLayer; span: StreamSpan }> }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const layerIds = [...new Set(hits.map((h) => h.layer.id))]
  const edge = (end: 'start' | 'end') => {
    const times = layerIds.map((id) => {
      const own = hits.filter((h) => h.layer.id === id).map((h) => (end === 'start' ? h.span.startTime : h.span.endTime))
      return end === 'start' ? Math.min(...own) : Math.max(...own)
    })
    return times.every((t) => Math.abs(t - times[0]) < 1e-3) ? times[0] : null
  }
  const move = (t: number, to: number) => {
    applyStreams((d) => moveEdges(d, layerIds, t, to))
    // A picked edge that moved here is still the picked edge.
    const ui = useUIStore.getState()
    const after = useDocumentStore.getState().document
    if (after && ui.streamEdge && Math.abs(ui.streamEdge.t - t) < 1e-3) ui.setStreamEdge({ ...ui.streamEdge, t: edgeAfter(doc, after, layerIds[0], t) })
  }
  return (
    <div className="grid grid-cols-[auto_auto_1fr] items-center gap-x-2 gap-y-1 text-[12px]">
      {(['start', 'end'] as const).map((end) => {
        const t = edge(end)
        const word = end === 'start' ? 'Starts' : 'Ends'
        return (
          <div key={end} className="contents">
            <span className="text-muted-foreground">{word}</span>
            {t === null ? <span className="px-1.5 py-1">{MIXED}</span> : <TimeInput value={t} title={word} onCommit={(to) => move(t, to)} />}
            <span className="text-[11px] leading-tight text-muted-foreground">{t === null ? '' : offLine(doc, t)}</span>
          </div>
        )
      })}
    </div>
  )
}

// ── Playing and Role ──

function TermField({ doc, kind, spans }: { doc: StrataDocument; kind: Exclude<StreamVocabKind, 'instrument'>; spans: StreamSpan[] }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const request = useUIStore((s) => s.streamPickerRequest)
  const setRequest = useUIStore((s) => s.setStreamPickerRequest)
  const own = (kind === 'playing' ? doc.vocabulary.streamPlaying : doc.vocabulary.streamRoles) ?? []
  const value = common(spans, (s) => (kind === 'playing' ? s.type : s.role) ?? null)
  const name = value === MIXED ? MIXED : value ? (findStreamTerm(kind, value, own)?.label ?? value) : 'None'
  const pick = (p: PickedTerm) =>
    changeSections((d, ids) => {
      const withTerm = p.own ? withOwnTerm(d, kind, p.own) : d
      return updateSections(withTerm, ids, (s) => (kind === 'playing' ? { ...s, type: p.id } : { ...s, role: p.id }))
    })
  const patterns = widgetBlocks(doc).find((w) => w.type === 'streams')?.patterns ?? {}
  const playingId = kind === 'playing' && value !== MIXED ? value : null
  // An empty Pattern field waits behind a link; a pattern already set shows, and stays while it is being changed.
  const [patternOpen, setPatternOpen] = useState(false)
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[12px] font-medium text-muted-foreground">{kind === 'playing' ? 'Playing' : 'Role'}</span>
      <StreamTermPicker
        kind={kind}
        own={own}
        current={value === MIXED ? null : value}
        allowNone
        onPick={pick}
        open={request === kind ? true : undefined}
        onOpenChange={(o) => !o && request === kind && setRequest(null)}
        trigger={
          <button type="button" className={`${inputClass} flex items-center justify-between text-left`} aria-label={kind === 'playing' ? 'Playing' : 'Role'}>
            <span className={value ? '' : 'text-muted-foreground'}>{name}</span>
            <ChevronDown size={12} className="shrink-0 text-muted-foreground" />
          </button>
        }
      />
      {kind === 'playing' && !value && <span className="text-[11px] text-muted-foreground">How it plays here: pizzicato, open, a fill…</span>}
      {kind === 'role' && !value && <span className="text-[11px] text-muted-foreground">What it does: melody, riff, pedal point…</span>}
      {playingId && !patterns[playingId] && !patternOpen && (
        <button type="button" className={`${quietClass} self-start`} onClick={() => setPatternOpen(true)}>
          Add a pattern
        </button>
      )}
      {playingId && (patterns[playingId] || patternOpen) && (
        // A pattern belongs to the way of playing, so every section played this way shows it.
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-muted-foreground">Pattern for every {findStreamTerm('playing', playingId, own)?.label ?? playingId} section</span>
          <PatternPicker
            value={patterns[playingId]}
            fill="#64748b"
            onChange={(p) => {
              setPatternOpen(true)
              applyStreams((d) => {
                const now = { ...(widgetBlocks(d).find((w) => w.type === 'streams')?.patterns ?? {}) }
                if (p) now[playingId] = p
                else delete now[playingId]
                return setStreamsBlock(d, { patterns: Object.keys(now).length ? now : undefined })
              })
            }}
          />
        </div>
      )}
    </div>
  )
}

// ── Label ──

function LabelField({ spans }: { spans: StreamSpan[] }) {
  const value = common(spans, (s) => s.label ?? '')
  const key = spans.map((s) => `${s.id}:${s.label ?? ''}`).join('|')
  return (
    <label className="flex flex-col gap-1" htmlFor="stream-section-label">
      <span className="text-[12px] font-medium text-muted-foreground">Label</span>
      <input
        key={key}
        id="stream-section-label"
        className={inputClass}
        defaultValue={value === MIXED ? '' : value}
        placeholder={value === MIXED ? MIXED : 'Optional, as “Riser into drop 1”'}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onBlur={(e) => {
          const text = e.target.value
          if (value !== MIXED && text.trim() === value) return
          if (value === MIXED && !text.trim()) return
          changeSections((d, ids) => ids.reduce((acc, id) => labelStreamSpan(acc, id, text, slugsInUse(acc, new Set([id]))), d))
        }}
      />
      {spans.length === 1 && spans[0].slug && <span className="text-[11px] text-muted-foreground">Link from commentary: [[{spans[0].slug}]]</span>}
    </label>
  )
}

// ── Ramp ──

/** For one section that grows or fades: the level it ends at, and when it sets off. */
function RampField({ doc, span, start }: { doc: StrataDocument; span: StreamSpan; start: number }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  return (
    <div className="flex flex-col gap-1">
      <RampTargetField doc={doc} span={span} start={start} />
      <div className="flex items-center gap-1.5 text-[12px]">
        <span className="w-24 text-muted-foreground">Changes from</span>
        <TimeInput value={start} title="When the change starts" onCommit={(t) => applyStreams((d) => updateStreamSpan(d, span.id, (s) => withRamp(s, t)))} />
      </div>
    </div>
  )
}

/** The level a ramp ends at: any but the one it starts from. */
function RampTargetField({ doc, span, start }: { doc: StrataDocument; span: StreamSpan; start: number }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const steps = blockSteps(doc).prominence
  const target = rampTarget(span) ?? 0
  const next = touchingSpan(doc, span.id, 'end')
  const at = toStep(target, steps)
  const from = toStep(sectionLevel(span), steps)
  // Before silence, the lowest level is a fade to nothing, which a section at that level can have too.
  const name = (i: number) => (i === 0 && !next ? 'Silence' : stepName('prominence', i, steps))
  const offered = Array.from({ length: steps }, (_, i) => i).filter((i) => i === at || i !== from || (i === 0 && !next))
  return (
    <div className="flex items-center gap-1.5 text-[12px]">
      <label className="w-24 text-muted-foreground" htmlFor="stream-ramp-end">
        Ends up at
      </label>
      <select id="stream-ramp-end" className={`${inputClass} flex-1`} value={at} onChange={(e) => applyStreams((d) => updateStreamSpan(d, span.id, (s) => withRamp(s, start, fromStep(Number(e.target.value), steps))))}>
        {offered.reverse().map((i) => (
          <option key={i} value={i}>
            {name(i)}
          </option>
        ))}
      </select>
    </div>
  )
}

// ── Ends, Notes, Commentary ──

/** An end marked as short of a moment on purpose, in a file that has one, so the mark can be taken off. */
function EndsField({ span }: { span: StreamSpan }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const shown = (['start', 'end'] as const).filter((end) => (end === 'start' ? span.startApart : span.endApart))
  if (!shown.length) return null
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[12px] font-medium text-muted-foreground">Ends</span>
      {shown.map((end) => (
        <label key={end} className="flex items-center gap-1.5 text-[12px]" htmlFor={`apart-${end}-${span.id}`}>
          <input
            id={`apart-${end}-${span.id}`}
            type="checkbox"
            checked={!!(end === 'start' ? span.startApart : span.endApart)}
            onChange={(e) => applyStreams((d) => updateStreamSpan(d, span.id, (s) => ({ ...s, [end === 'start' ? 'startApart' : 'endApart']: e.target.checked || undefined })))}
          />
          {end === 'start' ? 'Starts short of a moment on purpose' : 'Ends short of a moment on purpose'}
        </label>
      ))}
    </div>
  )
}

/** Notes fold behind one line until there is a note ("Streams UI Pass"). */
function NotesField({ span }: { span: StreamSpan }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  // The panel is keyed by the selection, so this starts closed for each section.
  const [open, setOpen] = useState(false)
  if (!span.notes && !open)
    return (
      <button type="button" className="self-start text-[12px] text-muted-foreground underline-offset-2 hover:underline" onClick={() => setOpen(true)}>
        Add a note
      </button>
    )
  return (
    <label className="flex flex-col gap-1" htmlFor={`stream-section-notes-${span.id}`}>
      <span className="text-[12px] font-medium text-muted-foreground">Notes</span>
      <textarea
        id={`stream-section-notes-${span.id}`}
        className={`${inputClass} resize-y`}
        rows={2}
        autoFocus={!span.notes}
        defaultValue={span.notes ?? ''}
        onBlur={(e) => (e.target.value || null) !== (span.notes ?? null) && applyStreams((d) => updateStreamSpan(d, span.id, (s) => ({ ...s, notes: e.target.value || null })))}
      />
    </label>
  )
}

function CommentaryField({ doc, span }: { doc: StrataDocument; span: StreamSpan }) {
  const commentary = blockForSpan(doc, span.id)?.text ?? ''
  return (
    <div>
      <p className="mb-1 text-[12px] font-medium text-muted-foreground">Commentary</p>
      {commentary.trim() && <p className="mb-1.5 line-clamp-3 whitespace-pre-line rounded border border-border bg-muted/40 px-2 py-1.5">{commentary}</p>}
      <button
        type="button"
        className={quietClass}
        onClick={() => {
          const { document: d, updateLayer } = useDocumentStore.getState()
          for (const l of d ? analysisLayers(d) : []) if (!l.visibility) updateLayer(l.id, { visibility: true })
          useUIStore.getState().setCommentaryEdit({ key: `span:${span.id}`, at: (span.startTime + span.endTime) / 2 })
        }}
      >
        {commentary.trim() ? 'Edit in the commentary editor' : 'Write commentary'}
      </button>
    </div>
  )
}
