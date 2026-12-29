/**
 * StreamsBlock — the Streams widget's block (widgets/streams.md;
 * docs/decisions.md, "Streams Is a Chart You Fill In"): a framed card on the
 * shared timeline, one row per stream, grouped when the analyst groups them.
 *
 * Top to bottom it shows the name bar, the columns' headings
 * (./ChartHeader.tsx), the streams, and a last row that adds one. The streams
 * are a column of names here (grip, name, ⋯) and the canvas
 * (./StreamsCanvas.tsx), where the pointer gestures live. The keys are in
 * ./keys.ts, what everything does to the selection in ./actions.ts, and the
 * Inspector's content in ./StreamPanel.tsx.
 */
import { useEffect, useState, type ReactNode } from 'react'
import { BlockBar } from '@/components/workArea/BlockBar'
import { startsEditing } from '@/lib/startsEditing'
import { MOD } from '@/lib/platform'
import { ChevronDown, ChevronRight, GripVertical, MoreHorizontal, Plus, X } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { formatClock } from '@/lib/youtube'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { inputClass } from '@/components/Field'
import { EditingTag } from '@/components/EditingTag'
import { PreviewTag } from '@/components/PreviewTag'
import { RemoveWarning } from '@/components/RemoveWarning'
import { TOOL_NOTE } from '@/lib/toolRow'
import {
  addStream,
  blockSteps,
  clampSteps,
  DEPTH_SHOWN,
  losesData,
  moveGroupBefore,
  moveStreamBeside,
  moveStreamToGroup,
  removalCost,
  removeGroup,
  removeStream,
  renameStreamTerm,
  setStreamsBlock,
  setStreamType,
  streamColor,
  streamGroups,
  streamTerm,
  updateGroup,
  updateStream,
  addGroup,
} from '@/lib/streams'
import { sectionAt } from '@/lib/streamSections'
import { beatsOf, cellOf, columnLayers, type Columns } from '@/lib/streamChart'
import { sectionsCrossed } from '@/lib/streamBlock'
import { groupByFamily } from '@/lib/streamGroups'
import { withOwnTerm } from '@/lib/streamVocab'
import { keysToChart, selectBoxes, toggleBox } from './actions'
import { useColumns } from './view'
import { ChartHeader } from './ChartHeader'
import { StreamsCanvas } from './StreamsCanvas'
import { StreamTermPicker } from './StreamTermPicker'
import { STREAM_ADD_H, STREAM_GROUP_H, STREAM_ROW_H, groupHeight, streamsLayout, type StreamsRow } from './theme'
import type { StrataDocument, StreamsLayer } from '@/types/strata'

/** The Group list's last row, which asks for a new group's name. */
const NEW_GROUP = '__new-group__'

export function StreamsBlock({ headerWidth, reading, controls }: { headerWidth: number; reading: boolean; controls?: ReactNode }) {
  const doc = useDocumentStore((s) => s.document)
  const active = useUIStore((s) => s.activeWidget === 'streams') && !reading
  const setActiveWidget = useUIStore((s) => s.setActiveWidget)
  const [folded, setFolded] = useState<Set<string>>(new Set())
  const columns = useColumns(doc)
  useBlockSections(doc)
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
      <StreamsBar active={active} reading={reading} columns={!!columns} controls={controls} />
      {rows.length === 0 ? (
        <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
          {reading ? <p className="p-2">No streams yet.</p> : <AddStreamRow doc={doc} narrow={false} />}
        </div>
      ) : (
        <>
          {!reading && <ChartHeader doc={doc} columns={columns} headerWidth={headerWidth} />}
          <div className="flex w-full">
            <div className="shrink-0" style={{ width: headerWidth }}>
              <RowHeaders doc={doc} rows={rows} height={height} width={headerWidth} reading={reading} columns={columns} onFold={toggleFold} />
              {!reading && <AddStreamRow doc={doc} narrow={headerWidth <= 60} />}
            </div>
            <StreamsCanvas doc={doc} rows={rows} height={height} reading={reading} columns={columns} />
          </div>
        </>
      )}
      {/* The frame: strong while this is the widget being edited. */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ border: active ? '2px solid var(--ink-primary)' : '1px solid var(--ruler)' }} />
    </div>
  )
}

/**
 * Keeps the selected sections in step with the boxes: whatever a key, a
 * picture or Undo does to them, the Inspector shows the sections now there.
 */
function useBlockSections(doc: StrataDocument | null) {
  const range = useUIStore((s) => s.streamRange)
  const layerIds = useUIStore((s) => s.streamLayerIds)
  const selected = useUIStore((s) => s.streamSpanIds)
  useEffect(() => {
    if (!doc || !range) return
    const ids = sectionsCrossed(doc, { layerIds, from: range.from, to: range.to, cuts: range.cuts }).map((s) => s.id)
    if (ids.join() !== selected.join()) useUIStore.getState().setStreamBlockSpans(ids)
  }, [doc, range, layerIds, selected])
}

// ── The name bar ──

