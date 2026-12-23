/**
 * NormalizePanel — Normalize as a mode (lib/normalize.ts; docs/decisions.md
 * "Normalize" and "Where Controls Live"): a strip under a block's tool row, on
 * the selected bars or every bar. It has two doors, Segments' Bars ▾ ›
 * Normalize… and Tempo's Normalize… ("Tools Reach Across Widgets"), and sits
 * under the block it was opened from.
 *
 * Steady makes the bars equal; Smooth fits a curve, with a smoothing scale
 * from light to heavy that starts at the automatic setting. Steady between
 * ramps, for a tempo made in a DAW, is offered only when the bars have a
 * steady stretch and a ramp (rampsOffered), and then opens selected: it fits
 * the bars to their tempo map (lib/tempoMap.ts), steady stretches and ramps
 * each at an even rate, proposed by detectTempoMap. Each corner moves a bar
 * at a time with − and +, a corner between two ramps can go (×), and a
 * ramp's rate switches its shape, percent or BPM a bar (docs/decisions.md,
 * "Steady Between Ramps" and "The Tempo Map"). While it is open,
 * dashed lines on the diagram show where each boundary would go, and the
 * panel says how far they move and how far the marks sit from the result: the
 * scatter, timing inside which can't be told from tapping. Apply moves the
 * bars, or copies them, normalized, to a layer below.
 *
 * Hold: when other layers have lines on some of the run's boundaries, each
 * is offered as a chip. A held layer's lines stay where they are, and the
 * bars between them are evened out (docs/decisions.md, "Normalize Holds
 * Chosen Lines"). None is held until chosen.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { registerKeys } from '@/store/keyRouter'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { autoLogLambda, findFlats, heldIndices, holdBoundaries, normalizePlan, planFrom, rampsOffered, runTimes, LOG_LAMBDA_MAX, LOG_LAMBDA_MIN, type NormalizeMode } from '@/lib/normalize'
import { sharedLines } from '@/lib/linkedBoundaries'
import { detectTempoMap, fitTempoMap, mapText, nearestAllowed, rateText, snapCorners, typedBarSeconds, type MapPiece } from '@/lib/tempoMap'
import { beatsPerBarAt, TEMPO_MOVES_BPM } from '@/lib/tempoLane'
import { segmentSpans } from '@/lib/layers'
import type { Span } from '@/types/strata'

const ms = (s: number) => `${Math.round(s * 1000)} ms`
const moveText = (s: number) => (s >= 1 ? `${s.toFixed(1)} s` : ms(s))

export function NormalizePanel({ spans, onClose }: { spans: Span[]; onClose: () => void }) {
  const doc = useDocumentStore((s) => s.document)
  const normalizeBars = useDocumentStore((s) => s.normalizeBars)
  const setPreview = useUIStore((s) => s.setNormalizePreview)
  const showToast = useUIStore((s) => s.showToast)
  // Keyed on the times themselves: the Inspector hands over a fresh array of
  // spans on every render, and the preview must not be set again for nothing.
  const timesKey = JSON.stringify(runTimes(spans))
  const times = useMemo(() => JSON.parse(timesKey) as number[] | null, [timesKey])
  const auto = useMemo(() => (times ? autoLogLambda(times) : 0), [times])
  const beats = useMemo(() => (doc && times ? beatsPerBarAt(doc)(times[0]) : 4), [doc, times])
  // Steady between ramps: whether to offer it, and the proposed tempo map.
  const flats = useMemo(() => (times ? findFlats(times) : []), [times])
  const offered = useMemo(() => !!times && rampsOffered(times, flats, beats, TEMPO_MOVES_BPM), [times, flats, beats])
  const proposed = useMemo(() => (times && offered ? detectTempoMap(times) : []), [times, offered])
  const [chosen, setMode] = useState<NormalizeMode | null>(null)
  const mode: NormalizeMode = chosen === 'ramps' && !offered ? 'smooth' : (chosen ?? (offered ? 'ramps' : 'smooth'))
  const [movedPieces, setMovedPieces] = useState<MapPiece[] | null>(null)
  const [showMap, setShowMap] = useState(false)
  const firstId = spans[0]?.id
  const layerId = useMemo(
    () => doc?.layers.find((l) => l.type === 'segmentation' && l.data.spans.some((s) => s.id === firstId))?.id ?? null,
    [doc, firstId],
  )
  // Layers sharing some of the run's lines, and the ones chosen to hold.
  const shared = useMemo(() => (doc && layerId && times ? sharedLines(doc, layerId, times) : []), [doc, layerId, times])
  // Corners on another layer ("Tempo-Map Corners on Another Layer"): off (bars) by
  // default; with a layer chosen, corners sit only on the run's boundaries on its lines.
  const cornerLayerId = useUIStore((s) => s.mapCornerLayerId)
  const setCornerLayerId = useUIStore((s) => s.setMapCornerLayerId)
  const cornerLayer = shared.find((h) => h.layerId === cornerLayerId) ?? null
  const allowed = useMemo(() => (times && cornerLayer ? [...heldIndices(times, [cornerLayer.lines])].sort((a, b) => a - b) : null), [times, cornerLayer])
  const snapped = useMemo(() => (allowed ? snapCorners(proposed, allowed) : proposed), [proposed, allowed])
  const pieces = movedPieces ?? snapped
  /** Where a corner may go, between its neighbours' first and last bars: any bar, or only the chosen layer's lines. */
  const cornerTarget = (i: number, at: number): number | null => {
    const lo = pieces[i].from + 2
    const hi = pieces[i + 1].to - 2
    if (allowed) return nearestAllowed(allowed, at, lo, hi)
    return at >= lo && at <= hi ? at : null
  }
  // A corner dragged on the diagram: move it to that bar, each side keeping two bars.
  const cornerMove = useUIStore((s) => s.normalizeCornerMove)
  const [seenMove, setSeenMove] = useState(cornerMove?.n ?? 0)
  if (cornerMove && cornerMove.n !== seenMove) {
    setSeenMove(cornerMove.n)
    const { i } = cornerMove
    const to = pieces[i + 1] ? cornerTarget(i, cornerMove.to) : null
    if (to !== null && to !== pieces[i].to) {
      setMovedPieces(pieces.map((p, j) => (j === i ? { ...p, to } : j === i + 1 ? { ...p, from: to } : p)))
    }
  }
  const [logLambda, setLogLambda] = useState<number | null>(null)
  const [intoNew, setIntoNew] = useState(false)
  const g = logLambda ?? auto
  const map = useMemo(() => (times && mode === 'ramps' && pieces.length ? fitTempoMap(times, pieces, beats) : null), [times, mode, pieces, beats])
  // Layers sharing some of the run's lines, and the ones chosen to hold.
  const [holdIds, setHoldIds] = useState<string[]>([])
  const held = useMemo(
    () => (times ? heldIndices(times, shared.filter((h) => holdIds.includes(h.layerId)).map((h) => h.lines)) : new Set<number>()),
    [times, shared, holdIds],
  )
  const plan = useMemo(
    () =>
      !times ? null : mode === 'ramps' ? (map ? planFrom(times, holdBoundaries(times, map.times, held)) : null) : normalizePlan(times, mode, g, held),
    [times, mode, g, map, held],
  )

  useEffect(() => {
    if (!plan || !layerId) return setPreview(null)
    const n = plan.times.length - 1
    const corners = mode === 'ramps' ? pieces.slice(0, -1).map((p) => plan.times[p.to]).filter((_, i) => i < n) : undefined
    setPreview({ layerId, times: plan.times, corners })
  }, [plan, layerId, setPreview, mode, pieces])
  useEffect(() => () => setPreview(null), [setPreview])
  // A mode is left with Esc, as well as with Apply or Cancel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    return registerKeys('app', onKey)
  }, [onClose])

  const box = 'rounded border border-border px-2 py-0.5 text-xs'
  const strip = 'flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t px-2 py-1.5 text-xs'
  const stripStyle = { borderColor: 'var(--hairline)', background: 'color-mix(in srgb, #d97706 8%, var(--canvas))' }
  if (!times || !plan || !doc) {
    return (
      <div className={strip} style={stripStyle} role="status">
        <span className="text-muted-foreground">Normalize works on bars that follow one another. Select a run of bars without gaps.</span>
        <button className={`${box} ml-auto text-foreground hover:bg-accent`} onClick={onClose}>
          Close
        </button>
      </div>
    )
  }
  const n = times.length - 1
  const meanBar = (times[n] - times[0]) / n
  // A bar's name: its label (the bar number, on a bar layer), else its place in the run.
  const ordered = [...spans].sort((a, b) => a.startTime - b.startTime)
  const barName = (k: number) => ordered[k]?.label?.trim() || String(k + 1)
  /** Move the corner after piece `i` by a bar, each side keeping two bars. */
  const nudge = (i: number, by: number) => {
    // A bar at a time, or, with corners on a layer, to that layer's next line.
    const here = pieces[i].to
    const c = allowed ? (by > 0 ? allowed.find((k) => k > here) : [...allowed].reverse().find((k) => k < here)) : here + by
    if (c === undefined || c - pieces[i].from < 2 || pieces[i + 1].to - c < 2) return
    setMovedPieces(pieces.map((p, j) => (j === i ? { ...p, to: c } : j === i + 1 ? { ...p, from: c } : p)))
  }
  /** Take away the corner between two ramps: one ramp from the first's start to the second's end. */
  const join = (i: number) =>
    setMovedPieces([...pieces.slice(0, i), { from: pieces[i].from, to: pieces[i + 1].to, kind: 'ramp' }, ...pieces.slice(i + 2)])
  /** Switch a ramp's shape: the same percent each bar, or the same BPM. */
  const reshape = (i: number, shape: 'percent' | 'bpm') =>
    setMovedPieces(pieces.map((p, j) => (j === i ? { ...p, shape: shape === 'percent' ? 'bpm' : 'percent' } : p)))
  /** Hold a steady stretch at a typed tempo (bar length in seconds), or, with null, go back to the fitted one. */
  const setTempo = (i: number, barSeconds: number | null) =>
    setMovedPieces(pieces.map((p, j) => (j !== i ? p : barSeconds === null ? { ...p, barSeconds: undefined } : { ...p, barSeconds })))
  const tooFar = mode === 'steady' && plan.maxMove > meanBar / 4
  const short = mode === 'smooth' && n < 3

  return (
    <div className={strip} style={stripStyle} role="group" aria-label={`Normalize ${n} bars`}>
      <span className="font-medium text-foreground">Normalize</span>
      <div className="flex items-center gap-1" role="radiogroup" aria-label="How to normalize">
        {(offered ? (['steady', 'smooth', 'ramps'] as const) : (['steady', 'smooth'] as const)).map((m) => (
          <button
            key={m}
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={`${box} ${mode === m ? 'bg-foreground font-medium text-background' : 'bg-card text-muted-foreground hover:bg-accent'}`}
            title={
              m === 'steady'
                ? 'Make every bar the same length, at one tempo.'
                : m === 'smooth'
                  ? 'Follow a tempo that changes, without the scatter of tapping.'
                  : 'Fit the bars to their tempo map: steady stretches, and ramps each at an even rate, as a DAW tempo track has.'
            }
          >
            {m === 'steady' ? 'Steady' : m === 'smooth' ? 'Smooth' : 'Steady between ramps'}
          </button>
        ))}
      </div>

      {mode === 'smooth' && (
        <label className="flex items-center gap-1.5 text-muted-foreground">
          Light
          <input
            type="range"
            min={LOG_LAMBDA_MIN}
            max={LOG_LAMBDA_MAX}
            step={0.05}
            value={g}
            onChange={(e) => setLogLambda(Number(e.target.value))}
            aria-label="Smoothing, light to heavy"
            className="w-28"
          />
          Heavy
          <button
            type="button"
            disabled={logLambda === null}
            onClick={() => setLogLambda(null)}
            className="text-[11px] font-medium text-foreground underline disabled:no-underline"
            title="Smooth out tapping scatter and keep the music's own changes."
          >
            {logLambda === null ? 'Auto' : 'Back to auto'}
          </button>
        </label>
      )}

      {shared.length > 0 && (
        <div className="flex w-full items-center gap-1" role="group" aria-label="Hold lines">
          <span className="text-muted-foreground">Hold</span>
          {shared.map((h) => {
            const on = holdIds.includes(h.layerId)
            return (
              <button
                key={h.layerId}
                type="button"
                aria-pressed={on}
                onClick={() => setHoldIds(on ? holdIds.filter((id) => id !== h.layerId) : [...holdIds, h.layerId])}
                className={`${box} ${on ? 'bg-foreground font-medium text-background' : 'bg-card text-muted-foreground hover:bg-accent'}`}
                title={`Keep the ${h.count} ${h.count === 1 ? 'boundary' : 'boundaries'} on ${h.label || 'Untitled'} lines where ${h.count === 1 ? 'it is' : 'they are'}, and even out the bars between.`}
              >
                {h.label || 'Untitled'} ({h.count})
              </button>
            )
          })}
        </div>
      )}

      {/* Figures, not a sentence ("Menus Are Names"); the scatter's meaning is on hover. */}
      <span className="min-w-0 text-[11.5px] tabular-nums text-muted-foreground" role="status">
        {short ? (
          'Select three bars or more for Smooth.'
        ) : (
          <>
            {mode === 'steady' && <span className="text-foreground">{((60 * beats) / meanBar).toFixed(1)} BPM · </span>}
            {plan.moved ? `${plan.moved} moved · ≤ ${moveText(plan.maxMove)} · ` : 'Nothing to move'}
            {plan.moved > 0 && (
              <span title="How far your marks sit from the result. Timing closer than this can't be told from tapping." className="cursor-help underline decoration-dotted underline-offset-2">
                ±{ms(plan.scatter)} scatter
              </span>
            )}
          </>
        )}
        {tooFar && <span style={{ color: 'hsl(var(--destructive))' }}> · Steady moves some bars far. Try Smooth.</span>}
      </span>

      {mode === 'ramps' && map && (
        // The tempo map in BPM only, one stretch a line, folded under a summary
        // (docs/decisions.md, "Normalize Reads in BPM").
        <div className="flex w-full flex-col gap-1 text-[11.5px] tabular-nums text-muted-foreground" aria-label="Tempo map">
          <div className="flex flex-wrap items-center gap-x-3">
            <span>
              {[
                [map.segments.filter((x) => x.kind === 'ramp').length, 'ramp'],
                [map.segments.filter((x) => x.kind === 'steady').length, 'steady'],
                [map.segments.filter((x) => x.kind === 'asMarked').length, 'as marked'],
              ]
                .filter(([n]) => n)
                .map(([n, what]) => (what === 'ramp' ? `${n} ramp${n === 1 ? '' : 's'}` : `${n} ${what}`))
                .join(' · ')}
            </span>
            <button type="button" className="font-medium text-foreground underline-offset-2 hover:underline" onClick={() => setShowMap(!showMap)} aria-expanded={showMap}>
              {showMap ? 'Hide the tempo map ▴' : 'Show the tempo map ▾'}
            </button>
            {shared.length > 0 && (
              <label className="flex items-center gap-1" title="Put the map's corners only on another layer's lines, such as phrase boundaries: tempo changes in a DAW track usually land there.">
                Corners on
                <select
                  className="rounded border border-border bg-card px-1 py-0.5 text-[11.5px] text-foreground"
                  value={cornerLayer?.layerId ?? ''}
                  onChange={(e) => {
                    setCornerLayerId(e.target.value || null)
                    setMovedPieces(null)
                  }}
                  aria-label="Corners on"
                >
                  <option value="">any bar</option>
                  {shared.map((h) => (
                    <option key={h.layerId} value={h.layerId}>
                      {h.label || 'Untitled'} lines
                    </option>
                  ))}
                </select>
              </label>
            )}
            {movedPieces && (
              <button type="button" onClick={() => setMovedPieces(null)} className="text-[11px] font-medium text-foreground underline">
                Back to proposed
              </button>
            )}
          </div>
          {showMap && (
            <ol className="flex flex-col gap-0.5">
              {map.segments.map((seg, i) => {
                const last = i === map.segments.length - 1
                const next = map.segments[i + 1]
                const movable = !last && seg.kind !== 'asMarked' && next?.kind !== 'asMarked'
                return (
                  <li key={`${seg.from}-${seg.kind}`} className="flex flex-wrap items-center gap-x-2">
                    <span className="w-24 shrink-0">{seg.to - seg.from === 1 ? `Bar ${barName(seg.from)}` : `Bars ${barName(seg.from)}–${barName(seg.to - 1)}`}</span>
                    <span className="w-14 shrink-0">{seg.kind === 'ramp' ? 'ramp' : seg.kind === 'steady' ? 'steady' : ''}</span>
                    {seg.kind === 'steady' ? (
                      <SteadyTempo
                        text={mapText(seg)}
                        bpm={seg.startBpm}
                        typed={!!seg.barSeconds}
                        beats={beats}
                        onSet={(sec) => setTempo(i, sec)}
                      />
                    ) : (
                      <span className="min-w-28 font-medium text-foreground">{mapText(seg)}</span>
                    )}
                    {seg.kind === 'ramp' && (
                      <button
                        type="button"
                        onClick={() => reshape(i, seg.shape ?? 'percent')}
                        className="rounded px-1 text-[11px] hover:bg-accent"
                        title={`Its curve changes ${rateText(seg)}. Click for the same ${seg.shape === 'percent' ? 'BPM' : 'percentage'} each bar instead.`}
                      >
                        curve: {seg.shape === 'percent' ? 'even %' : 'even BPM'}
                      </button>
                    )}
                    {movable && <Corner name={barName(seg.to - 1)} label={`Stretch ends at bar ${barName(seg.to - 1)}`} onStep={(by) => nudge(i, by)} />}
                    {seg.kind === 'ramp' && next?.kind === 'ramp' && (
                      <button type="button" onClick={() => join(i)} className="rounded px-1 text-[11px] hover:bg-accent" title="Make this ramp and the next one ramp">
                        join with next
                      </button>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      )}

      <div className="ml-auto flex items-center gap-2">
        <label className="flex cursor-pointer items-center gap-1 text-muted-foreground" title="Keep these bars as you marked them. The normalized bars go on a new layer below.">
          <input type="checkbox" checked={intoNew} onChange={(e) => setIntoNew(e.target.checked)} />
          New layer
        </label>
        <button className={`${box} bg-card text-foreground hover:bg-accent`} onClick={onClose}>
          Cancel
        </button>
        <button
          className={`${box} border-foreground bg-foreground text-background hover:opacity-90 disabled:opacity-50`}
          disabled={short || !plan.moved}
          onClick={() => {
            normalizeBars(spans.map((s) => s.id), mode, g, intoNew, mode === 'ramps' ? pieces : undefined, holdIds)
            showToast(`Normalized ${n} bars${intoNew ? ' into a new layer' : ''}`)
            onClose()
          }}
        >
          Apply to {n} bars
        </button>
      </div>
    </div>
  )
}

/** Where a stretch ends: its last bar, with − and + to move the corner a bar earlier or later. */
function Corner({ name, label, onStep }: { name: string; label: string; onStep: (by: number) => void }) {
  const step = 'h-5 w-5 rounded border border-border bg-card text-foreground hover:bg-accent'
  return (
    <span className="flex items-center gap-0.5" role="group" aria-label={label}>
      <button type="button" className={step} onClick={() => onStep(-1)} aria-label="A bar earlier">
        −
      </button>
      <span className="min-w-[2ch] text-center text-foreground">ends at bar {name}</span>
      <button type="button" className={step} onClick={() => onStep(1)} aria-label="A bar later">
        +
      </button>
    </span>
  )
}

/**
 * A steady stretch's tempo in the map: click it to type one (Enter sets it, Esc
 * leaves it). A typed tempo is marked "yours", with "fitted" to go back to the
 * tempo fitted from the marks (docs/decisions.md, "Four Default Calls").
 */
function SteadyTempo({ text, bpm, typed, beats, onSet }: { text: string; bpm: number; typed: boolean; beats: number; onSet: (barSeconds: number | null) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  if (draft !== null) {
    const commit = () => {
      const sec = typedBarSeconds(draft, beats)
      if (sec !== null) onSet(sec)
      setDraft(null)
    }
    return (
      <input
        autoFocus
        aria-label="Steady tempo (BPM)"
        inputMode="decimal"
        className="h-5 w-28 rounded border border-border bg-card px-1 text-[11.5px] tabular-nums text-foreground"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={commit}
        onKeyDown={(e) => {
          // Kept from the app's keys: Esc here leaves the field, not Normalize.
          e.stopPropagation()
          if (e.key === 'Enter') commit()
          else if (e.key === 'Escape') setDraft(null)
        }}
      />
    )
  }
  return (
    <span className="flex min-w-28 items-center gap-1">
      <button
        type="button"
        className="rounded font-medium text-foreground underline decoration-dotted underline-offset-2 hover:bg-accent"
        title="Type this stretch's tempo. The fit holds it, and the ramps either side meet it."
        onClick={() => setDraft(String(+bpm.toFixed(2)))}
      >
        {text}
      </button>
      {typed && (
        <>
          <span className="text-[11px]">yours</span>
          <button type="button" className="rounded px-1 text-[11px] hover:bg-accent" title="Go back to the tempo fitted from your marks" onClick={() => onSet(null)}>
            fitted
          </button>
        </>
      )}
    </span>
  )
}

/**
 * Normalize's mode, while it is open (uiStore.normalizing), under the block it
 * was opened from. It stays there when another block is clicked, so a corner
 * dragged on the diagram doesn't close it.
 */
export function NormalizeMode({ block }: { block: 'segmentation' | 'tempo' }) {
  const ids = useUIStore((s) => (s.normalizingIn === block ? s.normalizing : null))
  const setNormalizing = useUIStore((s) => s.setNormalizing)
  const doc = useDocumentStore((s) => s.document)
  const onClose = useCallback(() => setNormalizing(null), [setNormalizing])
  if (!ids || !doc) return null
  const spans = doc.layers.flatMap((l) => segmentSpans(l).filter((s) => ids.includes(s.id)))
  return <NormalizePanel spans={spans} onClose={onClose} />
}
