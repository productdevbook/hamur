import { join, sep } from "node:path"
import type { HamurContext } from "./context.ts"

/** The files a build listed for a pattern: every part is scanned below its `cwd`. */
export interface FileMatch {
  parts: Array<{ cwd: string; glob: string }>
  /** Globs of files that do not count. */
  without: string[]
  dot: boolean
  /** A file with one of these names in its path below `cwd` does not count. */
  skipNames: string[]
  skipDirs: string[]
}

/** What a build read that no metafile says: files, and the listings of patterns. */
export interface BuildReads {
  files: Set<string>
  matches: Map<string, { match: FileMatch; found: string[] }>
}

const reads = new WeakMap<HamurContext, BuildReads>()

export function buildReads(hamur: HamurContext): BuildReads {
  let found = reads.get(hamur)
  if (!found) reads.set(hamur, (found = { files: new Set(), matches: new Map() }))
  return found
}

export const noteRead = (hamur: HamurContext, file: string): void => void buildReads(hamur).files.add(file)

const slashes = (path: string) => path.split("\\").join("/")

/** The files of `match`, each with the index of the first part that holds it. */
export async function scanFiles({ parts, without, dot, skipNames, skipDirs }: FileMatch): Promise<Map<string, number>> {
  const excluded = without.map((pattern) => new Bun.Glob(slashes(pattern)))
  const found = new Map<string, number>()
  for (const [index, { cwd, glob }] of parts.entries()) {
    try {
      for await (const name of new Bun.Glob(glob).scan({ cwd, dot, onlyFiles: true })) {
        const file = join(cwd, name)
        const segments = slashes(name).split("/")
        if (
          skipNames.some((skipped) => segments.includes(skipped)) ||
          skipDirs.some((dir) => file.startsWith(dir + sep)) ||
          found.has(file) ||
          excluded.some((pattern) => pattern.match(slashes(file)))
        )
          continue
        found.set(file, index)
      }
    } catch {}
  }
  return found
}

/** `scanFiles`, noted for the build cache: of one match the first listing is kept. */
export async function matchFiles(hamur: HamurContext, match: FileMatch): Promise<Map<string, number>> {
  const found = await scanFiles(match)
  const { matches } = buildReads(hamur)
  const key = JSON.stringify(match)
  if (!matches.has(key)) matches.set(key, { match, found: [...found.keys()] })
  return found
}
