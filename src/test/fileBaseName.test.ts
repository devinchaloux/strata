import { describe, it, expect } from 'vitest'
import { fileBaseName } from '@/lib/fileIO'

describe('fileBaseName', () => {
  it('names a file by title and artist', () => {
    expect(fileBaseName({ title: 'Opus', artist: ['Eric Prydz'] })).toBe('opus_eric-prydz')
  })
  it('joins several artists with hyphens', () => {
    expect(fileBaseName({ title: 'Alive', artist: ['Jana Yousaf', 'Yasmine Yousaf'] })).toBe('alive_jana-yousaf-yasmine-yousaf')
  })
  it('drops accents and punctuation', () => {
    expect(fileBaseName({ title: 'Déjà Vu!', artist: ['Beyoncé'] })).toBe('deja-vu_beyonce')
  })
  it('falls back to the title alone, then to "strata"', () => {
    expect(fileBaseName({ title: 'Opus', artist: [] })).toBe('opus')
    expect(fileBaseName({ title: '', artist: ['Eric Prydz'] })).toBe('eric-prydz')
    expect(fileBaseName({ title: '', artist: [] })).toBe('strata')
  })
})
