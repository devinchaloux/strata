/**
 * The look of a block's tool row (docs/decisions.md, "Where Controls Live" and
 * "Flat Tools and Square Corners"): flat cells as tall as the row, the app
 * bar's language in a smaller size. A menu is the cell with a ▾.
 */
export const TOOL_ROW = 'flex flex-wrap items-stretch border-(--hairline) bg-card px-0.5'

export const TOOL =
  'flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap px-2 text-[12px] text-foreground transition-colors ' +
  'hover:bg-accent data-[state=open]:bg-accent disabled:pointer-events-none disabled:opacity-40 ' +
  'focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring'

export const MENU_TRIGGER = TOOL
