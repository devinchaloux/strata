/**
 * How the app itself looks: the ink its frame is drawn in, and its typeface
 * (docs/decisions.md, "One Ink and IBM Plex"; Inter became the default in
 * "Round Buttons, and What Sticks"). The reader's own choices,
 * remembered in this browser and never in the file; exports ignore them.
 *
 * The values live in index.css, keyed on `data-ink` and `data-face` on the
 * root element. A new choice is a row here and a rule there.
 */
export const INKS = [
  { value: 'graphite', label: 'Graphite' },
  { value: 'oxford', label: 'Oxford blue' },
] as const
export const FACES = [
  { value: 'inter', label: 'Inter' },
  { value: 'plex', label: 'IBM Plex' },
  { value: 'commissioner', label: 'Commissioner' },
] as const

export type Ink = (typeof INKS)[number]['value']
export type Face = (typeof FACES)[number]['value']

/** A remembered choice, or the default for a first visit or anything unreadable. */
export function readInk(stored: string | null): Ink {
  return INKS.find((i) => i.value === stored)?.value ?? 'graphite'
}
export function readFace(stored: string | null): Face {
  return FACES.find((f) => f.value === stored)?.value ?? 'inter'
}

/** Put the choices on the page. */
export function applyAppearance(ink: Ink, face: Face) {
  document.documentElement.dataset.ink = ink
  document.documentElement.dataset.face = face
}
