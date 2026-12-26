/**
 * Whether a press in a widget makes it the one being edited. Anything does,
 * except a menu's button (the widget's ⋯, a row's ⋯), what opens from it, and
 * Hide (`data-keeps-widget`): those act on the widget, whichever is being edited.
 */
export function startsEditing(e: { target: EventTarget; currentTarget: EventTarget }): boolean {
  const target = e.target as Element
  // React bubbles a menu's own presses here too, though it is drawn elsewhere on the page.
  return (e.currentTarget as Element).contains(target) && !target.closest('[aria-haspopup], [data-keeps-widget]')
}
