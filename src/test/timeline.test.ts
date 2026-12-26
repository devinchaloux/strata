import { describe, it, expect } from 'vitest'
import {
  BASE_PPS,
  ABS_MIN_ZOOM,
  ABS_MAX_ZOOM,
  wheelPixels,
  MIN_THUMB_PX,
  computePps,
  totalContentWidth,
  scrollableWidth,
  END_MARGIN_PX,
  computeFitZoom,
  minZoom,
  clampZoom,
  fineTicks,
  measureLine,
  clampScrollOffset,
  scrollbarMetrics,
  scrollOffsetFromThumbX,
  snapTime,
} from '@/lib/timeline'

describe('computePps', () => {
  it('100% is the fixed BASE_PPS, independent of viewport/duration', () => {
    expect(computePps(1)).toBe(BASE_PPS)
    expect(computePps(2)).toBe(BASE_PPS * 2)
    expect(computePps(0.5)).toBe(BASE_PPS / 2)
  })

  it('never returns negative for a negative zoom', () => {
    expect(computePps(-3)).toBe(0)
  })
})

describe('totalContentWidth', () => {
  it('is duration * pps', () => {
    expect(totalContentWidth(100, 1)).toBe(100 * BASE_PPS)
    expect(totalContentWidth(100, 2)).toBe(200 * BASE_PPS)
  })
})

describe('computeFitZoom', () => {
  it('is the zoom that makes the track and its end margin exactly fill the viewport', () => {
    // 240s track, 1200px viewport → the track ends END_MARGIN_PX before the edge
    const fit = computeFitZoom(240, 1200)
    expect(totalContentWidth(240, fit)).toBeCloseTo(1200 - END_MARGIN_PX)
    expect(scrollableWidth(240, fit)).toBeCloseTo(1200)
  })

  it('leaves only room for a closing stroke past the end, no margin to scroll into', () => {
    expect(END_MARGIN_PX).toBeGreaterThanOrEqual(1.25) // half the widest span stroke
    expect(END_MARGIN_PX).toBeLessThanOrEqual(2)
  })

  it('long track on a narrow viewport fits below 100%', () => {
    expect(computeFitZoom(600, 800)).toBeLessThan(1)
  })

  it('short track on a wide viewport fits above 100%', () => {
    expect(computeFitZoom(30, 1200)).toBeGreaterThan(1)
  })

  it('falls back to 1 before inputs are known', () => {
    expect(computeFitZoom(0, 1000)).toBe(1)
    expect(computeFitZoom(240, 0)).toBe(1)
  })
})

describe('minZoom', () => {
  it('long track: min is fit (can zoom out to show whole track, no further)', () => {
    const fit = computeFitZoom(600, 800) // < 1
    expect(minZoom(600, 800)).toBeCloseTo(fit)
  })

  it('short track: min is 100% (fit is > 100%, reached by zooming in)', () => {
    // fit for a 30s track on 1200px is > 1, so min clamps to 1
    expect(minZoom(30, 1200)).toBe(1)
  })

  it('never below the absolute floor', () => {
    expect(minZoom(100000, 300)).toBe(ABS_MIN_ZOOM)
  })
})

describe('clampZoom', () => {
  it('clamps to [minZoom, ABS_MAX_ZOOM]', () => {
    expect(clampZoom(1000, 240, 1200)).toBe(ABS_MAX_ZOOM)
    const min = minZoom(600, 800)
    expect(clampZoom(0.0001, 600, 800)).toBeCloseTo(min)
  })

  it('passes a valid zoom through untouched', () => {
    expect(clampZoom(3, 240, 1200)).toBe(3)
  })
})

describe('scrollbarMetrics', () => {
  it('is hidden when content fits the viewport', () => {
    expect(scrollbarMetrics(800, 1000, 0).visible).toBe(false)
    expect(scrollbarMetrics(1000, 1000, 0).visible).toBe(false)
  })

  it('thumb is proportional to the visible fraction', () => {
    // viewport is half the content → thumb is half the track
    const m = scrollbarMetrics(2000, 1000, 0)
    expect(m.visible).toBe(true)
    expect(m.thumbWidth).toBeCloseTo(500)
    expect(m.maxScroll).toBe(1000)
    expect(m.maxThumbX).toBeCloseTo(500)
  })

  it('thumb reaches the right edge at max scroll', () => {
    const m = scrollbarMetrics(2000, 1000, 1000)
    expect(m.thumbX).toBeCloseTo(m.maxThumbX)
  })

  it('enforces a minimum thumb width when very zoomed in', () => {
    const m = scrollbarMetrics(100000, 1000, 0)
    expect(m.thumbWidth).toBe(MIN_THUMB_PX)
  })

  it('is hidden (not NaN) for non-finite inputs on a transient render', () => {
    const m = scrollbarMetrics(NaN, 1000, 0)
    expect(m.visible).toBe(false)
    expect(m.thumbWidth).toBe(0)
    expect(scrollbarMetrics(2000, NaN, 0).visible).toBe(false)
  })
})

