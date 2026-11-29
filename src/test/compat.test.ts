/**
 * Every file an earlier Strata saved must still open (src/test/compat/README.md).
 * This is the release gate for friends' analyses: a migration bug or a loader
 * change that drops data shows up here before it reaches anyone.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'
import { readDocument } from '@/lib/documentLoad'
import { FILE_FORMAT_VERSION } from '@/lib/migrations'

const DIR = resolve(__dirname, 'compat')
const samples = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()
const read = (f: string) => JSON.parse(readFileSync(resolve(DIR, f), 'utf8')) as Record<string, unknown>

const schema = JSON.parse(readFileSync(resolve(__dirname, '../../schema/strata.schema.json'), 'utf8'))
const ajv = new Ajv({ allErrors: true, strict: false })
addFormats(ajv)
const validate = ajv.compile(schema)

/** Span ids across every layer, whatever its type, in a raw file of any version. */
function spanIds(raw: unknown): string[] {
  const layers = (raw as { layers?: Array<{ data?: { spans?: Array<{ id: string }> } }> }).layers ?? []
  return layers.flatMap((l) => (l.data?.spans ?? []).map((s) => s.id)).sort()
}

describe('saved files from every format version', () => {
  it('has a sample for every format version', () => {
    const versions = new Set(samples.map((f) => read(f).fileFormatVersion))
    for (let v = 1; v <= FILE_FORMAT_VERSION; v++) expect(versions, `no sample of format ${v} in src/test/compat`).toContain(v)
  })

  describe.each(samples)('%s', (file) => {
    const raw = read(file)
    const { doc, notices } = readDocument(structuredClone(raw))
    const saved = JSON.parse(JSON.stringify(doc))

    it('opens with no notices, at the current format', () => {
      expect(notices).toEqual([])
      expect(doc.fileFormatVersion).toBe(FILE_FORMAT_VERSION)
    })

    it('passes the JSON Schema', () => {
      expect(validate(saved) ? [] : validate.errors).toEqual([])
    })

    it('keeps every span and layer', () => {
      expect(spanIds(saved)).toEqual(spanIds(raw))
      expect(saved.layers.length).toBe((raw.layers as unknown[]).length)
    })

    it('survives a save and reopen unchanged', () => {
      const again = readDocument(JSON.parse(JSON.stringify(saved)))
      expect(again.notices).toEqual([])
      expect(JSON.parse(JSON.stringify(again.doc))).toEqual(saved)
    })
  })
})
