/**
 * The chart's shapes as small pictures, drawn the way the chart draws them:
 * a band as thick as its prominence, an empty dashed box for silence, and a
 * hairpin for a section that grows or fades. The quick picker, the Inspector
 * and the right-click menu share them.
 */
import { halfHeight } from './theme'
import type { Shape } from './actions'

/** A step's picture. `level` is its prominence, 0 to 1, or null for silence. */
export function LevelArt({ level }: { level: number | null }) {
  const h = level === null ? 0 : halfHeight(level) * 0.95
  return (
    <svg width={30} height={22} viewBox="0 0 30 22" aria-hidden className="max-w-full shrink-0">
      {level === null ? (
        <rect x={2.5} y={5.5} width={25} height={11} fill="none" stroke="var(--ink-faint)" strokeDasharray="3 3" />
      ) : (
        <rect x={2} y={11 - h} width={26} height={h * 2} fill="currentColor" />
      )}
    </svg>
  )
}

export function ShapeArt({ shape }: { shape: Shape }) {
  const [a, b] = shape === 'steady' ? [6, 6] : shape === 'up' ? [0.6, 9] : [9, 0.6]
  return (
    <svg width={30} height={22} viewBox="0 0 30 22" aria-hidden className="max-w-full shrink-0">
      <path d={`M2 ${11 - a}L28 ${11 - b}V${11 + b}L2 ${11 + a}Z`} fill="currentColor" />
    </svg>
  )
}
