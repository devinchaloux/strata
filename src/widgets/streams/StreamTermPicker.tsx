/**
 * StreamTermPicker — one browser for Streams' three lists of names
 * (lib/streamVocab.ts): what plays (+ Stream, a stream's ⋯), and a section's
 * way of playing and role (the Inspector). Laid out like a DAW's browser:
 * families down the left, the names in the family under the pointer as a
 * plain list on the right; typing searches every name, each shown with its
 * family; Enter picks the first. A name that matches none becomes one of the
 * file's own, with a one-line definition ("A Definition for Your Own Types").
 */
import { useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { inputClass } from '@/components/Field'
import { slugify } from '@/lib/slug'
import { findStreamTerm, searchStreamVocab, vocabFamilies, type StreamVocabKind } from '@/lib/streamVocab'
import type { VocabTerm } from '@/types/strata'

/** What the search field is called, for a screen reader. */
const SEARCH_LABEL: Record<StreamVocabKind, string> = { instrument: 'Search stream names', playing: 'Search ways of playing', role: 'Search roles' }

export interface PickedTerm {
  id: string | null
  label: string
  /** A name of the file's own, to add to its vocabulary before using it. */
  own?: VocabTerm
}

export function StreamTermPicker({
  kind,
  own,
  trigger,
  current,
  allowNone,
  onPick,
  align = 'start',
  open: openProp,
  onOpenChange,
}: {
  kind: StreamVocabKind
  /** The file's own names in this list. */
  own: VocabTerm[]
  trigger: ReactNode
  /** The id picked now, marked in the list. */
  current?: string | null
  /** Offer "None" first, to clear the name. */
  allowNone?: boolean
  onPick: (picked: PickedTerm) => void
  align?: 'start' | 'end'
  /** Opened from outside (the right-click menu's Playing… and Role…), when given. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}) {
  const families = [...vocabFamilies(kind).map((g) => ({ group: g.group, color: g.color, terms: g.terms })), ...(own.length ? [{ group: 'This file', color: undefined, terms: own.map((o) => ({ id: o.id, label: o.label })) }] : [])]
  const [openOwn, setOpenOwn] = useState(false)
  const open = openProp ?? openOwn
  const setOpen = (o: boolean) => {
    setOpenOwn(o)
    onOpenChange?.(o)
  }
  const [query, setQuery] = useState('')
  const [definition, setDefinition] = useState('')
  const [family, setFamily] = useState(families[0]?.group ?? '')
  const hits = searchStreamVocab(kind, query, own)
  const newId = slugify(query)
  const isNew = !!newId && !findStreamTerm(kind, newId, own)
  const shown = families.find((f) => f.group === family) ?? families[0]

  const pick = (p: PickedTerm) => {
    onPick(p)
    setOpen(false)
    setQuery('')
    setDefinition('')
  }
  const row = 'flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left text-[12px] hover:bg-accent focus:bg-accent focus:outline-none'
  const mark = (id: string) => (id === current ? 'font-semibold' : '')

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align={align} className="flex w-[min(30rem,calc(100vw-2rem))] flex-col gap-1.5 p-2 text-xs">
        <input
          autoFocus
          aria-label={SEARCH_LABEL[kind]}
          className={inputClass}
          placeholder="Search, or type a name of your own"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || !query.trim()) return
            e.preventDefault()
            if (hits[0]) pick({ id: hits[0].id, label: hits[0].label })
          }}
        />
        {query.trim() ? (
          <div className="max-h-72 overflow-y-auto" role="listbox" aria-label="Matching names">
            {hits.map((term) => (
              <button key={term.id} type="button" role="option" aria-selected={term.id === current} className={`${row} ${mark(term.id)}`} onClick={() => pick({ id: term.id, label: term.label })}>
                <span className="truncate">{term.label}</span>
                <span className="shrink-0 text-[11px] text-muted-foreground">{term.family ?? 'This file'}</span>
              </button>
            ))}
            {!hits.length && !isNew && <p className="px-2 py-1 text-muted-foreground">No match</p>}
          </div>
        ) : (
          <div className="flex h-72 min-h-0 gap-1">
            <div className="flex w-52 shrink-0 flex-col overflow-y-auto border-r border-border pr-1" role="tablist" aria-label="Families" aria-orientation="vertical">
              {allowNone && (
                <button type="button" className={`${row} ${current ? '' : 'font-semibold'}`} onClick={() => pick({ id: null, label: '' })}>
                  <span className="text-muted-foreground">None</span>
                </button>
              )}
              {families.map((f) => (
                <button
                  key={f.group}
                  type="button"
                  role="tab"
                  aria-selected={f.group === shown?.group}
                  className={`${row} ${f.group === shown?.group ? 'bg-accent font-medium' : ''}`}
                  onMouseEnter={() => setFamily(f.group)}
                  onFocus={() => setFamily(f.group)}
                  onClick={() => setFamily(f.group)}
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    {kind === 'instrument' && <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: f.color ?? 'var(--ink-faint)' }} />}
                    <span className="truncate">{f.group}</span>
                  </span>
                  <ChevronRight size={11} className="shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
            <div className="min-w-0 flex-1 overflow-y-auto" role="listbox" aria-label={`${shown?.group ?? ''} names`}>
              {shown?.terms.map((term) => (
                <button key={term.id} type="button" role="option" aria-selected={term.id === current} className={`${row} ${mark(term.id)}`} onClick={() => pick({ id: term.id, label: term.label })}>
                  <span className="truncate">{term.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {isNew && (
          <form
            className="flex flex-col gap-1 border-t border-border pt-1.5"
            onSubmit={(e) => {
              e.preventDefault()
              const text = definition.trim()
              pick({ id: newId, label: query.trim(), own: { id: newId, label: query.trim(), kind: 'span', ...(text ? { description: text } : {}) } })
            }}
          >
            <label htmlFor={`new-${kind}-definition`} className="font-medium text-foreground">
              Add “{query.trim()}”. What is it?
            </label>
            <input id={`new-${kind}-definition`} className={inputClass} placeholder="One line, optional" value={definition} onChange={(e) => setDefinition(e.target.value)} />
            <button type="submit" className="self-end rounded border border-border px-2 py-0.5 font-medium hover:bg-accent">
              Add
            </button>
          </form>
        )}
      </PopoverContent>
    </Popover>
  )
}
