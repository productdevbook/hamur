function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++)
      row[j] = Math.min(previous[j]! + 1, row[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    previous = row
  }
  return previous[b.length]!
}

/** The known key that `key` is most likely a misspelling of: equal ignoring case, else within edit distance 2. */
export function suggest(key: string, names: readonly string[]): string | undefined {
  const lower = key.toLowerCase()
  let best: { name: string; score: number } | undefined
  for (const name of names) {
    const score = name.toLowerCase() === lower ? 0 : distance(lower, name.toLowerCase())
    if (score <= 2 && (!best || score < best.score)) best = { name, score }
  }
  return best?.name
}
