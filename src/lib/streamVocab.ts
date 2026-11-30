/**
 * Streams' three lists of names (widgets/streams.md §3; docs/decisions.md,
 * "Streams Are Made of Sections"):
 *
 * - **What plays**, a stream's type: instruments, voices and sounds, in
 *   families laid out the way a DAW's browser files them.
 * - **Ways of playing**, a section's type: how the stream plays there
 *   (pizzicato, open, fill).
 * - **Roles**, a section's role: what it does in the texture (melody,
 *   countermelody, bass line).
 *
 * A file can add its own to each (vocabulary.streamTypes, streamPlaying,
 * streamRoles). A file stores ids, never wording, so a term can be relabelled
 * here without breaking a file; a term that leaves a list stays in LEGACY, so
 * files that use it still name it.
 */
import { slugify } from '@/lib/slug'
import type { StrataDocument, VocabTerm } from '@/types/strata'

export type StreamVocabKind = 'instrument' | 'playing' | 'role'

export interface StreamTerm {
  id: string
  label: string
}

export interface StreamFamily {
  group: string
  /** What a stream of this family is drawn in when it isn't in a group. Instruments only. */
  color?: string
  terms: StreamTerm[]
}

/** Terms from labels, each id the label's slug unless given as `Label=id` (a relabelled term keeping its first id). */
function t(...labels: string[]): StreamTerm[] {
  return labels.map((raw) => {
    const [label, id] = raw.split('=')
    return { id: id ?? slugify(label) ?? label.toLowerCase(), label }
  })
}

// ── What plays ──

export const STREAM_LIBRARY: StreamFamily[] = [
  { group: 'Drums', color: '#92400e', terms: t('Kick', 'Snare', 'Rimshot', 'Clap=claps', 'Snap=snaps', 'Hi-hat', 'Ride', 'Crash', 'Toms', 'Drum kit', 'Drum loop') },
  { group: 'Percussion', color: '#7c2d12', terms: t('Shaker', 'Tambourine', 'Congas', 'Bongos', 'Cowbell', 'Woodblock', 'Triangle', 'Timpani', 'Orchestral percussion', 'Percussion') },
  { group: 'Bass', color: '#4338ca', terms: t('Bass', 'Electric bass', 'Synth bass', 'Sub-bass', '808 bass=808') },
  { group: 'Synth lead', color: '#0f766e', terms: t('Synth lead=lead-synth', 'Supersaw lead', 'Synth pluck=pluck', 'Synth stab=stab') },
  {
    group: 'Synths',
    color: '#0e7490',
    terms: t('Synth pad=pad', 'Synth chords', 'Supersaw', 'Synth drone=drone', 'Synth texture', 'Synth arpeggio=arpeggio', 'Synth sequence', 'Gated synth', 'Synth'),
  },
  { group: 'Keys', color: '#7c3aed', terms: t('Piano', 'Electric piano', 'Organ', 'Clavinet', 'Harpsichord', 'Celesta', 'Keys') },
  { group: 'Mallets', color: '#a21caf', terms: t('Vibraphone', 'Marimba', 'Xylophone', 'Glockenspiel', 'Tubular bells') },
  {
    group: 'Guitar and plucked',
    color: '#b45309',
    terms: t('Electric guitar', 'Acoustic guitar', 'Lead guitar', 'Rhythm guitar', 'Distorted guitar', 'Slide guitar', 'Banjo', 'Mandolin', 'Ukulele', 'Harp'),
  },
  { group: 'Strings', color: '#9f1239', terms: t('Violin', 'Viola', 'Cello', 'Double bass', 'Solo strings', 'Strings', 'String pad') },
  { group: 'Brass', color: '#a16207', terms: t('Trumpet', 'Flugelhorn', 'Trombone', 'Horn', 'Baritone', 'Euphonium', 'Tuba', 'Brass section', 'Brass stab') },
  { group: 'Winds', color: '#15803d', terms: t('Flute', 'Piccolo', 'Clarinet', 'Oboe', 'Bassoon', 'Alto sax', 'Tenor sax', 'Baritone sax', 'Saxophone', 'Woodwinds') },
  { group: 'Voices', color: '#0369a1', terms: t('Lead vocal', 'Backing vocals', 'Harmony vocal', 'Choir', 'Rap vocal', 'Spoken word', 'Vocal chop', 'Vocal pad', 'Ad-libs') },
  {
    group: 'FX',
    color: '#be123c',
    terms: t('Riser', 'Downlifter', 'Sweep', 'Filter sweep', 'Reverse cymbal', 'Impact', 'Orchestra hit', 'Siren', 'Noise', 'Reverse', 'Sample', 'Field recording'),
  },
  { group: 'Ensembles', color: '#475569', terms: t('Rhythm section', 'Horn section', 'Big band', 'Orchestra', 'Tutti', 'Continuo', 'String quartet', 'Soloist') },
]

