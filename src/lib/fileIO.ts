import type { StrataDocument } from '@/types/strata'
import { readDocument, DocumentError, type LoadResult } from '@/lib/documentLoad'
import { FILE_FORMAT_VERSION } from '@/lib/migrations'
import { APP_VERSION } from '@/lib/version'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const STRATA_FILE_TYPES = [
  { description: 'Strata Analysis File', accept: { 'application/json': ['.strata'] } },
]

// ---------------------------------------------------------------------------
// Feature detection
// ---------------------------------------------------------------------------

export function supportsFileSystemAccess(): boolean {
  return typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function'
}

// ---------------------------------------------------------------------------
// Parsing & validation
// ---------------------------------------------------------------------------

/**
 * Parses and reads a .strata file's text. Throws a DocumentError (with a
 * message written for the analyst) when the file can't be opened; returns any
 * non-blocking notices alongside the document. See lib/documentLoad.ts.
 */
export function readStrataFile(raw: string): LoadResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new DocumentError('This file isn’t valid JSON, so Strata can’t read it.')
  }
  return readDocument(parsed)
}

/** readStrataFile without the notices — for callers that only need the document. */
export function parseStrataFile(raw: string): StrataDocument {
  return readStrataFile(raw).doc
}

// ---------------------------------------------------------------------------
// Serialization
// ---------------------------------------------------------------------------

// Every save records which build of Strata wrote the file, so a problem found
// in a file later can be traced to the version that produced it.
export function serialize(doc: StrataDocument): string {
  return JSON.stringify({ ...doc, strataVersion: APP_VERSION }, null, 2)
}

export function suggestedFilename(doc: StrataDocument): string {
  return `${fileBaseName(doc)}.strata`
}

// ---------------------------------------------------------------------------
// Open
// ---------------------------------------------------------------------------

/**
 * Opens a .strata file.
 * Chrome/Edge: uses showOpenFilePicker and returns a live file handle for in-place save.
 * Safari/Firefox: falls back to a hidden <input type="file">; handle is null.
 */
export async function openFile(): Promise<LoadResult & { handle: FileSystemFileHandle | null }> {
  if (supportsFileSystemAccess()) {
    const [handle] = await window.showOpenFilePicker!({
      types: STRATA_FILE_TYPES,
      multiple: false,
    })
    const file = await handle.getFile()
    const raw = await file.text()
    return { ...readStrataFile(raw), handle }
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.strata,application/json'
    input.onchange = async () => {
      const file = input.files?.[0]
      if (!file) {
        reject(new Error('No file selected.'))
        return
      }
      try {
        resolve({ ...readStrataFile(await file.text()), handle: null })
      } catch (err) {
        reject(err)
      }
    }
    // oncancel fires in modern browsers when the picker is dismissed
    input.addEventListener('cancel', () => {
      const err = new DOMException('The user aborted a request.', 'AbortError')
      reject(err)
    })
    input.click()
  })
}

// ---------------------------------------------------------------------------
// Save
// ---------------------------------------------------------------------------

/**
 * Writes a document to an existing file handle (in-place save, Chrome/Edge).
 */
export async function writeToHandle(
  handle: FileSystemFileHandle,
  doc: StrataDocument
): Promise<void> {
  const writable = await handle.createWritable()
  await writable.write(serialize(doc))
  await writable.close()
}

/**
 * Downloads a document as a .strata file (fallback save for Safari/Firefox,
 * and the primary path when no file handle exists yet).
 */
export function downloadFile(doc: StrataDocument): void {
  // A generic type, so no browser "helpfully" appends .json to the .strata name.
  downloadBlob(new Blob([serialize(doc)], { type: 'application/octet-stream' }), suggestedFilename(doc))
}

/** Hand the browser a file to save (the download fallback for every export). */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  // Revoked on the next tick: some browsers start the download asynchronously.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** Lowercase words joined by hyphens, accents dropped ("Beyoncé" → "beyonce"). */
function fileSlug(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase()
}

/**
 * A filesystem-safe base name: `[title]_[artist]`, as "opus_eric-prydz". The
 * underscore keeps the two apart, since each part uses hyphens between its
 * words; several artists join with hyphens. With no artist it is the title
 * alone, and with neither, "strata".
 */
export function fileBaseName(doc: Pick<StrataDocument, 'title' | 'artist'>): string {
  const title = fileSlug(doc.title)
  const artist = fileSlug(doc.artist.join(' '))
  return [title, artist].filter(Boolean).join('_') || 'strata'
}

/**
 * Shows the Save As picker (Chrome/Edge) or triggers a download (fallback).
 * Returns the chosen file handle, or null in fallback mode.
 */
export async function saveFileAs(doc: StrataDocument): Promise<FileSystemFileHandle | null> {
  if (supportsFileSystemAccess()) {
    const handle = await window.showSaveFilePicker!({
      suggestedName: suggestedFilename(doc),
      types: STRATA_FILE_TYPES,
    })
    await writeToHandle(handle, doc)
    return handle
  }
  downloadFile(doc)
  return null
}

// ---------------------------------------------------------------------------
// Audio file picking (source linking)
// ---------------------------------------------------------------------------

/**
 * Picks a local audio file for a source of type "local". Plain <input> picker
 * everywhere (no File System Access API) — the file is read-only media, so a
 * writable handle buys nothing. Resolves null on cancel.
 */
/** Ask for a text file (a vocabulary pack, say) and read it; null if cancelled. */
export function pickTextFile(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.onchange = async () => resolve((await input.files?.[0]?.text()) ?? null)
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}

export function pickAudioFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'audio/*'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.addEventListener('cancel', () => resolve(null))
    input.click()
  })
}

// ---------------------------------------------------------------------------
// New document
// ---------------------------------------------------------------------------

/**
 * Creates a minimal empty document for "New file".
 * savedSnapshot is set equal to this document on load, so it starts not-dirty.
 */
export function createEmptyDocument(): StrataDocument {
  const iso = new Date().toISOString()
  return {
    strataVersion: APP_VERSION,
    fileFormatVersion: FILE_FORMAT_VERSION,
    createdAt: iso,
    updatedAt: iso,
    title: 'Untitled Analysis',
    artist: [],
    duration: 0,
    source: { type: 'youtube', url: '', sourceOffset: 0 },
    vocabulary: { spanTypes: [], pointMarkerTypes: [], modes: [] },
    // One layer to start in, so B marks a boundary straight away; a new
    // analysis with no layers had nowhere for the first boundary to go.
    layers: [
      {
        id: crypto.randomUUID(),
        type: 'segmentation',
        label: 'Form',
        visibility: true,
        locked: false,
        fillColorDefault: '#ffffff',
        strokeColorDefault: '#475569',
        displayOrder: 0,
        data: { spans: [] },
      },
    ],
    pointMarkers: [],
  }
}
