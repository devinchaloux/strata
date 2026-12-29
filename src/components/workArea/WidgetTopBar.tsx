/**
 * The Segments block's top bar: it defines the block's upper edge and holds
 * the tools (what adds, what changes the selection, how it looks) and "show"
 * chips for hidden layers.
 * Split out of ../WorkArea.tsx, which assembles the block.
 */
import { useState, type ReactNode } from 'react'
import { ChevronDown, EyeOff } from 'lucide-react'
import { EditingTag } from '@/components/EditingTag'
import { BarsMenu } from '@/components/BarsMenu'
import { NormalizeMode } from '@/components/NormalizePanel'
import { BlockBar } from './BlockBar'
import { MENU_TRIGGER } from '@/lib/toolRow'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore, type QuickEntry } from '@/store/uiStore'
import { AddLayerPopover } from '@/components/AddLayerPopover'
import { DiagramControlBar, SelectionTools } from '@/components/DiagramControlBar'
import { GridPopover } from '@/components/GridPopover'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { segmentSpans } from '@/lib/layers'
import type { Layer } from '@/types/strata'

export function WidgetTopBar({
  hidden,
  blockControls,
  editing,
  showTools,
}: {
  hidden: Layer[]
  blockControls?: ReactNode
  /** Segments is the widget being edited, with another block on screen to tell it from. */
  editing?: boolean
  /** The tool row shows only on the block being edited (docs/decisions.md, "UI Pass After Streams"). */
  showTools: boolean
}) {
  const updateLayer = useDocumentStore((s) => s.updateLayer)
  // The Bars menu comes with a bar layer, so the tools are measured again then.
  const hasBars = useDocumentStore((s) => !!s.document?.layers.some((l) => l.role === 'bars'))
  // One row: the block's name, then its tools. This bar is only drawn while
  // editing; reading has its own.
  return (
    <div className="flex flex-col">
    <BlockBar
      name="Segments"
      tags={editing && <EditingTag />}
      // About six things (docs/decisions.md, "Where Controls Live").
      tools={
        showTools
          ? {
              add: () => (
                <>
                  <DiagramControlBar />
                  <AddLayerPopover />
                </>
              ),
              change: () => (
                <>
                  <SelectionTools />
                  <BarsMenu />
                </>
              ),
              view: () => (
                <>
                  <GridPopover />
                  <QuickEntrySwitch />
                </>
              ),
            }
          : undefined
      }
      toolsKey={`${showTools}|${editing}|${hasBars}`}
      note={
        hidden.length > 0 && (
          <div className="flex min-w-0 items-center gap-1 overflow-hidden">
            <span className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              Hidden:
            </span>
            {hidden.map((l) => (
              <button
                key={l.id}
                onClick={() => updateLayer(l.id, { visibility: true })}
                className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] hover:bg-accent"
                style={{ color: 'var(--ink-muted)' }}
                title={`Show ${l.label}`}
              >
                <EyeOff size={11} />
                <span className="max-w-[88px] truncate">{l.label}</span>
              </button>
            ))}
          </div>
        )
      }
      controls={blockControls}
    />
    <NormalizeMode block="segmentation" />
    </div>
  )
}

/**
 * What the quick-entry bar offers for the selected spans (QuickEntryBar.tsx):
 * types, shapes, fills, or nothing. Remembered in the browser. Named "Quick
 * pick" on screen, with each choice described, since a bare Off / Type /
 * Shape / Fill switch didn't say what it switched.
 */
const QUICK_PICK: [QuickEntry, string, string][] = [
  ['type', 'Types', 'The layer’s span types, such as Verse or Chorus. On the bar layer, counts.'],
  ['shape', 'Shapes', 'How each end and the line look.'],
  ['fill', 'Fills', 'A fill color.'],
  ['off', 'Off', 'Nothing pops up.'],
]

function QuickEntrySwitch() {
  const mode = useUIStore((s) => s.quickEntry)
  const setMode = useUIStore((s) => s.setQuickEntry)
  const current = QUICK_PICK.find(([m]) => m === mode)
  // On the bar layer, Types offers counts (QuickEntryBar), and the chip says so.
  const selected = useUIStore((s) => s.selectedSpanIds[0])
  const barLayer = useDocumentStore((s) => s.document?.layers.find((l) => l.role === 'bars' && l.type === 'segmentation'))
  const counting = !!selected && !!barLayer && segmentSpans(barLayer).some((x) => x.id === selected)
  // Controlled, so a pick closes the menu: otherwise the only way out was a
  // click outside it, which on the diagram also cleared the selection.
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="Set a type, shape, or fill in one click"
          className={MENU_TRIGGER}
        >
          Quick pick
          <span className="text-muted-foreground">{mode === 'off' ? 'off' : mode === 'type' && counting ? 'counts' : current?.[1].toLowerCase()}</span>
          <ChevronDown size={11} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-44 p-2 text-xs">
        {/* How Quick pick works is in Help (?), so the menu is just the choice. */}
        <div className="flex flex-col gap-0.5" role="radiogroup" aria-label="Quick pick offers">
          {QUICK_PICK.map(([m, label, what]) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              onClick={() => {
                setMode(m)
                setOpen(false)
              }}
              title={what}
              className={`rounded px-2 py-1 text-left ${mode === m ? 'bg-accent font-medium text-foreground' : 'text-foreground hover:bg-accent/60'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
