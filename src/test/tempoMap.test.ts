/**
 * The tempo map (lib/tempoMap.ts; docs/decisions.md, "The Tempo Map"):
 * steady stretches and ramps at an even rate, found in hand-marked bars and
 * fitted as one continuous tempo line.
 */
import { describe, it, expect } from 'vitest'
import { detectTempoMap, fitTempoMap, mapText, rampsPlan, rateText, typedBarSeconds, type MapPiece } from '@/lib/tempoMap'

function rng(seed: number) {
  let s = seed >>> 0
  const u = () => ((s = (s * 1664525 + 1013904223) >>> 0) + 0.5) / 2 ** 32
  return () => Math.sqrt(-2 * Math.log(u())) * Math.cos(2 * Math.PI * u())
}

/**
 * Boundary times for bars at these tempos (4/4), with tapping scatter of
 * `noise` seconds. Downbeats are tapped about as tightly in slow bars as in
 * fast ones (Opus's marks scatter about 25 ms around a smooth curve in its
 * 6–8 s bars, 18 ms in its 1.9 s ones), so the scatter doesn't grow with the bar.
 */
function marked(bpms: number[], noise: number, seed = 1): number[] {
  const g = rng(seed)
  const times = [0]
  bpms.forEach((b) => times.push(times[times.length - 1] + 240 / b))
  return times.map((t, k) => (k === 0 || k === times.length - 1 ? t : t + noise * g()))
}

/** Tempos of `n` bars ramping from a to b, each bar at the tempo at its middle: the same percent each bar, or the same BPM. */
const pct = (a: number, b: number, n: number) => Array.from({ length: n }, (_, j) => a * (b / a) ** ((j + 0.5) / n))
const bpm = (a: number, b: number, n: number) => Array.from({ length: n }, (_, j) => a + (b - a) * ((j + 0.5) / n))

describe('detectTempoMap', () => {
  it('finds a ramp up by a percentage, a steady stretch, and a ramp down by BPM, with their shapes', () => {
    const bpms = [...pct(40, 126, 40), ...Array(80).fill(126), ...bpm(126, 40, 30)]
    const times = marked(bpms, 0.015)
    const pieces = detectTempoMap(times)
    const { segments, line } = fitTempoMap(times, pieces)
    const steady = segments.filter((s) => s.kind === 'steady')
    expect(steady).toHaveLength(1)
    expect(Math.abs(steady[0].from - 40)).toBeLessThanOrEqual(2)
    expect(Math.abs(steady[0].to - 120)).toBeLessThanOrEqual(2)
    expect(steady[0].startBpm).toBeCloseTo(126, 1)
    // The rise is one percentage ramp; the fall's longest ramp is by BPM. A
    // ramp may be split near a corner where tapping scatter happens to bunch.
    const before = segments.filter((s) => s.to <= steady[0].from)
    expect(before.every((s) => s.shape === 'percent')).toBe(true)
    const after = segments.filter((s) => s.from >= steady[0].to)
    const longest = after.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a))
    expect(longest.shape).toBe('bpm')
    expect(longest.rate).toBeLessThan(-2.5)
    expect(longest.rate).toBeGreaterThan(-3.3)
    // No boundary moves further than tapping explains: 3 × the 15 ms scatter floor, give or take.
    line.forEach((t, k) => expect(Math.abs(t - times[k])).toBeLessThan(0.08))
  })

  it('splits a ramp where its rate changes, and not where it doesn’t', () => {
    const knee = [...pct(40, 100, 30), ...bpm(100, 126, 20), ...Array(40).fill(126)]
    const kneeMap = detectTempoMap(marked(knee, 0.015))
    expect(kneeMap.filter((p) => p.kind === 'ramp').length).toBeGreaterThanOrEqual(2)
    const even = [...pct(40, 126, 50), ...Array(40).fill(126)]
    expect(detectTempoMap(marked(even, 0.015)).filter((p) => p.kind === 'ramp')).toHaveLength(1)
  })

  it('never moves a ramp’s marks further than tapping explains, even when the ramp is neither shape', () => {
    // An S-shaped rise, 40 to 126 BPM over 50 bars: neither the same percent nor the same BPM each bar.
    const curve = Array.from({ length: 50 }, (_, j) => 40 + 86 / (1 + Math.exp(-(j - 25) / 6)))
    const bpms = [...curve, ...Array(60).fill(126)]
    const times = marked(bpms, 0.012)
    const pieces = detectTempoMap(times)
    const { times: fitted } = fitTempoMap(times, pieces)
    // Nothing in the ramp moves by more than 3 × the 15 ms scatter floor, give or take.
    for (let k = 0; k <= 50; k++) expect(Math.abs(fitted[k] - times[k])).toBeLessThan(0.055)
  })

  it('keeps an odd bar as marked', () => {
    const bpms = [...Array(40).fill(126), ...bpm(126, 60, 20)]
    const times = marked(bpms, 0.015)
    times.push(times[times.length - 1] + 25)
    const pieces = detectTempoMap(times)
    expect(pieces[pieces.length - 1]).toEqual({ from: 60, to: 61, kind: 'asMarked' })
    const fit = fitTempoMap(times, pieces)
    expect(fit.times[60]).toBe(times[60])
    expect(fit.times[61]).toBe(times[61])
  })
})

