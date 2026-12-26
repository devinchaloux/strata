/**
 * A block's own controls at the right of its top bar: Hide, and a ⋯ menu.
 * Split out of ../WorkArea.tsx, which assembles the block.
 */
import { useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, EyeOff, MoreHorizontal, Trash2 } from 'lucide-react'
import { RemoveWarning } from '@/components/RemoveWarning'
import { losesData, removalCost } from '@/lib/streams'
import { WIDGET_NAMES } from '@/lib/widgets'
import { useDocumentStore } from '@/store/documentStore'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { BlockType } from '@/types/strata'

/**
 * A block's own controls, at the right of its top bar (lib/widgets.ts): Hide,
 * the one used often, as an icon, and a ⋯ holding the block's settings (when
 * it has any), Move up, Move down and, for any block but Segments, Remove
 * (docs/decisions.md, "UI Pass After Streams").
 */
export function BlockControls({ type, index, count, settings }: { type: BlockType; index: number; count: number; settings?: ReactNode }) {
  const moveWidget = useDocumentStore((s) => s.moveWidget)
  const setWidgetHidden = useDocumentStore((s) => s.setWidgetHidden)
  const removeWidget = useDocumentStore((s) => s.removeWidget)
  const doc = useDocumentStore((s) => s.document)
  const [confirming, setConfirming] = useState(false)
  const name = WIDGET_NAMES[type]
  const cost = doc ? removalCost(doc, doc.layers.filter((l) => l.type === type).map((l) => l.id)) : { layers: 0, spans: 0, commentary: 0 }
  const icon = 'flex h-5 w-5 items-center justify-center rounded hover:bg-accent'
  const style = { color: 'var(--ink-muted)' }
  const item = 'flex w-full items-center gap-2 rounded px-2 py-1 text-left hover:bg-accent disabled:opacity-40 disabled:hover:bg-transparent'
  return (
    <span className="flex items-center gap-0.5">
      <button data-keeps-widget className={icon} style={style} onClick={() => setWidgetHidden(type, true)} title={`Hide ${name}`} aria-label={`Hide ${name}`}>
        <EyeOff size={13} />
      </button>
      <Popover>
        <PopoverTrigger asChild>
          <button className={icon} style={style} title={`${name} settings`} aria-label={`${name} settings`}>
            <MoreHorizontal size={13} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="flex w-64 flex-col gap-0.5 p-1.5 text-[12px]">
          {settings && <div className="flex flex-col gap-2 border-b border-border px-1 pb-2 pt-1">{settings}</div>}
          {count > 1 && (
            <>
              <button className={item} disabled={index === 0} onClick={() => moveWidget(type, -1)}>
                <ArrowUp size={12} /> Move {name} up
              </button>
              <button className={item} disabled={index === count - 1} onClick={() => moveWidget(type, 1)}>
                <ArrowDown size={12} /> Move {name} down
              </button>
            </>
          )}
          {type !== 'segmentation' && (
            <button
              className={item}
              style={{ color: 'hsl(var(--destructive))' }}
              onClick={() => {
                // Nothing an analyst made goes: remove at once. Otherwise, the warning.
                if (losesData(cost)) setConfirming(true)
                else removeWidget(type)
              }}
            >
              <Trash2 size={12} /> Remove {name}
            </button>
          )}
        </PopoverContent>
      </Popover>
      <RemoveWarning
        open={confirming}
        onOpenChange={setConfirming}
        what={name}
        layerWord={type === 'streams' ? 'stream' : type === 'tempo' ? 'tempo layer' : 'layer'}
        cost={cost}
        onRemove={() => removeWidget(type)}
      />
    </span>
  )
}
