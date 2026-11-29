import { describe, it, expect } from 'vitest'
import { autoLogLambda, heldIndices, holdBoundaries, normalizePlan, oddBars, runTimes, scatter, smoothAnchored, smoothTimes, steadyTimes } from '@/lib/normalize'
import { sharedLines } from '@/lib/linkedBoundaries'
import { segmentSpans } from '@/lib/layers'
import { useDocumentStore } from '@/store/documentStore'
import type { Span } from '@/types/strata'
import { makeDoc, makeLayer } from './fixtures'

// A steady 2-second bar with tapping scatter of up to ±40 ms, fixed pattern.
const jitter = [0, 0.03, -0.04, 0.02, -0.01, 0.04, -0.03, 0.01, -0.02, 0.03, 0]
const steady = jitter.map((e, k) => k * 2 + e)

describe('steadyTimes', () => {
  it('makes every bar the same length between the two ends', () => {
    expect(steadyTimes([0, 1.9, 4.2, 6])).toEqual([0, 2, 4, 6])
  })
})

describe('smoothTimes', () => {
  it('keeps the ends exactly and pulls the inner boundaries toward a smooth curve', () => {
    const out = smoothTimes(steady, 1e4)
    expect(out[0]).toBe(steady[0])
    expect(out[10]).toBe(steady[10])
    out.forEach((t, k) => expect(t).toBeCloseTo(k * 2, 1))
  })

  it('follows an accelerando rather than flattening it', () => {
    // Bars shrinking 5% each: a smooth tempo rise, with no scatter.
    const times = [0]
    for (let k = 0; k < 20; k++) times.push(times[k] + 4 * 0.95 ** k)
    const out = smoothTimes(times, 10)
    out.forEach((t, k) => expect(Math.abs(t - times[k])).toBeLessThan(0.02))
  })

  it('leaves too short a run alone', () => {
    expect(smoothTimes([0, 1, 2], 10)).toEqual([0, 1, 2])
  })
})

describe('autoLogLambda', () => {
  it('smooths a steady tempo with scatter until the scatter is gone', () => {
    const plan = normalizePlan(steady, 'smooth', autoLogLambda(steady))
    expect(plan.scatter).toBeGreaterThan(0.015)
    plan.times.forEach((t, k) => expect(Math.abs(t - k * 2)).toBeLessThan(0.025))
  })
})

describe('normalizePlan', () => {
  it('says how many boundaries move and how far', () => {
    const plan = normalizePlan(steady, 'steady', 0)
    expect(plan.moved).toBe(9)
    expect(plan.maxMove).toBeCloseTo(0.04)
    expect(scatter(steady, plan.times)).toBeCloseTo(plan.scatter)
  })
})

describe('runTimes', () => {
  it('gives the boundaries of spans that follow one another, else null', () => {
    expect(runTimes([{ startTime: 2, endTime: 3 }, { startTime: 0, endTime: 2 }])).toEqual([0, 2, 3])
    expect(runTimes([{ startTime: 0, endTime: 1 }, { startTime: 2, endTime: 3 }])).toBeNull()
  })
})

