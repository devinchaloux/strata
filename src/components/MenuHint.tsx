/**
 * MenuHint — the hint line at the foot of a named menu (docs/decisions.md,
 * "Menus Are Names"): what the highlighted row does.
 *
 * It always holds three lines, whatever the hint says. When it grew and
 * shrank with each row, a menu opened upward moved under the pointer as it
 * crossed the rows (docs/decisions.md, "Menus Keep Still").
 */
import type { ReactNode } from 'react'

export function MenuHint({ children }: { children: ReactNode }) {
  return (
    <p
      className="-mx-1.5 -mb-1.5 mt-1 min-h-[calc(3lh+1rem)] rounded-b-md border-t border-border bg-(--guide-faint) px-3 py-2 text-[12px] leading-snug text-muted-foreground"
      aria-live="polite"
    >
      {children}
    </p>
  )
}
