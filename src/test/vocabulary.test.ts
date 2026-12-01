import { describe, it, expect } from 'vitest'
import {
  BUILT_IN_SPAN_TERMS,
  BUILT_IN_POINT_MARKER_TERMS,
  LIBRARIES,
  OFFERED_LIBRARIES,
  ancestorsOf,
  isOffered,
  libraryChoices,
  builtInTerm,
  findTerm,
  letterTerm,
  parseLetter,
  searchTerms,
  typeMatchingLabel,
  typesUnder,
  labelFollowsType,
  typesInOrder,
  likelyLibrary,
} from '@/lib/vocabulary'
import { useDocumentStore } from '@/store/documentStore'
import { makeDoc, makeLayer, makeSpan } from './fixtures'
import { typeSuggestions } from '@/lib/typeSuggestions'

const ALL = [...BUILT_IN_SPAN_TERMS, ...BUILT_IN_POINT_MARKER_TERMS]

describe('the built-in vocabulary', () => {
  it('has unique ids that fit the VocabTerm pattern', () => {
    const ids = ALL.map((t) => t.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9][a-z0-9-]*$/)
  })

  it('lists every term in a library, and only terms of the right kind', () => {
    const listed = new Set(LIBRARIES.flatMap((l) => [...l.spanTypes, ...l.pointMarkerTypes]))
    for (const t of ALL) expect(listed.has(t.id), t.id).toBe(true)
    for (const l of LIBRARIES) {
      for (const id of l.spanTypes) expect(builtInTerm(id)?.kind, `${l.id}: ${id}`).toBe('span')
      for (const id of l.pointMarkerTypes) expect(builtInTerm(id)?.kind, `${l.id}: ${id}`).toBe('point-marker')
    }
  })

  it('links broader terms that exist, of the same kind', () => {
    for (const t of ALL)
      for (const b of t.broader ?? []) expect(builtInTerm(b)?.kind, `${t.id} → ${b}`).toBe(t.kind)
  })

  it('keeps the point-marker ids that files already use', () => {
    for (const id of ['perfect-authentic-cadence', 'half-cadence', 'medial-caesura', 'key-change', 'note'])
      expect(builtInTerm(id)?.kind).toBe('point-marker')
  })
})

describe('roll-up across frameworks', () => {
  it('finds every framework’s transition under "transition"', () => {
    const under = typesUnder('transition')
    expect(under).toEqual(new Set(['transition', 'caplin-transition', 'hd-tr-zone']))
    expect(ancestorsOf('caplin-transition')).toEqual(['transition'])
  })

  it('follows a file’s own terms, and ignores a cycle', () => {
    const custom = [
      { id: 'my-tr', label: 'My TR', broader: ['caplin-transition'] },
      { id: 'loop-a', label: 'A', broader: ['loop-b'] },
      { id: 'loop-b', label: 'B', broader: ['loop-a'] },
    ]
    expect(typesUnder('transition', custom).has('my-tr')).toBe(true)
    expect(ancestorsOf('my-tr', custom)).toEqual(['caplin-transition', 'transition'])
    expect(ancestorsOf('loop-a', custom)).toEqual(['loop-b'])
  })
})

describe('letters', () => {
  it('make the same ids every time', () => {
    expect(letterTerm('A', 0)).toMatchObject({ id: 'a-section', label: 'A' })
    expect(letterTerm('b', 1)).toMatchObject({ id: 'b-prime', label: 'B′' })
    expect(letterTerm('C', 2)).toMatchObject({ id: 'c-double-prime', label: 'C″' })
  })

  it('read from typed text', () => {
    expect(parseLetter("b'")).toEqual({ letter: 'B', primes: 1 })
    expect(parseLetter('A″')).toEqual({ letter: 'A', primes: 2 })
    expect(parseLetter('a')).toEqual({ letter: 'A', primes: 0 })
    expect(parseLetter('ab')).toBeNull()
  })
})

describe('search', () => {
  it('puts exact and prefix matches first', () => {
    const hits = searchTerms('chorus', 'span', [])
    expect(hits[0].term.id).toBe('chorus')
    expect(hits.map((h) => h.term.id)).toContain('prechorus')
  })

  it('leaves out terms of libraries not yet released', () => {
    expect(searchTerms('transition', 'span', []).map((h) => h.term.id)).not.toContain('caplin-transition')
    expect(searchTerms('caplin', 'span', [])).toEqual([])
    expect(searchTerms('cadence', 'point-marker', []).map((h) => h.term.id)).not.toContain('perfect-authentic-cadence')
  })

  it('still finds the file’s own terms whatever their library', () => {
    const custom = [{ id: 'noise-riser', label: 'Noise riser' }]
    expect(searchTerms('noise', 'span', custom).map((h) => h.term.id)).toEqual(['noise-riser'])
  })

  it('includes the file’s own terms', () => {
    const hits = searchTerms('verse', 'span', [{ id: 'my-verse', label: 'My verse' }])
    expect(hits.some((h) => h.term.id === 'my-verse' && h.term.custom)).toBe(true)
  })
})

