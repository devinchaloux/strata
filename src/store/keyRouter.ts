/**
 * The key router: one keydown listener for the whole app, and every set of
 * keys registers with it, naming whose keys they are (docs/decisions.md,
 * "Code Health Pass"). Keys that belong to the app (play, save, undo, the
 * marker) run whatever is being edited; a widget's keys run only while that
 * widget is the one being edited (docs/decisions.md, "The Widget You're
 * Editing"), so two widgets can use the same key. Bindings run in the order
 * they registered, each seeing every key, as separate listeners did before.
 *
 * Help keeps its own listener: it runs first, in the capture phase, and
 * stops every key while it is open.
 */
import type { BlockType } from '@/types/strata'
import { useUIStore } from './uiStore'

/** Whose keys these are: the app's, or the widgets' they belong to. */
export type KeyScope = 'app' | BlockType[]

interface Binding {
  scope: KeyScope
  handle: (e: KeyboardEvent) => void
}

const bindings: Binding[] = []
let installed = false

function route(e: KeyboardEvent) {
  const active = useUIStore.getState().activeWidget
  // A copy: a handler may register or remove a binding as it runs.
  for (const b of [...bindings]) {
    if (b.scope !== 'app' && !b.scope.includes(active)) continue
    b.handle(e)
  }
}

/** Register a set of keys. Returns the function that removes them, as an effect's cleanup. */
export function registerKeys(scope: KeyScope, handle: (e: KeyboardEvent) => void): () => void {
  if (!installed && typeof window !== 'undefined') {
    window.addEventListener('keydown', route)
    installed = true
  }
  const binding: Binding = { scope, handle }
  bindings.push(binding)
  return () => {
    const i = bindings.indexOf(binding)
    if (i >= 0) bindings.splice(i, 1)
  }
}

/** Segments' keys. Tempo has none of its own yet, so Segments' keep working while it is being edited. */
export const SEGMENTS_KEYS: KeyScope = ['segmentation', 'tempo']
/** Streams' keys (widgets/streams/keys.ts). */
export const STREAMS_KEYS: KeyScope = ['streams']
