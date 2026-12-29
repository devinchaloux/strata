/**
 * What a bar tool acts on, for every place that offers one: Segments' Bars ▾
 * and Tempo's Normalize… (docs/decisions.md, "Tools Reach Across Widgets").
 */
import { segmentSpans } from './layers'
import type { Layer, Span } from '@/types/strata'

/** The bar layer's bars in time order: the selected ones, or every bar when none are selected. */
export function barsActedOn(barLayer: Layer, selectedIds: string[]): { all: Span[]; selected: Span[]; bars: Span[] } {
  const all = [...segmentSpans(barLayer)].sort((a, b) => a.startTime - b.startTime)
  const selected = all.filter((s) => selectedIds.includes(s.id))
  return { all, selected, bars: selected.length ? selected : all }
}