describe('the file’s own terms', () => {
  it('are added once, and resolve after built-ins', () => {
    const store = () => useDocumentStore.getState()
    store().loadDocument(makeDoc([]))
    store().addVocabTerm('spanTypes', letterTerm('A', 1))
    store().addVocabTerm('spanTypes', letterTerm('A', 1))
    const custom = store().document!.vocabulary.spanTypes
    expect(custom.map((t) => t.id)).toEqual(['a-prime'])
    expect(findTerm('a-prime', 'span', custom)?.label).toBe('A′')
    expect(findTerm('chorus', 'span', custom)?.label).toBe('Chorus')
    expect(findTerm('chorus', 'point-marker', custom)).toBeUndefined()
  })
})

describe('labelFollowsType', () => {
  const custom = [letterTerm('B', 0)]
  it('follows an empty label, or the one the type gave', () => {
    expect(labelFollowsType(null, null, custom)).toBe(true)
    expect(labelFollowsType('', 'chorus', custom)).toBe(true)
    expect(labelFollowsType('Chorus', 'chorus', custom)).toBe(true)
    expect(labelFollowsType('B', 'b-section', custom)).toBe(true)
    expect(labelFollowsType('Slow introduction', 'slow-introduction', custom)).toBe(true) // full name
  })
  it('keeps a label the analyst wrote', () => {
    expect(labelFollowsType('Verse 1', 'verse', custom)).toBe(false)
    expect(labelFollowsType('THE DROP', 'drop', custom)).toBe(false)
    expect(labelFollowsType('Chorus', null, custom)).toBe(false)
  })
})

describe('picker ordering and suggestions', () => {
  it('orders types by first appearance', () => {
    expect(typesInOrder([
      { type: 'chorus', time: 30 }, { type: 'intro', time: 0 }, { type: 'verse', time: 10 }, { type: 'chorus', time: 60 }, { type: null, time: 5 },
    ])).toEqual(['intro', 'verse', 'chorus'])
  })
  it('guesses the library a layer is drawing on', () => {
    expect(likelyLibrary(['intro', 'verse', 'chorus'], 'span')?.id).toBe('pop-rock')
    expect(likelyLibrary(['caplin-transition', 'caplin-main-theme'], 'span')).toBeNull() // Caplin is not released yet
    expect(likelyLibrary(['drop', 'buildup', 'intro'], 'span')?.id).toBe('edm')
    expect(likelyLibrary(['a-section'], 'span')).toBeNull()
  })
})

describe('the first release', () => {
  it('offers General, Pop/Rock, EDM and Form letters, and nothing else', () => {
    expect(OFFERED_LIBRARIES.map((l) => l.id)).toEqual(['general', 'pop-rock', 'edm', 'letters'])
    const terms = new Set(OFFERED_LIBRARIES.flatMap((l) => [...l.spanTypes, ...l.pointMarkerTypes]))
    expect(terms.size).toBeLessThanOrEqual(40)
    expect(isOffered('drop')).toBe(true)
    expect(isOffered('caplin-transition')).toBe(false)
  })

  it('still names a hidden term a file already uses', () => {
    expect(findTerm('caplin-transition', 'span', [])?.label).toBe('TR')
    expect(findTerm('perfect-authentic-cadence', 'point-marker', [])?.label).toBe('PAC')
  })

  it('lists a hidden term a file uses among its types, but suggests nothing hidden', () => {
    const layer = { ...makeLayer('L', [makeSpan('s1', 0, 10, { type: 'caplin-transition' })]), library: 'caplin' }
    const s = typeSuggestions(makeDoc([layer]), 'span', 'L')
    expect(s.inLayer.map((t) => t.id)).toEqual(['caplin-transition'])
    expect(s.suggested).toBeNull()
  })

  it('keeps a hidden library an older file chose in that layer’s menu, and only there', () => {
    expect(libraryChoices(null).map((l) => l.id)).toEqual(OFFERED_LIBRARIES.map((l) => l.id))
    expect(libraryChoices('caplin').map((l) => l.id)).toContain('caplin')
    expect(libraryChoices('edm').map((l) => l.id)).toEqual(OFFERED_LIBRARIES.map((l) => l.id))
  })

  it('keeps every library in code, released or not', () => {
    expect(LIBRARIES.length).toBeGreaterThan(OFFERED_LIBRARIES.length)
  })
})

describe('typeMatchingLabel', () => {
  it('offers the type whose label is the typed label, in any case', () => {
    expect(typeMatchingLabel('intro', null, [])?.term.id).toBe('intro')
    expect(typeMatchingLabel('Drop', null, [])?.term.id).toBe('drop')
  })
  it('offers nothing for a label that is not a type, or a span that has one', () => {
    expect(typeMatchingLabel('Verse 1', null, [])).toBeNull()
    expect(typeMatchingLabel('Intro', 'verse', [])).toBeNull()
    expect(typeMatchingLabel('  ', null, [])).toBeNull()
  })
  it("prefers the layer's own library", () => {
    const hit = typeMatchingLabel('Intro', null, [], 'edm')
    expect(hit?.libraries.some((l) => l.id === 'edm')).toBe(true)
  })
})
