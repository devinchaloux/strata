/**
 * QuickEntryBar — quick entry for the selected spans, right on the diagram.
 *
 * Floats just above the diagram, in line with the selection, and offers one
 * thing at a time on number keys, chosen by the Quick pick menu in the
 * diagram's top bar (uiStore.quickEntry):
 *   - Type: the layer's own types, then its library's (chosen here, saved as
 *     Layer.library, or guessed); on a lettered layer its letters and the next
 *     one, the current type marked, so a typed span can change type in one
 *     click. "/" or More… opens the full Type list. With nothing to offer yet (a new
 *     file, no library), it shows the library chooser and More… alone.
 *     On the bar layer, whose spans are bars and have no use for section
 *     types, it offers counts instead: 1–8 set the hypermeter, "=" elides one
 *     counted bar (4=1, counting on after it), None clears it; More… opens
 *     the Inspector's Hypermeter field (docs/decisions.md, "UI Review: the
 *     Layer Menu Folds, Quick Pick Counts Bars").
 *   - Shape: drawn, in groups: the whole shape (1–3) and the line, solid or
 *     dashed (4–5), on number keys; then each end on its own, by click.
 *   - Fill: the layer default and eight muted colors (lib/palette.ts). A
 *     lettered selection first offers its whole family (every A, A′, A″ in
 *     the layer), selected in one click so the next fill reaches them all.
 *   Shape and Fill end with More…, which opens the Inspector's Shape & color
 *   section and scrolls to it (with the Fill picker open, for fills), as
 *   Type's opens the Type list.
 * Picking applies to every selected span in one undo step, with labels
 * following a new type as in the Inspector (store/typeActions.ts).
 * docs/decisions.md, "Quick Entry".
 *
 * It appears only when asked: selecting spans shows nothing, and Q or a
 * number key brings it up for that selection (a number key still applies its
 * option too). A new selection, or leaving Segments, puts it away again; the menu's choice of
 * types, shapes or fills stays set (docs/decisions.md, "Four Default Calls").
 *
 * Rendered into document.body so the diagram's clipping never cuts it off,
 * kept inside the window, and stops its clicks from reaching the diagram
 * (whose click clears the selection: React events bubble through portals).
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { registerKeys, SEGMENTS_KEYS } from '@/store/keyRouter'
import { createPortal } from 'react-dom'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { newGestureKey, withHistoryGroup } from '@/store/history'
import { applySpanType } from '@/store/typeActions'
import { segmentSpans } from '@/lib/layers'
import { capFromBoundaryType, shapeTopY, layerBodyHeight, stripHeight } from '@/lib/segmentShape'
import { quickTypes } from '@/lib/typeSuggestions'
import { hypermeterText } from '@/lib/hypermeter'
import { libraryChoices, letterFamily, familyLabels } from '@/lib/vocabulary'
import { isInputFocused } from '@/lib/youtube'
import type { Layer, Span } from '@/types/strata'
import { CAP_ICONS, WHOLE_ICONS } from '@/lib/capIcons'
import { QUICK_FILLS, safeFill } from '@/lib/palette'
import { FILL_PATTERNS } from '@/lib/patterns'
import { PatternSwatch } from '@/components/PatternPicker'

const BAR_H = 36
const MAX_TYPES = 8
/** Counts Quick pick offers on the bar layer: 1 to this, on number keys. */
const MAX_COUNT = 8
const EDGE = 8 // keep this far inside the window

type Option = {
  key: string
  label: string
  title?: string
  swatch?: string
  /** A picture instead of (or beside) the label: the Shapes options. */
  icon?: React.ReactNode
  /** Shapes are shown in groups (Whole, Line, Start, End). */
  group?: string
  /** The key that picks it: a number (types and fills number every option in order), or "=" (Elide). */
  hotkey?: number | '='
  isNew?: boolean
  on?: boolean
  apply: () => void
}