describe('fitTempoMap', () => {
  it('is continuous: a ramp leaves a steady stretch at its tempo', () => {
    const bpms = [...Array(40).fill(120), ...bpm(120, 140, 16), ...Array(40).fill(140)]
    const times = marked(bpms, 0.015)
    const pieces: MapPiece[] = [
      { from: 0, to: 40, kind: 'steady' },
      { from: 40, to: 56, kind: 'ramp' },
      { from: 56, to: 96, kind: 'steady' },
    ]
    const fit = fitTempoMap(times, pieces)
    const tempo = (k: number) => 240 / (fit.times[k + 1] - fit.times[k])
    expect(tempo(39)).toBeCloseTo(tempo(20), 6)
    expect(Math.abs(tempo(40) - tempo(39))).toBeLessThan(1.5)
    expect(Math.abs(tempo(56) - tempo(55))).toBeLessThan(1.5)
    expect(fit.times[0]).toBe(times[0])
    expect(fit.times[96]).toBeCloseTo(times[96], 9)
    // Every bar within tapping distance of where it was made.
    const made = [0]
    bpms.forEach((b) => made.push(made[made.length - 1] + 240 / b))
    fit.times.forEach((t, k) => expect(Math.abs(t - made[k])).toBeLessThan(0.06))
  })

  it('takes a shape when it is given, and writes the rate', () => {
    const bpms = [...Array(30).fill(126), ...bpm(126, 60, 20)]
    const times = marked(bpms, 0.015)
    const base: MapPiece[] = [
      { from: 0, to: 30, kind: 'steady' },
      { from: 30, to: 50, kind: 'ramp' },
    ]
    const asBpm = fitTempoMap(times, [base[0], { ...base[1], shape: 'bpm' }]).segments[1]
    const asPct = fitTempoMap(times, [base[0], { ...base[1], shape: 'percent' }]).segments[1]
    expect(asBpm.shape).toBe('bpm')
    expect(rateText(asBpm)).toMatch(/^−3\.\d BPM\/bar$/)
    expect(asPct.shape).toBe('percent')
    expect(rateText(asPct)).toMatch(/^−\d\.\d%\/bar$/)
  })

  it('keeps the run’s ends where they are (rampsPlan, for Normalize)', () => {
    const bpms = [...pct(40, 126, 30), ...Array(40).fill(126)]
    const times = marked(bpms, 0.015)
    const plan = rampsPlan(times, detectTempoMap(times))
    expect(plan.times[0]).toBe(times[0])
    expect(plan.times[70]).toBe(times[70])
    expect(plan.moved).toBeGreaterThan(0)
  })
})

