/**
 * The one rule the document store applies to every write, kept here so it
 * can be found: a stream end that sits on a Segments boundary moves where the
 * boundary went (lib/streams.ts `followMoments`; docs/decisions.md, "Attached
 * Stream Ends Follow"). Every store action writes through `set`, so wrapping
 * it once covers every way a boundary can move: a drag, a typed time, a
 * re-tap, Normalize, Fit to the grid. Loading a document (which bumps
 * `loadId`) is not an edit, and undo and redo restore saved states without
 * passing through here.
 */
import type { StrataDocument } from '@/types/strata'
import { followMoments } from '@/lib/streams'

interface WithDocument {
  document: StrataDocument | null
  loadId: number
}

/** `set`, wrapped so each write that changes the document also moves the stream ends attached to it. */
export function withFollowingMoments<S extends WithDocument, Set extends (...args: never[]) => void>(rawSet: Set): Set {
  const set = (partial: unknown, replace?: boolean) =>
    (rawSet as unknown as (fn: (s: S) => Partial<S>, replace?: boolean) => void)((s: S) => {
      const p = (typeof partial === 'function' ? (partial as (st: S) => Partial<S>)(s) : partial) as Partial<S>
      if (p && p.document && s.document && !('loadId' in p)) return { ...p, document: followMoments(s.document, p.document) }
      return p
    }, replace)
  return set as unknown as Set
}
