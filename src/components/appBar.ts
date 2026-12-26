/**
 * The app bar's items: names with no outlines, softly rounded where they light
 * up, and one solid button (docs/decisions.md, "Round Buttons, and What Sticks").
 */
export const BAR_CELL =
  'mx-0.5 flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium text-foreground transition-colors ' +
  'hover:bg-accent data-[state=open]:bg-accent disabled:pointer-events-none disabled:opacity-40 ' +
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'

/** The one that stands out: a solid button in the bar's reverse. */
export const BAR_CELL_SOLID =
  'mx-1.5 flex h-7 shrink-0 items-center whitespace-nowrap rounded-md bg-primary px-4 text-[13px] font-semibold text-primary-foreground transition-colors ' +
  'hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-40 ' +
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--head)'
