/**
 * Shortcuts as the reader's computer writes them: Ctrl and Alt, unless this is
 * a Mac (docs/decisions.md, "Round Buttons, and What Sticks"). Every key named
 * on screen comes from here, so none shows ⌘ to someone without one.
 */
const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent)

/** Before a letter in a menu or tooltip: "Ctrl+S", "⌘S". */
export const KEY = IS_MAC ? '⌘' : 'Ctrl+'
export const SHIFT_KEY = IS_MAC ? '⇧⌘' : 'Ctrl+Shift+'
/** The keys by name, in Help's sentences and table. */
export const MOD = IS_MAC ? '⌘' : 'Ctrl'
export const ALT = IS_MAC ? 'Option' : 'Alt'
