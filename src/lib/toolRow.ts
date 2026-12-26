/**
 * The look of a block's tool row (docs/decisions.md, "Where Controls Live" and
 * "Round Buttons, and What Sticks"): softly rounded buttons on a faint grey,
 * with no outlines. A menu is the button with a ▾.
 *
 * The tools share the block's name bar ("Tools in the Name Bar"): the bar is
 * as tall without them, so nothing below moves when a block starts or stops
 * being the one edited. In a window too narrow for them, they wrap.
 */
export const BLOCK_BAR = 'block-title flex min-h-8 items-center gap-1.5 border-b border-b-(--hairline) pl-2 pr-2'
export const TOOL_ROW = 'flex min-w-0 flex-1 flex-wrap items-center gap-1 py-0.5 pl-1.5'
/** The words after the tools: they give way first, cut short rather than wrapped. */
export const TOOL_NOTE = 'min-w-0 flex-1 basis-0 truncate pl-1 text-[11px]'

export const TOOL =
  'flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded bg-(--guide-faint) px-2 text-[12px] text-foreground transition-colors ' +
  'hover:bg-border data-[state=open]:bg-border disabled:pointer-events-none disabled:opacity-40 ' +
  'focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring'

export const MENU_TRIGGER = TOOL
