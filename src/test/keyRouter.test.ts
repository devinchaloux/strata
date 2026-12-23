// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { registerKeys, SEGMENTS_KEYS, STREAMS_KEYS } from '@/store/keyRouter'
import { useUIStore } from '@/store/uiStore'

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach((c) => c()))
const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key }))

describe('the key router', () => {
  it('runs the app’s keys whatever is being edited, and a widget’s own only there', () => {
    const seen: string[] = []
    cleanups.push(registerKeys('app', (e) => seen.push(`app ${e.key}`)))
    cleanups.push(registerKeys(SEGMENTS_KEYS, (e) => seen.push(`segments ${e.key}`)))
    cleanups.push(registerKeys(STREAMS_KEYS, (e) => seen.push(`streams ${e.key}`) > 0))
    useUIStore.getState().setActiveWidget('segmentation')
    press('b')
    useUIStore.getState().setActiveWidget('streams')
    press('b')
    useUIStore.getState().setActiveWidget('tempo')
    press('b')
    expect(seen).toEqual(['app b', 'segments b', 'app b', 'streams b', 'app b', 'segments b'])
  })

  it('lets a key Streams doesn’t use fall through to Segments, and no key the other way', () => {
    const seen: string[] = []
    cleanups.push(registerKeys(SEGMENTS_KEYS, (e) => seen.push(`segments ${e.key}`)))
    cleanups.push(
      registerKeys(STREAMS_KEYS, (e) => {
        if (e.key !== 'b') return false
        seen.push('streams b')
        return true
      }),
    )
    useUIStore.getState().setActiveWidget('streams')
    press('b')
    press('q')
    useUIStore.getState().setActiveWidget('segmentation')
    press('b')
    expect(seen).toEqual(['streams b', 'segments q', 'segments b'])
  })

  it('runs bindings in the order they registered, and stops one once removed', () => {
    const seen: number[] = []
    cleanups.push(registerKeys('app', () => seen.push(1)))
    const off = registerKeys('app', () => seen.push(2))
    press('x')
    off()
    press('x')
    expect(seen).toEqual([1, 2, 1])
  })
})