/**
 * Names the first list had that are now a way of playing instead (a Snare
 * stream with Roll sections, a Strings stream with Pizzicato ones). Files that
 * use them still show them; the menus no longer offer them.
 */
const LEGACY: Array<StreamTerm & { family: string }> = [
  { id: 'snare-roll', label: 'Snare roll', family: 'Drums' },
  { id: 'pizzicato-strings', label: 'Pizzicato strings', family: 'Strings' },
]

// ── How it plays ──

export const PLAYING_LIBRARY: StreamFamily[] = [
  { group: 'General', terms: t('Sustained', 'Staccato', 'Legato', 'Muted', 'Accented', 'Trill', 'Glissando') },
  { group: 'Strings', terms: t('Arco', 'Pizzicato', 'Tremolo', 'Harmonics') },
  { group: 'Drums', terms: t('Open', 'Closed', 'Fill', 'Roll', 'Ghost notes', 'Half-time', 'Double-time') },
  { group: 'Production', terms: t('Filtered', 'Sidechained', 'Chopped', 'Reversed') },
]

// ── What it does ──

export const ROLE_LIBRARY: StreamFamily[] = [
  { group: 'Line', terms: t('Melody', 'Countermelody', 'Hook', 'Riff', 'Ostinato', 'Bass line', 'Inner voice', 'Pedal point') },
  { group: 'Support', terms: t('Comping', 'Accompaniment') },
  { group: 'Foreground', terms: t('Solo', 'Call', 'Response', 'Anthem') },
]

const LIBRARIES: Record<StreamVocabKind, StreamFamily[]> = { instrument: STREAM_LIBRARY, playing: PLAYING_LIBRARY, role: ROLE_LIBRARY }

/** What each list is called on screen. */
export const VOCAB_NAMES: Record<StreamVocabKind, string> = { instrument: 'What plays', playing: 'Playing', role: 'Role' }

type Found = StreamTerm & { family?: string; color?: string; definition?: string }

const BUILT_IN: Record<StreamVocabKind, Map<string, Found>> = {
  instrument: new Map([
    ...STREAM_LIBRARY.flatMap((g) => g.terms.map((term) => [term.id, { ...term, family: g.group, color: g.color }] as const)),
    ...LEGACY.map((l) => [l.id, { id: l.id, label: l.label, family: l.family, color: STREAM_LIBRARY.find((g) => g.group === l.family)?.color }] as const),
  ]),
  playing: new Map(PLAYING_LIBRARY.flatMap((g) => g.terms.map((term) => [term.id, { ...term, family: g.group }] as const))),
  role: new Map(ROLE_LIBRARY.flatMap((g) => g.terms.map((term) => [term.id, { ...term, family: g.group }] as const))),
}
const LEGACY_IDS = new Set(LEGACY.map((l) => l.id))

/** The families a picker offers for a list (the legacy names aren't offered). */
export function vocabFamilies(kind: StreamVocabKind): StreamFamily[] {
  return LIBRARIES[kind]
}

/** A name in a list: built in, or one of the file's own. */
export function findStreamTerm(kind: StreamVocabKind, id: string | null | undefined, own: VocabTerm[] = []): Found | undefined {
  if (!id) return undefined
  const b = BUILT_IN[kind].get(id)
  if (b) return b
  const o = own.find((x) => x.id === id)
  return o ? { id: o.id, label: o.label, definition: o.description } : undefined
}

/** Names in a list matching `query`, best match first: built in (not legacy), then the file's own. */
export function searchStreamVocab(kind: StreamVocabKind, query: string, own: VocabTerm[] = []): Found[] {
  const q = query.trim().toLowerCase()
  const builtIn = [...BUILT_IN[kind].values()].filter((x) => !LEGACY_IDS.has(x.id))
  const all: Found[] = [...builtIn, ...own.filter((o) => !BUILT_IN[kind].has(o.id)).map((o) => ({ id: o.id, label: o.label, definition: o.description }))]
  if (!q) return all
  return all
    .map((x) => ({ x, i: x.label.toLowerCase().indexOf(q) }))
    .filter(({ i }) => i >= 0)
    .sort((a, b) => a.i - b.i || a.x.label.localeCompare(b.x.label))
    .map(({ x }) => x)
}

/** Where a file keeps its own names for each list. */
export const OWN_FIELD: Record<StreamVocabKind, 'streamTypes' | 'streamPlaying' | 'streamRoles'> = {
  instrument: 'streamTypes',
  playing: 'streamPlaying',
  role: 'streamRoles',
}

/** The document with a name of its own added to a list, unless it is there already. */
export function withOwnTerm(doc: StrataDocument, kind: StreamVocabKind, term: VocabTerm): StrataDocument {
  const field = OWN_FIELD[kind]
  const list = doc.vocabulary[field] ?? []
  if (list.some((t) => t.id === term.id)) return doc
  return { ...doc, vocabulary: { ...doc.vocabulary, [field]: [...list, term] } }
}
