import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { version } from '../../package.json'
import { RELEASES, LATEST } from '@/lib/releases'

// Curly and straight apostrophes are the same note.
const plain = (s: string) => s.replace(/[‘’]/g, "'")
const changelog = plain(readFileSync(resolve(__dirname, '../../CHANGELOG.md'), 'utf8'))
const num = (v: string) => v.split('.').map(Number)

describe('release notes', () => {
  it('describe the version in package.json', () => {
    // Bumping the version without notes (or notes without the bump) fails here.
    expect(LATEST.version).toBe(version)
  })

  it('run newest first, with no version twice', () => {
    for (let i = 1; i < RELEASES.length; i++) {
      const [a, b] = [num(RELEASES[i - 1].version), num(RELEASES[i].version)]
      const newer = a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
      expect(newer, `${RELEASES[i - 1].version} should be newer than ${RELEASES[i].version}`).toBeGreaterThan(0)
      expect(RELEASES[i - 1].date >= RELEASES[i].date).toBe(true)
    }
  })

  it('match CHANGELOG.md', () => {
    for (const r of RELEASES) {
      expect(changelog).toContain(`## ${r.version} (${r.date})`)
      for (const note of r.notes) expect(changelog).toContain(`- ${plain(note)}`)
    }
  })
})
