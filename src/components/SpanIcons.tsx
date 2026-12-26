/**
 * Icons for what a command does to brackets, in Strata's own bracket shape:
 * solid is what stays or is there, dashed is what the command makes or
 * removes. Always beside the command's name, never in place of it
 * (docs/decisions.md, "A Measuring Ruler, Bracket Icons and a Flush Bar").
 */
import type { ReactNode } from 'react'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="24" height="17" viewBox="0 0 26 18" aria-hidden className="shrink-0" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round">
      {children}
    </svg>
  )
}

const WIDE = 'M2 16V7q0-4 4-4h14q4 0 4 4v9'
const DASHED = '2 2'

/** One bracket, cut down the middle: its halves move apart. */
export const SplitIcon = () => (
  <Icon>
    <path d={WIDE} />
    <path d="M13 3v14" strokeDasharray={DASHED} />
    <path d="M10 11H6m1.8-2L6 11l1.8 2M16 11h4m-1.8-2 1.8 2-1.8 2" />
  </Icon>
)

/** The boundary between two goes: they close up into one. */
export const MergeIcon = () => (
  <Icon>
    <path d={WIDE} />
    <path d="M13 3v14" strokeDasharray={DASHED} />
    <path d="M5 11h5m-1.8-2 1.8 2-1.8 2M21 11h-5m1.8-2-1.8 2 1.8 2" />
  </Icon>
)

/** The same bracket again, on another layer. */
export const CopyToLayerIcon = () => (
  <Icon>
    <path d="M5 16v-2q0-3 3-3h10q3 0 3 3v2" />
    <path d="M5 8V5q0-3 3-3h10q3 0 3 3v3" strokeDasharray={DASHED} />
  </Icon>
)

/** One new bracket over two. */
export const GroupIcon = () => (
  <Icon>
    <path d="M2 16v-2q0-3 3-3h4q3 0 3 3v2M14 16v-2q0-3 3-3h4q3 0 3 3v2" />
    <path d="M2 8V5q0-3 3-3h16q3 0 3 3v3" strokeDasharray={DASHED} />
  </Icon>
)
