/**
 * StreamSpanPanel — the Inspector's content for a selected stream span
 * (widgets/streams.md §5): its label, its keyframes (time, prominence, depth,
 * ramp; values are set at the playhead with the keys or the tool row, so here
 * they are a list, with only Ramp and Remove to change), whether an end was left short on purpose, a working note, and its
 * commentary, written in the one commentary editor above the diagram as a
 * Segments span's is ("One Commentary Editor").
 */
import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { inputClass } from '@/components/Field'
import { analysisLayers } from '@/lib/layers'
import { slugsInUse } from '@/lib/slug'
import { formatClock } from '@/lib/youtube'
import { DEPTH_SHOWN, blockSteps, fromStep, findStreamSpan, moments, nearMoment, labelStreamSpan, normalizeKeyframes, stepName, toStep, updateStreamSpan } from '@/lib/streams'
import { blockForSpan } from '@/widgets/written-analysis/commentary'
import { guideLines, setValueWhole, streamEnds } from '@/lib/streamPaint'

export function StreamSpanPanel({ spanId }: { spanId: string }) {
  const doc = useDocumentStore((s) => s.document)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const guidesOn = useUIStore((s) => s.streamGuides)
  const guideIds = useUIStore((s) => s.streamGuideLayerIds)
  const [notesOpen, setNotesOpen] = useState<string | null>(null)
  if (!doc) return null
  const hit = findStreamSpan(doc, spanId)
  if (!hit) return <p className="p-3 text-xs text-muted-foreground">This span is gone.</p>
  const { layer, span } = hit
  const steps = blockSteps(doc)
  const keys = normalizeKeyframes(span)
  const commentary = blockForSpan(doc, span.id)?.text ?? ''
  const edit = (fn: Parameters<typeof updateStreamSpan>[2]) => applyStreams((d) => updateStreamSpan(d, span.id, fn))
  // The same lines the canvas's amber marks measure against.
  const targets = guidesOn && guideLines(doc, guideIds).length ? [...guideLines(doc, guideIds), ...streamEnds(doc, span.id)] : moments(doc, span.id)
  const endsShown = (['start', 'end'] as const).filter((end) =>
    end === 'start' ? span.startApart || nearMoment(span.startTime, targets) !== null : span.endApart || nearMoment(span.endTime, targets) !== null,
  )
  return (
    <div className="flex flex-col gap-3 p-3 text-[13px]">
      <p className="text-xs text-muted-foreground">
        {layer.label} · {formatClock(span.startTime)}–{formatClock(span.endTime)}
      </p>

      <label className="flex flex-col gap-1" htmlFor={`stream-span-label-${span.id}`}>
        <span className="text-[12px] font-medium text-muted-foreground">Label</span>
        <input
          id={`stream-span-label-${span.id}`}
          className={inputClass}
          defaultValue={span.label ?? ''}
          placeholder="Optional, as “Riser into drop 1”"
          onBlur={(e) => {
            if ((e.target.value.trim() || null) === (span.label ?? null)) return
            applyStreams((d) => labelStreamSpan(d, span.id, e.target.value, slugsInUse(d, new Set([span.id]))))
          }}
        />
        {span.slug && <span className="text-[11px] text-muted-foreground">Link from commentary: [[{span.slug}]]</span>}
      </label>

      <div className="flex flex-col gap-1">
        <span className="text-[12px] font-medium text-muted-foreground">How it sounds</span>
        {/* The whole span at one step in one click, however many changes it holds. */}
        <span className="text-[11px] text-muted-foreground">Whole span</span>
        <div className="flex gap-1" role="group" aria-label="Prominence for the whole span">
          {Array.from({ length: steps.prominence }, (_, i) => {
            const on = keys.length === 1 && toStep(keys[0].prominence, steps.prominence) === i
            return (
              <button
                key={i}
                type="button"
                aria-pressed={on}
                className={`flex-1 rounded border px-1 py-0.5 text-[11px] ${on ? 'border-foreground bg-accent' : 'border-border hover:bg-accent'}`}
                onClick={() => edit((s) => setValueWhole(s, { prominence: fromStep(i, steps.prominence) }))}
              >
                {stepName('prominence', i, steps.prominence)}
              </button>
            )
          })}
        </div>
        <table className="w-full text-[12px]">
          <thead>
            <tr className="text-left text-[11px] text-muted-foreground">
              <th className="font-normal">At</th>
              <th className="font-normal">Prominence</th>
              {DEPTH_SHOWN && <th className="font-normal">Depth</th>}
              <th className="font-normal" title="Ramp to the next">Ramp</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {keys.map((k, i) => (
              <tr key={`${k.time}-${i}`}>
                <td className="tabular-nums">{formatClock(k.time)}</td>
                <td>{stepName('prominence', toStep(k.prominence, steps.prominence), steps.prominence)}</td>
                {DEPTH_SHOWN && <td>{stepName('depth', toStep(k.depth, steps.depth), steps.depth)}</td>}
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Ramp from keyframe ${i + 1}`}
                    disabled={i === keys.length - 1}
                    checked={!!k.ramp}
                    onChange={(e) => edit((s) => ({ ...s, keyframes: normalizeKeyframes(s).map((x, j) => (j === i ? { ...x, ramp: e.target.checked } : x)) }))}
                  />
                </td>
                <td>
                  {i > 0 && (
                    <button
                      type="button"
                      className="rounded p-0.5 text-muted-foreground hover:bg-accent"
                      aria-label={`Remove keyframe ${i + 1}`}
                      onClick={() => edit((s) => ({ ...s, keyframes: normalizeKeyframes(s).filter((_, j) => j !== i) }))}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <span className="text-[11px] text-muted-foreground">{DEPTH_SHOWN ? 'Paint a section, or press ↑ / ↓ at the playhead (Shift for depth).' : 'Paint a section, or press ↑ / ↓ at the playhead.'}</span>
      </div>

      {/* Ends matter only for an end the amber mark flags, or one already left short ("Streams UI Pass"). */}
      {endsShown.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted-foreground">Ends</span>
          {endsShown.map((end) => (
            <label key={end} className="flex items-center gap-1.5 text-[12px]" htmlFor={`apart-${end}-${span.id}`}>
              <input
                id={`apart-${end}-${span.id}`}
                type="checkbox"
                checked={!!(end === 'start' ? span.startApart : span.endApart)}
                onChange={(e) => edit((s) => ({ ...s, [end === 'start' ? 'startApart' : 'endApart']: e.target.checked || undefined }))}
              />
              {end === 'start' ? 'Starts short of a moment on purpose' : 'Ends short of a moment on purpose'}
            </label>
          ))}
        </div>
      )}

      {/* Notes fold behind one line until there is a note ("Streams UI Pass"). */}
      {span.notes || notesOpen === span.id ? (
        <label className="flex flex-col gap-1" htmlFor={`stream-span-notes-${span.id}`}>
          <span className="text-[12px] font-medium text-muted-foreground">Notes</span>
          <textarea
            id={`stream-span-notes-${span.id}`}
            className={`${inputClass} resize-y`}
            rows={2}
            autoFocus={!span.notes}
            defaultValue={span.notes ?? ''}
            onBlur={(e) => (e.target.value || null) !== (span.notes ?? null) && edit((s) => ({ ...s, notes: e.target.value || null }))}
          />
        </label>
      ) : (
        <button type="button" className="self-start text-[12px] text-muted-foreground underline-offset-2 hover:underline" onClick={() => setNotesOpen(span.id)}>
          Add a note
        </button>
      )}

      <div>
        <p className="mb-1 text-[12px] font-medium text-muted-foreground">Commentary</p>
        {commentary.trim() && <p className="mb-1.5 line-clamp-3 whitespace-pre-line rounded border border-border bg-muted/40 px-2 py-1.5">{commentary}</p>}
        <button
          type="button"
          className="rounded border border-border px-2 py-1 text-xs hover:bg-accent"
          onClick={() => {
            const { document: d, updateLayer } = useDocumentStore.getState()
            for (const l of d ? analysisLayers(d) : []) if (!l.visibility) updateLayer(l.id, { visibility: true })
            useUIStore.getState().setCommentaryEdit({ key: `span:${span.id}`, at: (span.startTime + span.endTime) / 2 })
          }}
        >
          {commentary.trim() ? 'Edit in the commentary editor' : 'Write commentary'}
        </button>
      </div>
    </div>
  )
}
