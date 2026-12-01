/**
 * Picking a local audio file again. A file made from an audio file keeps only
 * its name; the browser can't reopen it, so the analyst picks it once each
 * visit. Used by the play bar's Locate button and the hint above the diagram.
 */
import { pickAudioFile } from '@/lib/fileIO'
import { useDocumentStore } from './documentStore'
import { useUIStore } from './uiStore'

export async function locateAudio(): Promise<void> {
  const file = await pickAudioFile()
  const doc = useDocumentStore.getState().document
  if (!file || !doc) return
  useUIStore.getState().setAudioFile(file)
  // The analyst chose this file; if its name differs from the stored
  // reference, the stored reference follows it.
  if (doc.source.filename !== file.name) {
    useDocumentStore.getState().updateMeta({ source: { ...doc.source, filename: file.name } })
  }
}
