import type { Head, HeadEntry, HeadInput } from "hamur/app"

interface Mounted {
  rank: number
  input: HeadInput
  entry: HeadEntry
}

const mounted = new WeakMap<Head, Set<Mounted>>()
let ranks = 0

/** Render order, parent first: a component takes one the first time it renders. */
export const nextRank = (): number => ++ranks

/** Layout effects run child first; an entry pushed after entries of a higher rank goes in front of them, so a page still wins over its layout. */
export function mountHead(head: Head, rank: number, input: HeadInput): HeadEntry {
  const live = mounted.get(head) ?? new Set<Mounted>()
  mounted.set(head, live)
  const later = [...live].filter((other) => other.rank > rank).sort((a, b) => a.rank - b.rank)
  for (const other of later) other.entry.dispose()
  const self: Mounted = { rank, input, entry: head.push(input) }
  for (const other of later) other.entry = head.push(other.input)
  live.add(self)
  return {
    patch(next) {
      self.input = next
      self.entry.patch(next)
    },
    dispose() {
      self.entry.dispose()
      live.delete(self)
    },
  }
}
