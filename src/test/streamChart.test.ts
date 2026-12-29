/**
 * The Streams chart's columns and names (lib/streamChart.ts; docs/decisions.md,
 * "Streams Is a Chart You Fill In").
 */
import { describe, it, expect } from 'vitest'
import { cellBeside, cellOf, columnsAt, cutsBetween, offLine, sameKind, stretchName } from '@/lib/streamChart'
import { makeDoc, makeLayer, makeSpan } from './fixtures'
import type { StrataDocument } from '@/types/strata'

// Sections of 16 s over 0–64, phrases of 4 s over the first two of them, and 120 BPM in 4.
const NAMES = ['Verse 1', 'Drop', 'Verse 2', 'Outro']
function base(grid = false): StrataDocument {
  const sections = { ...makeLayer('sections', NAMES.map((label, k) => ({ ...makeSpan(`s${k}`, k * 16, k * 16 + 16), label })), 1), label: 'Sections' }
  const phrases = { ...makeLayer('phrases', Array.from({ length: 8 }, (_, k) => makeSpan(`p${k}`, k * 4, k * 4 + 4)), 0), label: 'Phrases' }
  const doc = { ...makeDoc([sections, phrases]), duration: 64 }
  return grid ? { ...doc, beatGrid: [{ id: 'g', start: 0, bpm: 120, beatsPerBar: 4 }] } : doc
}

describe('columns', () => {
  it('are the sections when the whole track shows, and get finer as you zoom in', () => {
    const doc = base(true)
    expect(columnsAt(doc, 'zoom', 100, true)).toMatchObject({ name: 'Sections', lines: [0, 16, 32, 48, 64] })
    expect(columnsAt(doc, 'zoom', 4, false)?.name).toBe('Sections')
    expect(columnsAt(doc, 'zoom', 11, false)?.name).toBe('Phrases')
    expect(columnsAt(doc, 'zoom', 20, false)?.name).toBe('Bars')
    expect(columnsAt(doc, 'zoom', 60, false)?.name).toBe('Beats')
  })

  it('keep the sections where the finer layer has nothing', () => {
    expect(columnsAt(base(), 'phrases', 1, false)?.lines).toEqual([0, 4, 8, 12, 16, 20, 24, 28, 32, 48, 64])
  })

  it('can be fixed to one division, or to none', () => {
    const doc = base(true)
    expect(columnsAt(doc, 'phrases', 1, true)?.name).toBe('Phrases')
    expect(columnsAt(doc, 'bars', 1, true)?.lines).toHaveLength(33)
    expect(columnsAt(doc, 'none', 100, true)).toBeNull()
    // A division this document doesn't have: the zoom decides.
    expect(columnsAt(base(), 'bars', 1, true)?.name).toBe('Sections')
    expect(columnsAt(doc, 'gone', 1, true)?.name).toBe('Sections')
  })

  it('are none in a document with nothing to divide it by', () => {
    expect(columnsAt({ ...makeDoc([]), duration: 64 }, 'zoom', 10, true)).toBeNull()
  })

  it('find the box at a time, the one beside it, and the lines between two', () => {
    const c = columnsAt(base(), 'zoom', 1, true)!
    expect(cellOf(c, 20)).toEqual([16, 32])
    expect(cellOf(c, 64)).toEqual([48, 64])
    expect(cellBeside(c, 16, 32, 1)).toEqual([32, 48])
    expect(cellBeside(c, 0, 16, -1)).toBeNull()
    expect(cutsBetween(c, 0, 48)).toEqual([16, 32])
  })
})

describe('names', () => {
  it('a stretch is its section, the sections it runs over, its bars, or its times', () => {
    const doc = base(true)
    expect(stretchName(doc, 16, 32)).toBe('Drop')
    expect(stretchName(doc, 0, 32)).toBe('Verse 1–Drop')
    expect(stretchName(doc, 2, 4)).toBe('Bar 2')
    expect(stretchName(doc, 2, 6)).toBe('Bars 2–3')
    expect(stretchName(doc, 2.5, 3)).toBe('Bar 2, beat 2')
    expect(stretchName(base(), 2, 4)).toBe('0:02–0:04')
  })

  it('sections are the same kind whatever their number', () => {
    expect(sameKind(base(), 0, 16)).toEqual({ cells: [[32, 48]], label: 'Verse 2' })
    expect(sameKind(base(), 16, 32)).toBeNull()
    expect(sameKind(base(), 0, 32)).toBeNull()
  })

  it('a time is so many milliseconds from the nearest beat, bar or line', () => {
    const doc = base(true)
    expect(offLine(doc, 1.88)).toBe('120 ms before the bar')
    expect(offLine(doc, 2.51)).toBe('10 ms after the beat')
    expect(offLine(doc, 2)).toBe('on the bar line')
    expect(offLine(base(), 17.5)).toBe('1.5 s after the line')
    expect(offLine({ ...makeDoc([]), duration: 64 }, 3)).toBe('')
  })
})
