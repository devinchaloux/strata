/**
 * The look of a block's tool row (docs/decisions.md, "Where Controls Live" and
 * "Round Buttons, and What Sticks"): softly rounded buttons on a faint grey,
 * with no outlines. A menu is the button with a ▾.
 *
 * A greyed tool still answers the pointer, so its tooltip can say what it
 * waits for.
 *
 * The tools share the block's name bar (components/workArea/BlockBar.tsx),
 * which is one line at every width.
 */
export const BLOCK_BAR = 'block-title flex h-8 items-center gap-1.5 border-b border-b-(--hairline) pl-2 pr-2'
/** The words after the tools: they give way first, cut short. */
export const TOOL_NOTE = 'min-w-0 flex-1 basis-0 truncate pl-1 text-[11px]'

export const TOOL =
  'flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded bg-(--guide-faint) px-2 text-[12px] text-foreground transition-colors ' +
  'hover:bg-border data-[state=open]:bg-border disabled:cursor-default disabled:opacity-40 disabled:hover:bg-(--guide-faint) ' +
  'focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring'

export const MENU_TRIGGER = TOOL
