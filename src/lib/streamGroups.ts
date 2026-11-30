/**
 * Making groups of streams directly (docs/decisions.md, "Streams Are Made of
 * Sections"): the selected streams into a new group (⌘G), or every stream
 * into a group named after its family (Group by family). A group is named
 * after its streams' family when they share one ("Synths"), else "Group 1",
 * "Group 2"…; a double-click on its name renames it.
 *
 * Pure functions; the store's applyStreams applies them.
 */
import type { StrataDocument, StreamsLayer } from '@/types/strata'
import { addGroup, moveStreamBeside, orderedStreams, streamGroups, streamTerm, updateStream } from '@/lib/streams'

/** The family a stream's name comes from, if it has a built-in one. */
function familyOf(doc: StrataDocument, layer: StreamsLayer): { name: string; color?: string } | null {
  const term = streamTerm(layer.data.type, doc.vocabulary.streamTypes)
  return term?.family ? { name: term.family, color: term.color } : null
}

/** "Group 1", "Group 2"…: the first not taken. */
function nextGroupName(doc: StrataDocument): string {
  const taken = new Set(streamGroups(doc).map((g) => g.label))
  let n = 1
  while (taken.has(`Group ${n}`)) n++
  return `Group ${n}`
}

/**
 * The streams moved, in their present order, into a new group placed where
 * the first of them was. Returns the group's id, or null for fewer than two.
 */
export function groupStreams(doc: StrataDocument, layerIds: string[], colorOf: (id: string) => string): { doc: StrataDocument; groupId: string | null } {
  const order = orderedStreams(doc)
  const members = order.filter((l) => layerIds.includes(l.id))
  if (members.length < 2) return { doc, groupId: null }
  const families = new Set(members.map((l) => familyOf(doc, l)?.name ?? null))
  const shared = families.size === 1 ? [...families][0] : null
  const fam = shared ? familyOf(doc, members[0]) : null
  const made = addGroup(doc, shared ?? nextGroupName(doc), fam?.color ?? colorOf(members[0].id))
  let next = made.doc
  for (const l of members) next = updateStream(next, l.id, { group: made.groupId })
  // Keep them together, in their order, starting from the first.
  for (let i = 1; i < members.length; i++) next = moveStreamBeside(next, members[i].id, members[i - 1].id, 'after')
  return { doc: next, groupId: made.groupId }
}

/**
 * Every stream with a built-in family put in a group named after it, made
 * when there is none: all the synths together. A stream already in a group
 * of another name, or of no family, stays where it is.
 */
export function groupByFamily(doc: StrataDocument): { doc: StrataDocument; moved: number } {
  let next = doc
  let moved = 0
  for (const l of orderedStreams(doc)) {
    const fam = familyOf(next, l)
    if (!fam) continue
    const current = streamGroups(next).find((g) => g.id === l.data.group)
    if (current) continue
    let group = streamGroups(next).find((g) => g.label === fam.name)
    if (!group) {
      const made = addGroup(next, fam.name, fam.color ?? '#475569')
      next = made.doc
      group = streamGroups(next).find((g) => g.id === made.groupId)!
    }
    const last = orderedStreams(next).filter((x) => x.data.group === group!.id).pop()
    next = updateStream(next, l.id, { group: group.id })
    if (last) next = moveStreamBeside(next, l.id, last.id, 'after')
    moved++
  }
  return { doc: next, moved }
}
