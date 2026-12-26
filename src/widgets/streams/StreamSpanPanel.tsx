/**
 * StreamSpanPanel — the Inspector for the selected stream sections
 * (widgets/streams.md §5; docs/decisions.md, "Streams Are Made of
 * Sections"), laid out as Segments' is: Playing and Role (the same browser
 * as + Stream), Label, Prominence as named steps, the ramp, Start and End,
 * then Ends, Notes and Commentary. With several selected, each field sets
 * them all and shows "Mixed" where they differ; what only one section can
 * have (its times, its ramp, its commentary) shows for one. StreamBlockPanel
 * is for a selected block with no whole section in it.
 */
import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { inputClass, quietClass } from '@/components/Field'
import { TimeInput } from '@/components/TimeInput'
import { PatternPicker } from '@/components/PatternPicker'
import { analysisLayers } from '@/lib/layers'
import { slugsInUse } from '@/lib/slug'
import { formatClock } from '@/lib/youtube'
import { blockSteps, findStreamSpan, fromStep, labelStreamSpan, moments, moveSharedEdge, moveStreamEnd, nearMoment, setStreamsBlock, stepName, stepsNamed, toStep, touchingSpan, updateStreamSpan } from '@/lib/streams'
import { findStreamTerm, withOwnTerm, type StreamVocabKind } from '@/lib/streamVocab'
import { rampDirection, rampStart, rampTarget, sectionLevel, setLevels, updateSections, withRamp } from '@/lib/streamSections'
import { guideLines, streamEnds } from '@/lib/streamPaint'
import { widgetBlocks } from '@/lib/widgets'
import { sectionsCrossed } from '@/lib/streamBlock'
import { blockForSpan } from '@/widgets/written-analysis/commentary'
import { blockName, ramp, setProminence } from './actions'
import { StreamTermPicker, type PickedTerm } from './StreamTermPicker'
import type { StrataDocument, StreamSpan } from '@/types/strata'

const MIXED = 'Mixed'

/** The value every section shares, or MIXED. */
function common<T>(spans: StreamSpan[], get: (s: StreamSpan) => T): T | typeof MIXED {
  const first = get(spans[0])
  return spans.every((s) => get(s) === first) ? first : MIXED
}

export function StreamSpanPanel({ spanIds }: { spanIds: string[] }) {
  const doc = useDocumentStore((s) => s.document)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  // With a block selected, prominence sets all of it, silence too, as the tools do.
  const inBlock = useUIStore((s) => !!s.streamRange)
  if (!doc) return null
  const hits = spanIds.map((id) => findStreamSpan(doc, id)).filter((h): h is NonNullable<typeof h> => !!h)
  if (!hits.length) return <p className="p-3 text-xs text-muted-foreground">This section is gone.</p>
  const spans = hits.map((h) => h.span)
  const one = hits.length === 1 ? hits[0] : null
  const steps = blockSteps(doc).prominence
  const level = common(spans, (s) => toStep(sectionLevel(s), steps))
  const streams = new Set(hits.map((h) => h.layer.label))

  return (
    <div className="flex flex-col gap-3 p-3 text-[13px]">
      <p className="text-xs text-muted-foreground">
        {one ? `${one.layer.label} · ${formatClock(one.span.startTime)}–${formatClock(one.span.endTime)}` : `${hits.length} sections in ${streams.size === 1 ? [...streams][0] : `${streams.size} streams`}`}
      </p>

      <TermField doc={doc} kind="playing" spans={spans} />
      <TermField doc={doc} kind="role" spans={spans} />

      <LabelField spans={spans} />

      <ProminenceField doc={doc} level={level} onPick={(i) => (inBlock ? setProminence(i) : applyStreams((d) => setLevels(d, spanIds, fromStep(i, steps))))} />

      <RampField doc={doc} spans={spans} />
      {one && <TimesField span={one.span} />}
      {one && <EndsField doc={doc} span={one.span} />}
      {one && <NotesField span={one.span} />}
      {one && <CommentaryField doc={doc} span={one.span} />}
    </div>
  )
}

