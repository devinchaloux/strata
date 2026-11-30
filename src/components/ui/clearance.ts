/**
 * Room Radix keeps free at each window edge when it places a panel. The play
 * bar (48 px) runs along the bottom of the window, so a menu that would reach
 * into it opens upward instead of crowding it (docs/decisions.md, "Menus Keep
 * Still").
 */
export const PLAY_BAR_CLEARANCE = { top: 8, right: 8, left: 8, bottom: 56 }
