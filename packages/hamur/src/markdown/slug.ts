const REMOVED = /[^\p{L}\p{N}\p{M}_\- ]/gu

/** GitHub's heading anchor rule; an empty result is `section`. */
export function slug(text: string): string {
  return text.toLowerCase().replace(REMOVED, "").replace(/ /g, "-") || "section"
}

/** Ids unique within one document: a repeat gets `-1`, `-2`, … in document order. */
export function createSlugger(): (text: string) => string {
  const seen = new Set<string>()
  const counts = new Map<string, number>()
  return (text) => {
    const base = slug(text)
    let count = counts.get(base) ?? 0
    let id = count === 0 ? base : `${base}-${count}`
    while (seen.has(id)) id = `${base}-${++count}`
    counts.set(base, count + 1)
    seen.add(id)
    return id
  }
}