/** Prominence: the steps by name, as the tools and the right-click menu name them. `level` is a step, MIXED, or null for silence. */
function ProminenceField({ doc, level, onPick }: { doc: StrataDocument; level: number | typeof MIXED | null; onPick: (step: number) => void }) {
  const steps = blockSteps(doc).prominence
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[12px] font-medium text-muted-foreground">Prominence{level === MIXED ? ` · ${MIXED}` : ''}</span>
      {/* Five names don't fit one row of the Inspector, so the steps wrap rather than cut a name short. */}
      <div className="flex flex-wrap gap-1" role="group" aria-label="Prominence">
        {Array.from({ length: steps }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={level === i}
            title={`${stepName('prominence', i, steps)} (${i + 1})`}
            className={`flex-auto whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] ${level === i ? 'border-foreground bg-accent font-medium' : 'border-border hover:bg-accent'}`}
            onClick={() => onPick(i)}
          >
            {steps <= 3 || stepsNamed('prominence', steps) ? stepName('prominence', i, steps) : i + 1}
          </button>
        ))}
      </div>
      {steps > 3 && !stepsNamed('prominence', steps) && (
        <span className="text-[11px] text-muted-foreground">
          1 is {stepName('prominence', 0, 3)}, {steps} is {stepName('prominence', 2, 3)}
        </span>
      )}
    </div>
  )
}

/**
 * The Inspector for a block of time with no whole section inside it: silence,
 * or part of a longer section. Prominence is what can be set, and setting it
 * makes the sections the rest of the Inspector describes.
 */
export function StreamBlockPanel() {
  const doc = useDocumentStore((s) => s.document)
  const range = useUIStore((s) => s.streamRange)
  const layerIds = useUIStore((s) => s.streamLayerIds)
  if (!doc || !range) return null
  const crossed = sectionsCrossed(doc, { layerIds, from: range.from, to: range.to })
  return (
    <div className="flex flex-col gap-3 p-3 text-[13px]">
      <p className="text-xs text-muted-foreground">
        {blockName(range.label, layerIds.length)}
      </p>
      <ProminenceField doc={doc} level={null} onPick={setProminence} />
      <p className="text-[11px] text-muted-foreground">
        {crossed.length ? 'A longer section runs through here. Set a prominence to give this part its own section.' : 'Nothing sounds here yet. Set a prominence to fill it.'}
      </p>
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
  const ids = spans.map((s) => s.id)
  const pick = (p: PickedTerm) =>
    applyStreams((d) => {
      const withTerm = p.own ? withOwnTerm(d, kind, p.own) : d
      return updateSections(withTerm, ids, (s) => (kind === 'playing' ? { ...s, type: p.id } : { ...s, role: p.id }))
    })
  const patterns = widgetBlocks(doc).find((w) => w.type === 'streams')?.patterns ?? {}
  const playingId = kind === 'playing' && value !== MIXED ? value : null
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
      {playingId && (
        // A pattern belongs to the way of playing, so every section played this way shows it.
        <div className="flex flex-col gap-1">
          <span className="text-[11px] text-muted-foreground">Pattern for every {findStreamTerm('playing', playingId, own)?.label ?? playingId} section</span>
          <PatternPicker
            value={patterns[playingId]}
            fill="#64748b"
            onChange={(p) =>
              applyStreams((d) => {
                const now = { ...(widgetBlocks(d).find((w) => w.type === 'streams')?.patterns ?? {}) }
                if (p) now[playingId] = p
                else delete now[playingId]
                return setStreamsBlock(d, { patterns: Object.keys(now).length ? now : undefined })
              })
            }
          />
        </div>
      )}
    </div>
  )
}

// ── Label ──

