import { existsSync } from "node:fs"
import { dirname, join } from "node:path"

/** Where a collection's file is looked for, in `node_modules` of each directory. */
export const collectionCandidates = (prefix: string, full: boolean): string[] => [
  `@iconify-json/${prefix}/icons.json`,
  ...(full ? [`@iconify/json/json/${prefix}.json`] : []),
]

/** The file of a collection, looked for in `node_modules` from `rootDir` up, so a hoisted workspace install is found. */
export function locateCollection(rootDir: string, prefix: string, full: boolean): string | undefined {
  const candidates = collectionCandidates(prefix, full)
  for (let dir = rootDir; ; dir = dirname(dir)) {
    for (const candidate of candidates) {
      const file = join(dir, "node_modules", candidate)
      if (existsSync(file)) return file
    }
    if (dirname(dir) === dir) return undefined
  }
}
