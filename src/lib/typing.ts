/**
 * Whether a key event's target is somewhere the analyst types: a text input,
 * a text area, a select or editable text. App-wide keys stand down there, so
 * typing "b" in a label never places a boundary. (`isInputFocused` in
 * lib/youtube.ts asks the same of the focused element, leaving selects out;
 * the player's keys use it.)
 */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  const tag = el?.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el?.isContentEditable
}
