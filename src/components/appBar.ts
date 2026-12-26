/**
 * The app bar's items: flat cells as tall as the bar, with no outlines or
 * rounded corners (docs/decisions.md, "A Measuring Ruler, Bracket Icons and a
 * Flush Bar"). The focus ring sits inside, since a cell touches the bar's edges.
 */
export const BAR_CELL =
  'flex h-10 shrink-0 items-center gap-1 whitespace-nowrap px-3 text-[13px] font-medium text-foreground transition-colors ' +
  'hover:bg-accent data-[state=open]:bg-accent disabled:pointer-events-none disabled:opacity-40 ' +
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'

/** The one that stands out: a solid cell in the bar's reverse. */
export const BAR_CELL_SOLID =
  'flex h-10 shrink-0 items-center whitespace-nowrap bg-primary px-5 text-[13px] font-semibold text-primary-foreground transition-colors ' +
  'hover:bg-primary/90 disabled:pointer-events-none disabled:opacity-40 ' +
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(--head)'