/** A bracket picture for the Shapes options; `dashed` draws the line dashed. */
function ShapeIcon({ d, n, bx, dashed }: { d: string; n?: string; bx?: number; dashed?: boolean }) {
  return (
    <svg width="30" height="17" viewBox="0 0 40 22" aria-hidden>
      {bx != null && <line x1={bx} y1={0} x2={bx} y2={22} stroke="var(--hairline)" strokeDasharray="2 2" />}
      {n && <path d={n} fill="none" stroke="var(--ink-muted)" strokeWidth={1.5} strokeLinejoin="round" />}
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeDasharray={dashed ? '5 3' : undefined}
      />
    </svg>
  )
}

/** One value shared by every selected span, else null (mixed). */
function shared<T>(spans: Span[], get: (s: Span) => T): T | null {
  const first = get(spans[0])
  return spans.every((s) => get(s) === first) ? first : null
}


export function QuickEntryBar({
  containerRef,
  layers,
  pps,
  scrollOffset,
}: {
  containerRef: React.RefObject<HTMLDivElement>
  layers: Layer[]
  pps: number
  scrollOffset: number
}) {
  const doc = useDocumentStore((s) => s.document)
  const updateLayer = useDocumentStore((s) => s.updateLayer)
  const selected = useUIStore((s) => s.selectedSpanIds)
  const mode = useUIStore((s) => s.quickEntry)
  // Quick pick belongs to Segments. Leaving Segments puts it away; asked for
  // again from Streams, on a Segments selection, it comes up there too
  // (docs/decisions.md, "Tools Reach Across Widgets").
  const segmentsActive = useUIStore((s) => SEGMENTS_KEYS.includes(s.activeWidget))
  // Swatches as the diagram draws them (the colour-blind safe switch).
  const colorblindSafe = useUIStore((s) => s.colorblindSafe)
  const shown = useCallback((c: string) => (colorblindSafe ? safeFill(c) : c), [colorblindSafe])
  const requestTypePicker = useUIStore((s) => s.requestTypePicker)
  const requestFillPicker = useUIStore((s) => s.requestFillPicker)
  const openInspectorSection = useUIStore((s) => s.openInspectorSection)
  const barRef = useRef<HTMLDivElement>(null)
  // The selection the bar was asked up for (Q or a number key); any other
  // selection leaves it hidden.
  const [summonedFor, setSummonedFor] = useState<string | null>(null)
  const selectionKey = selected.join(' ')
  // Leaving Segments puts it away: it waits to be asked again.
  const [wasActive, setWasActive] = useState(segmentsActive)
  if (wasActive !== segmentsActive) {
    setWasActive(segmentsActive)
    if (!segmentsActive) setSummonedFor(null)
  }

  // The selection, if it all sits in one visible layer.
  const target = useMemo(() => {
    if (!selected.length) return null
    const idx = layers.findIndex((l) => segmentSpans(l).some((s) => s.id === selected[0]))
    if (idx < 0 || !layers[idx].visibility) return null
    const spans = segmentSpans(layers[idx]).filter((s) => selected.includes(s.id))
    if (spans.length !== selected.length) return null
    return {
      layer: layers[idx],
      idx,
      spans,
      start: Math.min(...spans.map((s) => s.startTime)),
      end: Math.max(...spans.map((s) => s.endTime)),
      current: spans.every((s) => s.type === spans[0].type) ? spans[0].type ?? null : null,
    }
  }, [selected, layers])

  // On the bar layer, Type offers counts (see the header).
  const counting = mode === 'type' && target?.layer.role === 'bars'
  // More… (or "/"): the full list in the Inspector for whatever this offers;
  // for counts, its Hypermeter field.
  const more = useCallback(() => {
    if (counting) openInspectorSection('describe')
    else if (mode === 'type') requestTypePicker()
    else if (mode === 'fill') requestFillPicker()
    else openInspectorSection('shape')
  }, [counting, mode, requestTypePicker, requestFillPicker, openInspectorSection])

  const options: Option[] = useMemo(() => {
    if (!doc || !target || mode === 'off') return []
    const ids = target.spans.map((s) => s.id)
    const updateSpans = useDocumentStore.getState().updateSpans
    if (counting) {
      // The bar layer: counts, not section types.
      const current = shared(target.spans, (s) => hypermeterText(s.hypermeter))
      const one = target.spans.length === 1 ? target.spans[0] : null
      const counts: Option[] = Array.from({ length: MAX_COUNT }, (_, k) => ({
        key: `count-${k + 1}`,
        hotkey: k + 1,
        label: String(k + 1),
        title: `Count ${k + 1}`,
        on: current === String(k + 1),
        apply: () => updateSpans(ids, { hypermeter: { count: k + 1 } }),
      }))
      const elide: Option[] = one?.hypermeter
        ? [
            {
              key: 'elide',
              hotkey: '=',
              label: '=1',
              title: 'End one group and start the next on this bar (4=1).',
              on: one.hypermeter.becomes != null,
              apply: () => useDocumentStore.getState().elideSpan(target.layer.id, one.id, useUIStore.getState().barGroup),
            },
          ]
        : []
      const clear: Option = { key: 'clear', label: 'None', title: 'No hypermeter', on: current === '', apply: () => updateSpans(ids, { hypermeter: null }) }
      return [...counts, ...elide, clear]
    }
    if (mode === 'type') {
      return quickTypes(doc, target.layer.id, MAX_TYPES).map((o, i) => ({
        key: o.term.id,
        hotkey: i + 1,
        label: o.isNew ? `+ ${o.term.label}` : o.term.label,
        title: o.term.definition ?? (o.isNew ? 'The next letter' : o.term.name),
        isNew: o.isNew,
        on: o.term.id === target.current,
        apply: () => applySpanType(ids, o.term, o.isNew ? { id: o.term.id, label: o.term.label, kind: 'span' } : undefined),
      }))
    }
    if (mode === 'shape') {
      // Whole shape and line on number keys (1–3, 4–5); each end by click.
      const update = (patch: (s: Span) => Partial<Span>) => () =>
        withHistoryGroup(newGestureKey('quick-shape'), () => {
          for (const s of target.spans) useDocumentStore.getState().updateSpan(target.layer.id, s.id, patch(s))
        })
      const startCap = shared(target.spans, (s) => s.startCap ?? capFromBoundaryType(s.startBoundaryType))
      const endCap = shared(target.spans, (s) => s.endCap ?? capFromBoundaryType(s.endBoundaryType))
      const dashed = shared(target.spans, (s) => s.lineStyle === 'dashed')
      const whole: Option[] = WHOLE_ICONS.map((o, i) => ({
        key: `whole-${o.cap}`,
        label: o.name,
        title: `${o.name}, both ends`,
        group: 'Whole',
        hotkey: i + 1,
        icon: <ShapeIcon d={o.d} />,
        on: startCap === o.cap && endCap === o.cap,
        apply: update(() => ({ startCap: o.cap, endCap: o.cap })),
      }))
      const square = WHOLE_ICONS.find((o) => o.cap === 'square')!.d
      const line: Option[] = [
        { key: 'solid', label: 'Solid', title: 'Solid line', group: 'Line', hotkey: 4, icon: <ShapeIcon d={square} />, on: dashed === false, apply: update(() => ({ lineStyle: undefined })) },
        { key: 'dashed', label: 'Dashed', title: 'Dashed line', group: 'Line', hotkey: 5, icon: <ShapeIcon d={square} dashed />, on: dashed === true, apply: update(() => ({ lineStyle: 'dashed' })) },
      ]
      const ends = (side: 'start' | 'end'): Option[] =>
        CAP_ICONS[side].map((o) => ({
          key: `${side}-${o.cap}`,
          label: o.name,
          title: `${o.name} ${side}`,
          group: side === 'start' ? 'Start' : 'End',
          icon: <ShapeIcon d={o.d} n={o.n} bx={o.bx} />,
          on: (side === 'start' ? startCap : endCap) === o.cap,
          apply: update(() => (side === 'start' ? { startCap: o.cap } : { endCap: o.cap })),
        }))
      return [...whole, ...line, ...ends('start'), ...ends('end')]
    }
    // A lettered selection can reach its whole family first: every A, A′ and
    // A″ in the layer, so the next fill colors them all in one step.
    const letter = letterFamily(target.spans[0])
    const family =
      letter && target.spans.every((s) => letterFamily(s) === letter)
        ? segmentSpans(target.layer).filter((s) => letterFamily(s) === letter)
        : []
    const selectFamily: Option[] =
      family.length > target.spans.length
        ? [
            {
              key: 'family',
              label: `Every ${familyLabels(family)} (${family.length})`,
              title: `Select every ${familyLabels(family)} span in this layer, then pick a fill for them all`,
              apply: () => {
                // The bar stays up for the family it just selected.
                const familyIds = family.map((s) => s.id)
                useUIStore.getState().setSelection(familyIds, target.spans[0].id)
                setSummonedFor(useUIStore.getState().selectedSpanIds.join(' '))
              },
            },
          ]
        : []
    return [
      ...selectFamily,
      { key: 'default', label: 'Layer default', hotkey: 1, swatch: target.layer.fillColorDefault, apply: () => updateSpans(ids, { fillColor: null }) },
      ...QUICK_FILLS.map((c, i) => ({ key: c, label: '', title: c, hotkey: i + 2, swatch: c, apply: () => updateSpans(ids, { fillColor: c }) })),
      // Patterns after the colours, by click (the colours have every number key).
      ...[{ id: undefined, name: 'No pattern' }, ...FILL_PATTERNS].map((pt) => ({
        key: `pattern-${pt.id ?? 'none'}`,
        label: pt.name,
        group: 'Pattern',
        icon: <PatternSwatch pattern={pt.id} fill={shown(target.spans[0].fillColor ?? target.layer.fillColorDefault)} />,
        on: target.spans.every((s) => s.fillPattern === pt.id),
        apply: () => updateSpans(ids, { fillPattern: pt.id }),
      })),
    ]
  }, [doc, target, mode, shown, counting])

  // Types show even with nothing to offer yet (a new file, no library chosen):
  // the bar is where the library is chosen, and More… opens every type.
  const available = !!target && (options.length > 0 || mode === 'type')
  const showing = available && summonedFor === selectionKey

  // Q brings the bar up (and puts it away); 1–9 and "=" pick, bringing it up
  // too; "/" opens the full list while it shows. Only while no field has the
  // keyboard.
  useEffect(() => {
    if (!available) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || isInputFocused() || document.activeElement instanceof HTMLSelectElement) return
      if ((e.key === 'q' || e.key === 'Q') && !e.shiftKey) {
        e.preventDefault()
        setSummonedFor(showing ? null : selectionKey)
        return
      }
      const picked = /^[1-9]$/.test(e.key) ? options.find((o) => o.hotkey === Number(e.key)) : e.key === '=' ? options.find((o) => o.hotkey === '=') : undefined
      if (picked) {
        e.preventDefault()
        picked.apply()
        setSummonedFor(useUIStore.getState().selectedSpanIds.join(' '))
      } else if (e.key === '/' && showing) {
        e.preventDefault()
        more()
      }
    }
    return registerKeys(SEGMENTS_KEYS, onKeyDown)
  }, [available, showing, selectionKey, options, more])

  // Where the container sits on screen, and the bar's own width (to keep it
  // inside the window); refreshed on scroll and resize.
  const [box, setBox] = useState<DOMRect | null>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el || !target) return
    const update = () => setBox(el.getBoundingClientRect())
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [containerRef, target, pps, scrollOffset])
  useLayoutEffect(() => {
    if (barRef.current) setWidth(barRef.current.offsetWidth)
  }, [options, box, showing])

  if (!target || !box || !showing) return null

  // Just above the diagram, centred on the selection but kept inside the
  // window, and from the diagram's right edge leftwards: past it is the
  // Inspector, which a wide bar (Shapes) used to cover for right-hand spans.
  // Below the selected layer if there's no room above.
  const mid = box.left + ((target.start + target.end) / 2) * pps - scrollOffset
  const half = width / 2
  const right = Math.min(window.innerWidth, box.right) - EDGE
  const left = Math.max(EDGE + half, Math.min(mid, right - half))
  // Above everything the diagram stacks (the widget strip and every block's
  // top bar, marked data-diagram-top), so it covers no block's name or tools.
  const tops = [...document.querySelectorAll('[data-diagram-top]')]
    .map((n) => n.getBoundingClientRect())
    .filter((r) => r.height > 0)
    .map((r) => r.top)
  const above = Math.min(box.top, ...tops) - BAR_H - 6
  const top = above > EDGE ? above : box.top + shapeTopY(layers, target.idx) + layerBodyHeight(target.layer) + stripHeight(target.layer) + 6
  const stop = (e: React.SyntheticEvent) => e.stopPropagation()

  return createPortal(
    <div
      ref={barRef}
      data-keeps-selection
      role="toolbar"
      aria-label="Quick pick"
      onPointerDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      style={{ position: 'fixed', top, left, transform: 'translateX(-50%)', height: BAR_H, zIndex: 40 }}
      className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-card px-1.5 shadow-md"
    >
      {mode === 'type' && !counting && <span className="pl-1 text-[11px] text-muted-foreground">Types</span>}
      {mode === 'type' && !counting && (
        <select
          aria-label="Library for this layer"
          title="Where this layer's quick types come from"
          className="h-7 max-w-36 rounded-md border border-border bg-muted px-1 text-xs text-foreground"
          value={target.layer.library ?? ''}
          onChange={(e) => {
            updateLayer(target.layer.id, { library: e.target.value || null })
            e.currentTarget.blur()
          }}
        >
          <option value="">{options.length ? 'Guessed' : 'Library'}</option>
          {libraryChoices(target.layer.library).map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
      )}
      {options.map((o, i) => (
        <span key={o.key} className="flex items-center gap-1">
          {/* A group's label, before its first option (Shapes). */}
          {o.group && o.group !== options[i - 1]?.group && (
            <span className={`text-[11px] text-muted-foreground ${i > 0 ? 'ml-1.5 border-l border-border pl-2' : 'pl-0.5'}`}>{o.group}</span>
          )}
          <button
            type="button"
            onClick={o.apply}
            title={o.title ?? o.label}
            aria-label={o.label || o.title}
            aria-pressed={o.on}
            className={`flex h-7 items-center gap-1.5 rounded-md border hover:bg-accent ${o.icon ? 'px-1' : 'px-2'} text-[13px] ${
              o.isNew ? 'border-dashed border-muted-foreground text-muted-foreground' : o.on ? 'border-foreground font-medium text-foreground' : 'border-border text-foreground'
            }`}
          >
            {/* A count is its own key ("3", "=1"), so it needs no key beside it. */}
            {o.hotkey != null && !counting && <kbd className="font-sans text-[11px] text-muted-foreground">{o.hotkey}</kbd>}
            {o.swatch && <span className="h-4 w-4 rounded border border-border" style={{ background: shown(o.swatch) }} aria-hidden />}
            {o.icon ?? o.label}
          </button>
        </span>
      ))}
      {mode !== 'off' && (
        <button
          type="button"
          onClick={more}
          title={mode === 'type' ? (counting ? 'The hypermeter field, in the Inspector' : 'Every type, with search') : mode === 'fill' ? 'Every color' : 'Every shape setting, in the Inspector'}
          className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          More… <kbd className="font-sans text-[11px]">/</kbd>
        </button>
      )}
    </div>,
    document.body,
  )
}