// The strip and the tempo widget write the map in BPM only ("Normalize Reads in BPM").
describe('mapText', () => {
  const seg = (over: Partial<Parameters<typeof mapText>[0]>) => ({ from: 0, to: 4, kind: 'ramp' as const, startBpm: 104.2, endBpm: 120.4, rate: 3.7, shape: 'percent' as const, ...over })
  it('writes a ramp as where it starts and ends, whatever its curve', () => {
    expect(mapText(seg({}))).toBe('104 → 120 BPM')
    expect(mapText(seg({ shape: 'bpm', rate: 4 }))).toBe('104 → 120 BPM')
  })
  it('keeps a decimal on a ramp that moves less than 2 BPM', () => {
    expect(mapText(seg({ startBpm: 125.4, endBpm: 126.6 }))).toBe('125.4 → 126.6 BPM')
  })
  it('writes a steady stretch as its tempo, and an odd bar as marked', () => {
    expect(mapText(seg({ kind: 'steady', startBpm: 125.99, endBpm: 125.99, rate: 0 }))).toBe('125.99 BPM')
    expect(mapText(seg({ kind: 'asMarked' }))).toBe('as marked')
  })
})

// Corners on another layer ("Tempo-Map Corners on Another Layer").
describe('snapCorners', () => {
  it('moves each corner to the nearest allowed boundary, keeping two bars a side', async () => {
    const { snapCorners } = await import('@/lib/tempoMap')
    const pieces: MapPiece[] = [
      { from: 0, to: 11, kind: 'ramp' },
      { from: 11, to: 30, kind: 'steady' },
      { from: 30, to: 40, kind: 'ramp' },
    ]
    const out = snapCorners(pieces, [0, 8, 16, 24, 32, 40])
    expect(out.map((p) => [p.from, p.to])).toEqual([[0, 8], [8, 32], [32, 40]])
  })

  it('leaves a corner with no allowed boundary in reach, and corners beside a bar kept as marked', async () => {
    const { snapCorners } = await import('@/lib/tempoMap')
    const pieces: MapPiece[] = [
      { from: 0, to: 5, kind: 'ramp' },
      { from: 5, to: 6, kind: 'asMarked' },
      { from: 6, to: 12, kind: 'steady' },
    ]
    expect(snapCorners(pieces, [0, 4, 12]).map((p) => [p.from, p.to])).toEqual([[0, 5], [5, 6], [6, 12]])
  })
})

describe('a typed steady tempo', () => {
  // A steady stretch tapped a hair slow, between two ramps.
  const bpms = [...pct(90, 126, 12), ...Array(40).fill(125.99), ...bpm(126, 100, 12)]
  const times = marked(bpms, 0.015, 7)
  const pieces: MapPiece[] = [
    { from: 0, to: 12, kind: 'ramp' },
    { from: 12, to: 52, kind: 'steady' },
    { from: 52, to: 64, kind: 'ramp' },
  ]

  it('holds the steady stretch at exactly the typed tempo, and the ramps meet it', () => {
    const typed = pieces.map((p) => (p.kind === 'steady' ? { ...p, barSeconds: typedBarSeconds('126', 4)! } : p))
    const { segments } = fitTempoMap(times, typed)
    expect(segments[1].startBpm).toBeCloseTo(126, 3)
    expect(segments[1].endBpm).toBeCloseTo(126, 3)
    // The ramps' last and first bars sit half a bar from the corner, so near it, not on it.
    expect(Math.abs(segments[0].endBpm - 126)).toBeLessThan(3)
    expect(Math.abs(segments[2].startBpm - 126)).toBeLessThan(3)
    expect(mapText(segments[1])).toBe('126 BPM')
  })

  it('goes back to the fitted tempo without one', () => {
    const { segments } = fitTempoMap(times, pieces)
    expect(mapText(segments[1])).toMatch(/^\d+\.\d\d BPM$/)
  })

  it('reads a typed tempo, with or without "BPM", in a usable range only', () => {
    expect(typedBarSeconds('126', 4)).toBeCloseTo(240 / 126, 9)
    expect(typedBarSeconds(' 120 bpm ', 3)).toBeCloseTo(1.5, 9)
    expect(typedBarSeconds('', 4)).toBeNull()
    expect(typedBarSeconds('fast', 4)).toBeNull()
    expect(typedBarSeconds('5', 4)).toBeNull()
  })
})