describe('normalizeBars in the store', () => {
  const store = () => useDocumentStore.getState()
  const sp = (id: string, startTime: number, endTime: number, extra: Partial<Span> = {}): Span => ({ id, startTime, endTime, ...extra })
  const layer = (id: string) => store().document!.layers.find((l) => l.id === id)!
  // Six tapped bars, uneven, under two phrases of three bars; the middle
  // boundary (t = 6.1) is both a bar boundary and the phrases'.
  const taps = [0, 1.9, 4.1, 6.1, 7.9, 10.05, 12]
  function load() {
    const bars = taps.slice(1).map((t, k) => sp(`b${k}`, taps[k], t, { label: String(k + 1), annotation: String((k % 3) + 1), parentId: k < 3 ? 'p1' : 'p2' }))
    store().loadDocument({
      ...makeDoc([{ ...makeLayer('Bars', bars, 0), role: 'bars' as const }, makeLayer('Phrases', [sp('p1', 0, 6.1), sp('p2', 6.1, 12)], 1)]),
      duration: 12,
    })
  }

  it('evens the bars in place, and the phrase boundary on a bar boundary follows', () => {
    load()
    const r = store().normalizeBars(['b0', 'b1', 'b2', 'b3', 'b4', 'b5'], 'steady', 0, false)
    expect(r?.moved).toBe(5)
    expect(segmentSpans(layer('Bars')).map((s) => s.startTime)).toEqual([0, 2, 4, 6, 8, 10])
    expect(segmentSpans(layer('Phrases'))[0].endTime).toBe(6)
    useDocumentStore.temporal.getState().undo()
    expect(segmentSpans(layer('Bars')).map((s) => s.startTime)).toEqual(taps.slice(0, -1))
  })

  it('copies the bars, normalized, to a layer below, keeping the taps', () => {
    load()
    const r = store().normalizeBars(['b0', 'b1', 'b2', 'b3', 'b4', 'b5'], 'steady', 0, true)
    const copy = layer(r!.layerId)
    expect(copy.label).toBe('Bars (normalized)')
    expect(copy.displayOrder).toBeLessThan(layer('Bars').displayOrder)
    expect(segmentSpans(copy).map((s) => [s.startTime, s.label, s.annotation])).toEqual([
      [0, '1', '1'], [2, '2', '2'], [4, '3', '3'], [6, '4', '1'], [8, '5', '2'], [10, '6', '3'],
    ])
    expect(segmentSpans(layer('Bars')).map((s) => s.startTime)).toEqual(taps.slice(0, -1))
  })

  it('refuses bars that do not follow one another', () => {
    load()
    expect(store().normalizeBars(['b0', 'b2'], 'steady', 0, false)).toBeNull()
  })

  it('holds the bar boundary on a held layer’s line, and evens the bars each side', () => {
    load()
    const ids = ['b0', 'b1', 'b2', 'b3', 'b4', 'b5']
    expect(sharedLines(store().document!, layer('Bars').id, taps).map((h) => [h.label, h.count])).toEqual([['Phrases', 1]])
    store().normalizeBars(ids, 'steady', 0, false, undefined, [layer('Phrases').id])
    const starts = segmentSpans(layer('Bars')).map((s) => s.startTime)
    expect(starts[3]).toBe(6.1)
    // Each side steady at its own tempo: 6.1 / 3 and 5.9 / 3.
    expect(starts[1]).toBeCloseTo(6.1 / 3, 9)
    expect(starts[4]).toBeCloseTo(6.1 + 5.9 / 3, 9)
    expect(segmentSpans(layer('Phrases'))[0].endTime).toBe(6.1)
  })
})

describe('holding boundaries', () => {
  it('keeps held boundaries exactly, Smooth', () => {
    const held = new Set([4])
    const out = smoothTimes(steady, 1e3, held)
    expect(out[4]).toBe(steady[4])
    expect(out[0]).toBe(steady[0])
    expect(out[10]).toBe(steady[10])
    // The rest is still smoothed: closer to the steady line than the taps.
    expect(scatter(out, steadyTimes(steady))).toBeLessThan(scatter(steady, steadyTimes(steady)))
  })

  it('keeps held boundaries through odd-bar runs too', () => {
    expect(smoothAnchored(steady, 1e3, new Set([3, 7]))[7]).toBe(steady[7])
  })

  it('is plain smoothing with nothing held', () => {
    expect(smoothTimes(steady, 1e3, new Set())).toEqual(smoothTimes(steady, 1e3))
  })

  it('moves a result back onto held boundaries, sharing the move out in a straight line', () => {
    const times = [0, 1, 2, 3, 4]
    const next = [0, 1.1, 2.2, 3.1, 4]
    expect(holdBoundaries(times, next, new Set([2]))).toEqual([0, 1.1 - 0.1, 2, 3.1 - 0.1, 4])
  })

  it('finds the inner boundaries on held lines, never the ends', () => {
    expect([...heldIndices([0, 1, 2, 3], [[0, 2, 3]])]).toEqual([2])
  })

  it('makes Steady steady between held boundaries', () => {
    const plan = normalizePlan([0, 1.9, 4.1, 6.1, 7.9, 10.05, 12], 'steady', 0, new Set([3]))
    expect(plan.times[3]).toBe(6.1)
    expect(plan.times[2] - plan.times[1]).toBeCloseTo(plan.times[1] - plan.times[0], 9)
    expect(plan.times[5] - plan.times[4]).toBeCloseTo(plan.times[6] - plan.times[5], 9)
  })
})

describe('odd bars', () => {
  it('keeps a long last bar as marked and smooths the bars before it', () => {
    const withFade = [...steady, steady[steady.length - 1] + 12]
    expect(oddBars(withFade).slice(-2)).toEqual([false, true])
    const plan = normalizePlan(withFade, 'smooth', autoLogLambda(withFade))
    expect(plan.times[plan.times.length - 2]).toBe(withFade[withFade.length - 2])
    expect(plan.maxMove).toBeLessThan(0.05)
  })
})
