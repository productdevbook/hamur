import type { DevAnalyzeReport, DevAnalyzeRoute } from "hamur/kit"

type Chunk = DevAnalyzeReport["client"]["chunks"][number]

export interface Size {
  bytes: number
  gzip: number
}

/** A row of a comparison: the size in each run (absent where the chunk or route does not exist) and `after - before`. */
export interface Delta {
  name: string
  before?: Size
  after?: Size
  bytes: number
  gzip: number
}

export interface Comparison {
  chunks: Delta[]
  routes: Delta[]
  bytes: number
  gzip: number
}

const HASHED = /^(.*)-[0-9a-z]{8}(\.m?js)$/i

/** A chunk's name across builds: its import map key, else its file without the content hash, else (for the anonymous `chunk-<hash>.js`) its largest module. */
export function chunkName(chunk: Chunk): string {
  if (chunk.key) return chunk.key
  const base = chunk.file.slice(chunk.file.lastIndexOf("/") + 1)
  const hashed = HASHED.exec(base)
  if (hashed && hashed[1] !== "chunk") return `${hashed[1]}${hashed[2]}`
  const largest = chunk.packages
    .flatMap((pkg) => pkg.modules)
    .reduce<{ path: string; bytes: number } | undefined>(
      (best, module) => (!best || module.bytes > best.bytes ? module : best),
      undefined,
    )
  return largest ? largest.path : chunk.file
}

/** Each chunk of a target by `chunkName`, a repeated name numbered `name (2)` in file order. */
export function namedChunks(chunks: readonly Chunk[]): Map<string, Size> {
  const named = new Map<string, Size>()
  for (const chunk of [...chunks].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0))) {
    const base = chunkName(chunk)
    let name = base
    for (let n = 2; named.has(name); n++) name = `${base} (${n})`
    named.set(name, { bytes: chunk.bytes, gzip: chunk.gzip })
  }
  return named
}

function delta(before: Map<string, Size>, after: Map<string, Size>): Delta[] {
  const rows = [...new Set([...before.keys(), ...after.keys()])].map((name): Delta => {
    const a = before.get(name)
    const b = after.get(name)
    return {
      name,
      ...(a ? { before: a } : {}),
      ...(b ? { after: b } : {}),
      bytes: (b?.bytes ?? 0) - (a?.bytes ?? 0),
      gzip: (b?.gzip ?? 0) - (a?.gzip ?? 0),
    }
  })
  return rows.sort((a, b) => Math.abs(b.bytes) - Math.abs(a.bytes) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

const routeSizes = (routes: readonly DevAnalyzeRoute[]): Map<string, Size> =>
  new Map(routes.map((route) => [route.path, { bytes: route.bytes, gzip: route.gzip }]))

/** The size change from `base` to `next`, per chunk and per route (first-load JS), every row of either run, the largest change first. */
export function compareRuns(base: DevAnalyzeReport, next: DevAnalyzeReport): Comparison {
  return {
    chunks: delta(namedChunks(base.client.chunks), namedChunks(next.client.chunks)),
    routes: delta(routeSizes(base.routes), routeSizes(next.routes)),
    bytes: next.client.bytes - base.client.bytes,
    gzip: next.client.gzip - base.client.gzip,
  }
}

/** `+1.2 KB`, `-300 B`, `0 B`. */
export function formatDelta(bytes: number): string {
  if (bytes === 0) return "0 B"
  const size = Math.abs(bytes)
  const text =
    size < 1024
      ? `${size} B`
      : size < 1024 * 1024
        ? `${(size / 1024).toFixed(1)} KB`
        : `${(size / 1024 / 1024).toFixed(1)} MB`
  return `${bytes > 0 ? "+" : "-"}${text}`
}

/** A larger bundle is worse: `up` (red), `down` (green) or `same`. */
export const trend = (bytes: number): "up" | "down" | "same" => (bytes > 0 ? "up" : bytes < 0 ? "down" : "same")
