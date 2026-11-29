import { segmentSpans } from '@/lib/layers'
import { describe, it, expect } from 'vitest'
import { parseStrataFile, createEmptyDocument } from '@/lib/fileIO'
import { FILE_FORMAT_VERSION } from '@/lib/migrations'
import { APP_VERSION } from '@/lib/version'
import type { StrataDocument } from '@/types/strata'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeMinimalDoc(): StrataDocument {
  const iso = '2026-06-13T00:00:00.000Z'
  return {
    strataVersion: '0.1.0',
    fileFormatVersion: FILE_FORMAT_VERSION,
    createdAt: iso,
    updatedAt: iso,
    title: 'Levels',
    artist: ['Avicii'],
    duration: 201.6,
    source: { type: 'youtube', url: 'https://www.youtube.com/watch?v=_ovdm2yX4MA', sourceOffset: 0 },
    vocabulary: { spanTypes: [], pointMarkerTypes: [], modes: [] },
    layers: [],
    pointMarkers: [],
  }
}

// ---------------------------------------------------------------------------
// parseStrataFile
// ---------------------------------------------------------------------------

describe('parseStrataFile', () => {
  it('parses a valid document', () => {
    const doc = makeMinimalDoc()
    const parsed = parseStrataFile(JSON.stringify(doc))
    expect(parsed.title).toBe('Levels')
    expect(parsed.fileFormatVersion).toBe(FILE_FORMAT_VERSION)
    expect(parsed.artist).toEqual(['Avicii'])
  })

  it('throws on non-JSON input', () => {
    expect(() => parseStrataFile('not json')).toThrow('isn’t valid JSON')
  })

  it('throws on a JSON array', () => {
    expect(() => parseStrataFile('[]')).toThrow('not a Strata analysis')
  })

  it('throws when required fields are missing', () => {
    const broken = { title: 'Hi', layers: [] }
    expect(() => parseStrataFile(JSON.stringify(broken))).toThrow('missing parts every analysis has')
  })

  it('throws when layers is not an array', () => {
    const broken = { strataVersion: '0.1.0', fileFormatVersion: 1, title: 'Hi', layers: 'nope' }
    expect(() => parseStrataFile(JSON.stringify(broken))).toThrow('missing parts every analysis has')
  })
})

// ---------------------------------------------------------------------------
// Roundtrip
// ---------------------------------------------------------------------------

describe('JSON roundtrip', () => {
  it('survives serialize → parse for a minimal document', () => {
    const doc = makeMinimalDoc()
    const serialized = JSON.stringify(doc, null, 2)
    const parsed = parseStrataFile(serialized)
    expect(parsed).toEqual(doc)
  })

  it('survives roundtrip with spans and point markers', () => {
    const doc = makeMinimalDoc()
    doc.layers = [
      {
        id: 'layer-1',
        type: 'segmentation',
        label: 'Large-scale form',
        visibility: true,
        locked: false,
        fillColorDefault: '#6366f1',
        strokeColorDefault: '#6366f1',
        displayOrder: 0,
        data: {
          spans: [
            {
              id: 'span-1',
              startTime: 0,
              endTime: 32.5,
              label: 'Intro',
              slug: 'intro',
              type: 'intro',
            },
          ],
        },
      },
    ]
    doc.pointMarkers = [
      { id: 'pm-1', timestamp: 16.0, label: 'Midpoint', slug: 'midpoint', flagged: true },
    ]
    const parsed = parseStrataFile(JSON.stringify(doc, null, 2))
    expect(segmentSpans(parsed.layers[0])[0].label).toBe('Intro')
    expect(parsed.pointMarkers[0].flagged).toBe(true)
    expect(parsed).toEqual(doc)
  })
})

// ---------------------------------------------------------------------------
// createEmptyDocument
// ---------------------------------------------------------------------------

describe('createEmptyDocument', () => {
  it('produces a structurally valid document', () => {
    const doc = createEmptyDocument()
    expect(doc.title).toBe('Untitled Analysis')
    // One empty form layer, so B has somewhere to place the first boundary.
    expect(doc.layers).toHaveLength(1)
    expect(doc.layers[0]).toMatchObject({ type: 'segmentation', label: 'Form', data: { spans: [] } })
    expect(doc.fileFormatVersion).toBe(FILE_FORMAT_VERSION)
    // The version of the build that made it, whichever release that is.
    expect(doc.strataVersion).toBe(APP_VERSION)
  })

  it('is parseable after serialization', () => {
    const doc = createEmptyDocument()
    const parsed = parseStrataFile(JSON.stringify(doc))
    expect(parsed.title).toBe(doc.title)
  })
})
