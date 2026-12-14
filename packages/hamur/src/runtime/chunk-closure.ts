import type { Manifest } from "../build/context.ts"

type Chunks = NonNullable<Manifest["chunks"]>

const positions = new WeakMap<Chunks, Map<string, number>>()

/** The position of each URL of `chunks`. */
export function positionsOf(chunks: Chunks): Map<string, number> {
  let found = positions.get(chunks)
  if (!found) positions.set(chunks, (found = new Map(chunks.urls.map((url, at) => [url, at]))))
  return found
}

/**
 * `urls` with the client JS files each imports statically, from `manifest.chunks`: a file's imports before it, each file once, the entry
 * left out. A URL that `chunks` does not list is kept where it is, with no imports.
 */
export function chunkClosure(manifest: Pick<Manifest, "entry" | "chunks">, urls: readonly string[]): string[] {
  const { chunks } = manifest
  const index = chunks ? positionsOf(chunks) : undefined
  const out: string[] = []
  const kept = new Set<string>()
  const seen = new Set<number>()
  for (const url of urls) {
    if (url === manifest.entry) continue
    const root = index?.get(url)
    if (root === undefined) {
      if (!kept.has(url)) out.push(url)
      kept.add(url)
      continue
    }
    if (seen.has(root)) continue
    seen.add(root)
    const stack: Array<[number, number]> = [[root, 0]]
    while (stack.length) {
      const top = stack[stack.length - 1]!
      const [at, next] = top
      const edges = chunks!.imports[at] ?? []
      if (next < edges.length) {
        top[1]++
        const to = edges[next]!
        if (seen.has(to)) continue
        seen.add(to)
        stack.push([to, 0])
      } else {
        stack.pop()
        out.push(chunks!.urls[at]!)
      }
    }
  }
  return out
}