function LabelField({ spans }: { spans: StreamSpan[] }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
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
          applyStreams((d) => spans.reduce((acc, s) => labelStreamSpan(acc, s.id, text, slugsInUse(acc, new Set([s.id]))), d))
        }}
      />
      {spans.length === 1 && spans[0].slug && <span className="text-[11px] text-muted-foreground">Link from commentary: [[{spans[0].slug}]]</span>}
    </label>
  )
}

// ── Ramp ──

/**
 * The ramp: none, up or down, for every selected section (touching ones ramp
 * as one). For a single section, also the level it ends at and when it starts.
 */
function RampField({ doc, spans }: { doc: StrataDocument; spans: StreamSpan[] }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const way = common(spans, rampDirection)
  const one = spans.length === 1 ? spans[0] : null
  const start = one && rampStart(one)
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[12px] font-medium text-muted-foreground">Ramp{way === MIXED ? ` · ${MIXED}` : ''}</span>
      <div className="flex gap-1" role="group" aria-label="Ramp">
        {([[null, 'None', 'Hold one level'], ['up', 'Up', 'Grow louder (R)'], ['down', 'Down', 'Fade back (Shift+R)']] as const).map(([w, name, title]) => (
          <button
            key={name}
            type="button"
            aria-pressed={way === w}
            title={title}
            className={`flex-1 rounded border px-1.5 py-0.5 text-[11px] ${way === w ? 'border-foreground bg-accent font-medium' : 'border-border hover:bg-accent'}`}
            onClick={() => ramp(w)}
          >
            {name}
          </button>
        ))}
      </div>
      {one && start !== null && (
        <>
          <RampTargetField doc={doc} span={one} start={start} />
          <div className="flex items-center gap-1.5 text-[12px]">
            <span className="w-14 text-muted-foreground">Starts at</span>
            <TimeInput value={start} title="When the ramp starts" onCommit={(t) => applyStreams((d) => updateStreamSpan(d, one.id, (s) => withRamp(s, t)))} />
            <span className="text-[11px] text-muted-foreground">or drag ◆</span>
          </div>
        </>
      )}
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
      <label className="w-14 text-muted-foreground" htmlFor="stream-ramp-end">
        Ends at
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

// ── Start and End ──

/** Typed times: an edge the section shares moves for both, as on Segments. */
function TimesField({ span }: { span: StreamSpan }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const move = (end: 'start' | 'end', t: number) =>
    applyStreams((d) => {
      const other = touchingSpan(d, span.id, end)
      if (!other) return moveStreamEnd(d, span.id, end, t)
      return end === 'end' ? moveSharedEdge(d, span.id, other.id, t) : moveSharedEdge(d, other.id, span.id, t)
    })
  return (
    <div className="flex items-center gap-3 text-[12px]">
      <span className="flex items-center gap-1.5">
        <span className="text-muted-foreground">Start</span>
        <TimeInput value={span.startTime} title="Start" onCommit={(t) => move('start', t)} />
      </span>
      <span className="flex items-center gap-1.5">
        <span className="text-muted-foreground">End</span>
        <TimeInput value={span.endTime} title="End" onCommit={(t) => move('end', t)} />
      </span>
    </div>
  )
}

// ── Ends, Notes, Commentary ──

/** Ends matter only for an end the amber mark flags, or one already left short ("Streams UI Pass"). */
function EndsField({ doc, span }: { doc: StrataDocument; span: StreamSpan }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const guidesOn = useUIStore((s) => s.streamGuides)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const lines = guidesOn ? guideLines(doc, guideIds) : []
  const targets = lines.length ? [...lines, ...streamEnds(doc, span.id)] : moments(doc, span.id)
  const shown = (['start', 'end'] as const).filter(
    (end) => !touchingSpan(doc, span.id, end) && (end === 'start' ? span.startApart || nearMoment(span.startTime, targets) !== null : span.endApart || nearMoment(span.endTime, targets) !== null),
  )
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
