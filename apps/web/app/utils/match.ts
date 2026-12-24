const stem = (word: string): string => (word.length > 4 ? word.replace(/(ing|es|e|s)$/, "") : word)

const wordsOf = (text: string): string[] => text.toLowerCase().split(/[^a-z0-9$]+/)

/** How well a name, or the group it is in, answers what was typed; 0 is not at all. */
export function score(name: string, group: string, typed: string): number {
  const text = name.toLowerCase()
  const query = typed.trim().toLowerCase()
  const start = stem(query)
  if (text === query) return 6
  if (text.startsWith(start)) return 5
  if (wordsOf(text).some((word) => word.startsWith(start))) return 4
  if (text.includes(start)) return 3
  return start.length > 2 && group.toLowerCase().includes(start) ? 1 : 0
}

/** The items that answer `typed`, the best first, in their own order where they answer equally well. */
export function best<T>(items: T[], typed: string, textOf: (item: T) => [name: string, group: string]): T[] {
  return items
    .map((item, at) => ({ item, at, points: score(...textOf(item), typed) }))
    .filter(({ points }) => points)
    .sort((a, b) => b.points - a.points || a.at - b.at)
    .map(({ item }) => item)
}

const pairsOf = (text: string): Set<string> => new Set([...text].slice(1).map((char, at) => text[at] + char))

function likeness(a: string, b: string): number {
  if (a.length > 3 && b.startsWith(a)) return 0.95
  const [left, right] = [pairsOf(a), pairsOf(b)]
  return (2 * left.intersection(right).size) / (left.size + right.size || 1)
}

const CLOSE = 0.45

/** The items whose name has a word written much like `typed`. */
export function near<T>(items: T[], typed: string, nameOf: (item: T) => string, limit = 4): T[] {
  if (typed.length < 4) return []
  return items
    .map((item) => ({
      item,
      points: Math.max(...wordsOf(nameOf(item)).map((word) => likeness(word, typed.toLowerCase()))),
    }))
    .filter(({ points }) => points > CLOSE)
    .sort((a, b) => b.points - a.points)
    .slice(0, limit)
    .map(({ item }) => item)
}