/** The name bar: what a press of B is waiting for, or a hint while nothing is selected. The chart itself holds everything else. */
function StreamsBar({ active, reading, columns, controls }: { active: boolean; reading: boolean; columns: boolean; controls?: ReactNode }) {
  const setPending = useUIStore((s) => s.setStreamPendingStart)
  const pending = useUIStore((s) => s.streamPendingStart)
  const selected = useUIStore((s) => !!s.streamRange || s.streamSpanIds.length > 0)
  const waiting = pending === null ? '' : `● From ${formatClock(pending)}: press B where it stops`
  const hint = selected ? null : columns ? 'Click a box to fill it, or drag over several.' : 'Drag over the time you want.'

  return (
    <BlockBar
      name="Streams"
      tags={
        <>
          {!reading && <PreviewTag />}
          {active && <EditingTag />}
        </>
      }
      note={
        active &&
        (waiting ? (
          <button
            type="button"
            data-in-hand
            onClick={() => setPending(null)}
            title={`${waiting}. Click to let go.`}
            className="ml-1 flex min-w-24 items-center gap-1 rounded px-1.5 text-[11px] font-medium"
            style={{ background: 'var(--ink-primary)', color: 'var(--canvas)', lineHeight: '20px' }}
          >
            <span className="truncate">{waiting}</span>
            <X size={11} className="shrink-0" aria-label="Let go" />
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

/** The chart's last row: the instruments browser. The new stream is selected, ready to fill. */
function AddStreamRow({ doc, narrow }: { doc: StrataDocument; narrow: boolean }) {
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  return (
    <div className="flex items-center" style={{ height: STREAM_ADD_H }}>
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
          <button type="button" className="ml-1 flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 text-[12px] text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Add stream" title="Add a stream: an instrument, a voice, an effect">
            <Plus size={13} /> {!narrow && 'Add stream'}
          </button>
        }
      />
    </div>
  )
}

/**
 * Streams' settings, in its block ⋯: what the chart's columns are, how finely
 * prominence is marked, and Group by family.
 */
export function StreamsSettings() {
  const doc = useDocumentStore((s) => s.document)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  const choice = useUIStore((s) => s.streamColumns)
  const setChoice = useUIStore((s) => s.setStreamColumns)
  if (!doc) return null
  const layers = columnLayers(doc)
  const grid = beatsOf(doc).length > 0
  // A layer picked in another document isn't in this one, where the zoom decides again.
  const offered = choice === 'none' || (grid && (choice === 'bars' || choice === 'beats')) || layers.some((l) => l.id === choice)
  const steps = blockSteps(doc).prominence
  const preset = steps === 3 || steps === 5
  const setSteps = (n: number) => applyStreams((d) => setStreamsBlock(d, { steps: { prominence: n, depth: n } }))
  return (
    <>
      <label className="flex flex-col gap-0.5" htmlFor="stream-columns">
        <span className="text-muted-foreground">Columns</span>
        <select id="stream-columns" className={inputClass} value={offered ? choice : 'zoom'} onChange={(e) => setChoice(e.target.value)}>
          <option value="zoom">Follow the zoom</option>
          {layers.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label || 'Untitled'}
            </option>
          ))}
          {grid && <option value="bars">Bars</option>}
          {grid && <option value="beats">Beats</option>}
          <option value="none">None</option>
        </select>
      </label>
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

function RowHeaders({ doc, rows, height, width, reading, columns, onFold }: { doc: StrataDocument; rows: StreamsRow[]; height: number; width: number; reading: boolean; columns: Columns | null; onFold: (id: string) => void }) {
  const selectedLayers = useUIStore((s) => s.streamLayerIds)
  const applyStreams = useDocumentStore((s) => s.applyStreams)
  // Where a drop would land: on which row, and above or below it (a stream's row only).
  const [over, setOver] = useState<{ id: string; side: 'before' | 'after' } | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const narrow = width <= 60
  /** A click on a name: the same columns in that stream; with Shift, in every stream up to it, and with Ctrl, in that one too. */
  const pickRow = (e: React.MouseEvent, layer: StreamsLayer) => {
    keysToChart()
    const ui = useUIStore.getState()
    const range = ui.streamRange
    if (e.metaKey || e.ctrlKey || (e.shiftKey && !range)) return toggleBox(layer.id, null, columns)
    if (e.shiftKey && range) {
      const order = rows.flatMap((r) => (r.kind === 'stream' ? [r.layer.id] : []))
      const [i, j] = [order.indexOf(ui.streamLayerId ?? ''), order.indexOf(layer.id)]
      return ui.selectStreamBlock(range, i < 0 ? [layer.id] : order.slice(Math.min(i, j), Math.max(i, j) + 1), i < 0 ? layer.id : order[i])
    }
    if (range) return ui.selectStreamBlock(range, [layer.id], layer.id)
    // Nothing selected yet: the box at the playhead, or the section there without columns.
    if (columns) {
      const [from, to] = cellOf(columns, ui.currentTime)
      return selectBoxes([layer.id], layer.id, from, to, columns)
    }
    ui.selectStream(layer.id, sectionAt(layer, ui.currentTime)?.id ?? null)
  }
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
    <div className="relative border-r" style={{ width, height, borderColor: 'var(--hairline)' }}>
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
                title={reading ? row.layer.label : `${row.layer.label}. Click to select; Shift-click or ${MOD}+click to select more; double-click to rename.`}
                onClick={(e) => {
                  if (reading) return
                  pickRow(e, row.layer)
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