describe('scrollOffsetFromThumbX', () => {
  it('inverts thumbX back to scrollOffset', () => {
    const m = scrollbarMetrics(2000, 1000, 0)
    // half-way along the thumb track → half of maxScroll
    expect(scrollOffsetFromThumbX(m.maxThumbX / 2, m.maxThumbX, m.maxScroll)).toBeCloseTo(500)
  })

  it('clamps to [0, maxScroll]', () => {
    expect(scrollOffsetFromThumbX(-50, 500, 1000)).toBe(0)
    expect(scrollOffsetFromThumbX(99999, 500, 1000)).toBe(1000)
  })

  it('returns 0 when there is no room to drag', () => {
    expect(scrollOffsetFromThumbX(10, 0, 0)).toBe(0)
  })
})

describe('clampScrollOffset', () => {
  it('clamps into [0, totalWidth - viewportWidth]', () => {
    expect(clampScrollOffset(-10, 2000, 1000)).toBe(0)
    expect(clampScrollOffset(5000, 2000, 1000)).toBe(1000)
    expect(clampScrollOffset(400, 2000, 1000)).toBe(400)
  })
})

describe('zoom bounds sanity', () => {
  it('absolute bounds bracket 100%', () => {
    expect(ABS_MIN_ZOOM).toBeLessThan(1)
    expect(ABS_MAX_ZOOM).toBeGreaterThan(1)
  })
})

describe('snapTime', () => {
  const pps = 10 // 10px/s → 6px threshold = 0.6s

  it('snaps to the nearest candidate within the pixel threshold', () => {
    expect(snapTime(10.5, [10.0, 20.0], pps)).toBe(10.0)
  })

  it('leaves time unchanged when no candidate is within threshold', () => {
    expect(snapTime(10.5, [5.0, 20.0], pps)).toBe(10.5)
  })

  it('picks the closer of two candidates within threshold', () => {
    expect(snapTime(10.2, [10.0, 10.3], pps)).toBe(10.3)
  })

  it('returns time unchanged with no candidates', () => {
    expect(snapTime(10.5, [], pps)).toBe(10.5)
  })

  it('returns time unchanged when pps is not positive', () => {
    expect(snapTime(10.5, [10.4], 0)).toBe(10.5)
  })
})

describe('wheelPixels', () => {
  it('passes pixels through and converts lines and pages', () => {
    expect(wheelPixels({ deltaX: 0, deltaY: 40, deltaMode: 0 }, 800)).toEqual({ dx: 0, dy: 40 })
    expect(wheelPixels({ deltaX: 0, deltaY: 3, deltaMode: 1 }, 800)).toEqual({ dx: 0, dy: 48 })
    expect(wheelPixels({ deltaX: 1, deltaY: 0, deltaMode: 2 }, 800)).toEqual({ dx: 800, dy: 0 })
  })
})

describe('fineTicks', () => {
  it('divides 30-second labels into 5-second ticks, leaving out the labelled ones', () => {
    // 4 px/s: 30-second labels, 120 px apart.
    expect(fineTicks(60, 4, 0, 240)).toEqual([20, 40, 60, 80, 100, 140, 160, 180, 200, 220])
  })

  it('draws only what is in view, and nothing past the end of the track', () => {
    const xs = fineTicks(70, 4, 200, 400)
    expect(Math.min(...xs)).toBe(200)
    expect(Math.max(...xs)).toBeLessThanOrEqual(280)
  })

  it('never crowds: ticks stay at least 7 px apart at any zoom', () => {
    for (let pps = 0.3; pps < 500; pps *= 1.3) {
      const xs = fineTicks(3600, pps, 0, 1000)
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThanOrEqual(7 - 1e-6)
    }
  })

  it('is empty without a track or a view', () => {
    expect(fineTicks(0, 4, 0, 240)).toEqual([])
    expect(fineTicks(60, 4, 0, 0)).toEqual([])
  })
})

describe('measureLine', () => {
  it('runs from start to end with the length inside', () => {
    expect(measureLine(10, 40, 10, 50, 1000)).toEqual({ x1: 50, x2: 350, startShown: true, endShown: true, words: 'inside' })
  })

  it('is cut to the view, with no stop at an end that is out of it', () => {
    expect(measureLine(0, 200, 10, 500, 1000)).toEqual({ x1: 0, x2: 1000, startShown: false, endShown: false, words: 'inside' })
  })

  it('puts the length beside a short span, on whichever side has room', () => {
    expect(measureLine(10, 12, 10, 0, 1000)?.words).toBe('right')
    expect(measureLine(97, 99, 10, 0, 1000)?.words).toBe('left')
  })

  it('is null out of view', () => {
    expect(measureLine(0, 10, 10, 500, 1000)).toBeNull()
    expect(measureLine(200, 210, 10, 0, 1000)).toBeNull()
  })
})
