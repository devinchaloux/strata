/**
 * Colours and row geometry for the tempo figure (./figure.tsx), kept apart
 * from the components so the figure module exports components only.
 */
import { TEMPO_LANE_HEIGHT, type TempoView } from '@/lib/tempoLane'
import type { TempoLayer } from '@/types/strata'

/** Height of the deviation band, under the tempo, when it is shown. */
export const DEVIATION_HEIGHT = 40

/** Every colour the tempo figure uses. */
export interface TempoTheme {
  ink: string
  inkFaint: string
  smooth: string
  map: string
}

export const EDITOR_TEMPO_THEME: TempoTheme = {
  ink: 'var(--ink-primary)',
  inkFaint: 'var(--ink-faint)',
  smooth: '#2563eb',
  map: '#b45309',
}

/** For export: literal colours, matching the Segments print theme's inks. */
export const PRINT_TEMPO_THEME: TempoTheme = {
  ink: '#334155',
  inkFaint: '#94a3b8',
  smooth: '#2563eb',
  map: '#b45309',
}

/** Whether a row draws the tempo band: unless deviation is all it shows. */
export function showsTempo(layer: TempoLayer): boolean {
  const show = layer.data?.display?.show ?? ['marked']
  return !(show.length === 1 && show[0] === 'deviation')
}

/** A tempo row's height: the tempo band, the deviation band, or both. */
export function tempoRowHeight(layer: TempoLayer): number {
  const dev = (layer.data?.display?.show ?? []).includes('deviation')
  return (showsTempo(layer) ? TEMPO_LANE_HEIGHT : 0) + (dev ? DEVIATION_HEIGHT : 0)
}

/** Where a row's two bands sit: null for a band it doesn't show. */
export function bandTops(layer: TempoLayer): { tempoTop: number | null; devTop: number | null } {
  const show = layer.data.display?.show ?? ['marked']
  const tempoTop = showsTempo(layer) ? 0 : null
  const devTop = show.includes('deviation') ? (tempoTop === null ? 0 : TEMPO_LANE_HEIGHT) : null
  return { tempoTop, devTop }
}

/** Whether a view has anything to draw. */
export function viewHasLines(view: TempoView): boolean {
  return view.marked.length + view.smoothed.length + view.deviations.length + view.map.length > 0
}
