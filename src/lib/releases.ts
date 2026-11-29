/**
 * What changed in each named release, newest first. Help's "What's new" shows
 * the latest one, and a dot on the Help menu shows until it has been seen.
 * CHANGELOG.md carries the same notes for anyone reading the repository; a
 * test keeps the two and package.json's version in step (docs/decisions.md,
 * "Release Hygiene").
 *
 * Write each note for an analyst: what they can do now, in a sentence.
 */
export interface Release {
  version: string
  /** YYYY-MM-DD */
  date: string
  notes: string[]
}

export const RELEASES: Release[] = [
  {
    version: '0.2.0',
    date: '2026-11-29',
    notes: [
      'Draw what’s playing with Streams: the kick, the pads, a riser, each on its own row under your form. Streams is new and may still change; files you make with it will keep opening.',
      'Send feedback from the Help menu. It needs no account, and it tells us which version you’re on.',
      'Removing a block that holds analysis now asks first, and says what would go.',
      'Files save as Title_Artist.strata.',
      'If Strata stops with an error, you can send it to us from the error screen.',
    ],
  },
  {
    version: '0.1.0',
    date: '2026-10-01',
    notes: ['The first beta: Segments, the beat grid, Tempo, commentary, the reading view, sharing and export.'],
  },
]

export const LATEST: Release = RELEASES[0]
