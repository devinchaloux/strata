/**
 * A widget's name bar, with its tools in it (docs/decisions.md, "Tools in the
 * Name Bar" and "Add, Change, View"). Every widget's tools come in the same
 * order: what adds something, what changes the selection, and, at the right
 * end, how the widget looks. The middle ones stay put, greyed, while nothing
 * is selected, so a selection never moves a tool.
 *
 * The bar is always one line, so it never moves what is below it. When the
 * tools don't fit, they fold in two steps: first to shorter forms (`short`),
 * with the tags left out, then all into one Tools ▾ menu.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { BLOCK_BAR, TOOL } from '@/lib/toolRow'

const MENU = 2

/** A widget's tools, each part in its short form when `short`. Leave out a part the widget doesn't have. */
export interface BlockTools {
  /** What adds something: a stream, a boundary, a layer. */
  add?: (short: boolean) => ReactNode
  /** What changes the selection, greyed while there is none. */
  change?: (short: boolean) => ReactNode
  /** How the widget looks and what it snaps to, at the right end. */
  view?: (short: boolean) => ReactNode
}

/** The hairline between two groups of tools. */
export const Rule = () => <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-(--ruler)" />

export function BlockBar({
  name,
  tags,
  tools,
  toolsKey = '',
  note,
  controls,
}: {
  name: string
  tags?: ReactNode
  /** Absent while the widget isn't being edited. */
  tools?: BlockTools
  /** Changes when the set of tools does, so they are measured again. */
  toolsKey?: string
  /** What stays in the bar at every width: a chip or a hint. */
  note?: ReactNode
  controls?: ReactNode
}) {
  const bar = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [fold, setFold] = useState({ key: '', level: 0 })
  // A new width or a new set of tools starts from the full form again.
  const key = `${width}|${toolsKey}`
  if (fold.key !== key) setFold({ key, level: 0 })

  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Before the browser paints, so the forms tried on the way are never seen.
  useLayoutEffect(() => {
    const el = row.current
    if (el && fold.level < MENU && el.scrollWidth > el.clientWidth + 1) setFold({ key, level: fold.level + 1 })
  }, [fold, key])

  const level = tools ? fold.level : 0
  return (
    <div ref={bar} className={BLOCK_BAR}>
      <span className="ink-heading shrink-0">{name}</span>
      {level === 0 && tags}
      <div ref={row} className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden py-0.5 pl-1.5">
        {tools && level === MENU && (
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className={TOOL}>
                Tools <ChevronDown size={11} aria-hidden />
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="flex w-72 max-w-[calc(100vw-1rem)] flex-col gap-2 p-2">
              {[tools.add, tools.change, tools.view].map(
                (part, i) =>
                  part && (
                    <div key={i} className="flex flex-wrap items-center gap-1 border-t border-border pt-2 first:border-t-0 first:pt-0">
                      {part(true)}
                    </div>
                  ),
              )}
            </PopoverContent>
          </Popover>
        )}
        {tools && level < MENU && (
          <>
            {tools.add?.(level > 0)}
            {tools.add && tools.change && <Rule />}
            {tools.change?.(level > 0)}
          </>
        )}
        {note}
        {tools?.view && level < MENU && <div className="ml-auto flex shrink-0 items-center gap-1 pl-1">{tools.view(level > 0)}</div>}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">{controls}</div>
    </div>
  )
}
