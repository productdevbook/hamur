import { readFile } from "node:fs/promises"
import { basename, join } from "node:path"

export interface GraphFile {
  url: string
  code: string
}

/** Every client JS file the document's module scripts and preloads reach through static imports, in the order reached. */
export async function staticGraph(root: string, html: string): Promise<GraphFile[]> {
  const map = (
    JSON.parse(/<script type="importmap"[^>]*>([^<]*)<\/script>/.exec(html)?.[1] ?? '{"imports":{}}') as {
      imports: Record<string, string>
    }
  ).imports
  const queue = [...html.matchAll(/<script type="module" src="([^"]+)"|<link rel="modulepreload" href="([^"]+)"/g)].map(
    (match) => match[1] ?? match[2]!,
  )
  const seen = new Set<string>()
  const files: GraphFile[] = []
  while (queue.length) {
    const url = queue.shift()!
    if (seen.has(url)) continue
    seen.add(url)
    const code = await readFile(join(root, ".output/public", url), "utf8")
    files.push({ url, code })
    for (const [, specifier] of code.matchAll(/(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]*from\s*)?"([^"]+)"/g)) {
      const next = map[specifier!] ?? (specifier!.startsWith("/") ? specifier : undefined)
      if (next) queue.push(next)
    }
  }
  return files
}

/** The gzip size of each file, largest first. */
export function gzipSizes(files: GraphFile[]): Array<{ url: string; bytes: number }> {
  return files.map(({ url, code }) => ({ url, bytes: Bun.gzipSync(code).length })).toSorted((a, b) => b.bytes - a.bytes)
}

/** Throws over `ceiling` bytes gzipped, naming the page, the sum and each file's gzip size, largest first. */
export function checkCeiling(page: string, files: GraphFile[], ceiling: number): void {
  const sizes = gzipSizes(files)
  const sum = sizes.reduce((total, { bytes }) => total + bytes, 0)
  if (sum < ceiling) return
  throw new Error(
    `${page} loads ${sum} B of JS gzipped, over ${ceiling} B:\n${sizes.map(({ url, bytes }) => `  ${bytes} B  ${url}`).join("\n")}`,
  )
}

/** `file:input` for each file of `files` whose output in the client metafile has an input of Hamur's `src/` ending in one of `sources`. */
export function hamurInputs(metafile: Bun.BuildMetafile, files: GraphFile[], sources: readonly string[]): string[] {
  const byName = new Map(Object.entries(metafile.outputs).map(([path, output]) => [basename(path), output]))
  return files.flatMap(({ url }) =>
    Object.keys(byName.get(basename(url))?.inputs ?? {})
      .filter((input) => sources.some((source) => input.replaceAll("\\", "/").endsWith(`hamur/src/${source}`)))
      .map((input) => `${url}:${input}`),
  )
}
