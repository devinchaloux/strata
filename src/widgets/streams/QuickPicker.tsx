/**
 * The quick picker (docs/decisions.md, "Streams Is a Chart You Fill In"): a
 * strip of shapes beside what is selected, so a box changes without a trip to
 * the Inspector. Esc puts it away until the next selection, and it steps
 * aside while Ctrl or Shift is down, so it never covers the next stream to add.
 */
import { useEffect, useState } from 'react'
import { useUIStore } from '@/store/uiStore'
import { blockSteps, fromStep, stepName } from '@/lib/streams'
import { clearSelection, ramp, selectionLook, setProminence } from './actions'
import { LevelArt, ShapeArt } from './ShapeArt'
import type { StreamBlock } from '@/lib/streamBlock'
import type { StrataDocument } from '@/types/strata'

const BUTTON = 38
/** Its height with its border, which the chart's last row leaves room for. */
export const PICKER_H = 34

/** The steps it offers: all of them up to five, else five spread over the range. The Inspector lists every one. */
function offered(steps: number): number[] {
  if (steps <= 5) return Array.from({ length: steps }, (_, i) => i)
  return [0, 1, 2, 3, 4].map((i) => Math.round((i * (steps - 1)) / 4))
}

/** Whether Ctrl, ⌘ or Shift is down, the keys that take more into the selection. */
function useAdding(): boolean {
  const [down, setDown] = useState(false)
  useEffect(() => {
    const read = (e: KeyboardEvent | PointerEvent) => setDown(e.ctrlKey || e.metaKey || e.shiftKey)
    const off = () => setDown(false)
    window.addEventListener('keydown', read)
    window.addEventListener('keyup', read)
    window.addEventListener('pointermove', read)
    window.addEventListener('blur', off)
    return () => {
      window.removeEventListener('keydown', read)
      window.removeEventListener('keyup', read)
      window.removeEventListener('pointermove', read)
      window.removeEventListener('blur', off)
    }
  }, [])
  return down
}

/**
 * `from` and `to` are the selection's edges, `y` the line under it and
 * `bottom` the chart's last row, which adds a stream, all in pixels on the
 * chart. With another stream under the selection, the strip goes to one side
 * of the column, or down to the last row when neither side has room, so the
 * next box down stays free to click.
 */
export function QuickPicker({ doc, block, from, to, y, bottom, width }: { doc: StrataDocument; block: StreamBlock | null; from: number; to: number; y: number; bottom: number; width: number }) {
  const shown = useUIStore((s) => s.streamPicker)
  const ids = useUIStore((s) => s.streamSpanIds)
  const adding = useAdding()
  if (!shown || adding) return null
  const steps = blockSteps(doc).prominence
  const look = selectionLook(doc, block, ids)
  const count = offered(steps).length + 3
  // In a small window the pictures narrow, so the strip always fits the chart.
  const button = Math.min(BUTTON, Math.floor((width - 10) / count) - 2)
  const wide = count * (button + 2) + 6
  const right = to + 4 + wide <= width - 2
  const left = from - 4 - wide >= 2
  const beside = y < bottom && (right || left)
  const x = !beside ? from : right ? to + 4 : from - 4 - wide
  const cell = (on: boolean) => `flex h-7 items-center justify-center rounded text-foreground hover:bg-accent ${on ? 'bg-accent' : ''}`
  const name = (i: number) => stepName('prominence', i, steps)
  return (
    <div
      role="group"
      aria-label="Quick picker"
      data-quick-picker
      className="absolute z-10 flex gap-0.5 rounded-lg border bg-popover p-0.5 shadow-md"
      style={{ left: Math.max(2, Math.min(width - wide - 2, x)), top: beside ? y : bottom, height: PICKER_H, borderColor: 'var(--ruler)' }}
      onPointerDown={(e) => e.stopPropagation()}
      // The chart keeps the keyboard, so the keys go on working after a click here.
      onMouseDown={(e) => e.preventDefault()}
    >
      <button type="button" className={cell(look.step === -1)} style={{ width: button }} aria-pressed={look.step === -1} aria-label="Silent" title="Silent (0)" onClick={clearSelection}>
        <LevelArt level={null} />
      </button>
      {offered(steps).map((i) => (
        <button key={i} type="button" className={cell(look.step === i)} style={{ width: button }} aria-pressed={look.step === i} aria-label={name(i)} title={i < 9 ? `${name(i)} (${i + 1})` : name(i)} onClick={() => setProminence(i)}>
          <LevelArt level={fromStep(i, steps)} />
        </button>
      ))}
      {([['up', 'Grows', 'R'], ['down', 'Fades', 'Shift+R']] as const).map(([way, label, key]) => (
        <button key={way} type="button" className={cell(look.shape === way)} style={{ width: button }} aria-pressed={look.shape === way} aria-label={label} title={`${label} (${key})`} onClick={() => ramp(look.shape === way ? null : way)}>
          <ShapeArt shape={way} />
        </button>
      ))}
    </div>
  )
}
