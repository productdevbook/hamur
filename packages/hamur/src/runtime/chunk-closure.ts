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
  const seen = new Uint8Array(chunks?.urls.length ?? 0)
  // Each pair holds a chunk index and its next edge. Reuse the stack across roots.
  const stack: number[] = []
  for (const url of urls) {
    if (url === manifest.entry) continue
    const root = index?.get(url)
    if (root === undefined) {
      if (!kept.has(url)) out.push(url)
      kept.add(url)
      continue
    }
    if (seen[root]) continue
    seen[root] = 1
    stack.push(root, 0)
    while (stack.length) {
      const top = stack.length - 2
      const at = stack[top]!
      const next = stack[top + 1]!
      const edges = chunks!.imports[at]
      if (edges && next < edges.length) {
        stack[top + 1] = next + 1
        const to = edges[next]!
        if (seen[to]) continue
        seen[to] = 1
        stack.push(to, 0)
      } else {
        stack.pop()
        stack.pop()
        out.push(chunks!.urls[at]!)
      }
    }
  }
  return out
}
