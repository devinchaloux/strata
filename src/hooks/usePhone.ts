/**
 * A phone: a window narrower than NARROW_PX, or a phone turned sideways. On a
 * phone Strata reads and plays but doesn't edit (docs/decisions.md, "Read and
 * Play on a Phone"); the embed stacks its parts at the same width.
 */
import { useSyncExternalStore } from 'react'

export const NARROW_PX = 640

const NARROW = `(max-width: ${NARROW_PX - 1}px)`

/**
 * A phone turned sideways: wide, but too short for the desktop layout. The
 * finger rules out a short window on a computer. The width rules out a tablet,
 * which some browsers also report as short while its keyboard is open: the
 * largest phones are about 960 across.
 */
const SIDEWAYS = `(pointer: coarse) and (min-width: ${NARROW_PX}px) and (max-width: 960px) and (max-height: 500px)`

function mediaStore(query: string) {
  return {
    subscribe(onChange: () => void): () => void {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    snapshot: () => window.matchMedia(query).matches,
  }
}

const phone = mediaStore(`${NARROW}, ${SIDEWAYS}`)
const sideways = mediaStore(SIDEWAYS)

/** True on a phone, either way up; follows rotation and resizing. */
export function usePhone(): boolean {
  return useSyncExternalStore(phone.subscribe, phone.snapshot, () => false)
}

/** True on a phone turned sideways, where the reading view sits side by side. */
export function usePhoneSideways(): boolean {
  return useSyncExternalStore(sideways.subscribe, sideways.snapshot, () => false)
}
