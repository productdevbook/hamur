import { join, relative } from "node:path"
import { NO_IGNORE, type Ignore } from "./ignore.ts"
import { listFiles, ScanError } from "./pages.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** A file under `app/islands/`, its own client chunk `#hamur-chunk/<key>`. */
export interface IslandEntry {
  /** The path below `app/islands/` without its extension: `Counter`, `blog/Like`, `vue/Accordion`. */
  name: string
  /** `islands/<name>`, the chunk key `Island` writes as `component="#hamur-chunk/<key>"`. */
  key: string
  file: string
  /** The island library whose folder holds the island; absent for the framework's own. */
  library?: string
}

/** The libraries a folder of `app/islands/` may be named after. */
export const LIBRARY_NAMES: readonly string[] = ["react", "preact", "vue", "svelte", "solid", "angular", "html"]

const COMPONENT_EXTENSIONS = [".tsx", ".jsx", ".vue", ".svelte"]
const NAME = /^[\w-]+(?:\/[\w-]+)*$/

export interface IslandLibraryFiles {
  name: string
  extensions: string[]
}

/**
 * The islands of `<islandsDir>/**` of the app and each layer, highest priority first: the files of a listed library's folder
 * with its extensions, and, with `own`, the other files with the framework's. The app wins for one name; two files of one
 * name in one directory fail naming both from `rootDir`.
 */
export async function scanIslands({
  islandsDirs,
  framework,
  own,
  libraries = [],
  rootDir,
  ignore = NO_IGNORE,
}: {
  islandsDirs: string[]
  framework: string
  /** The extensions of the framework's own islands, for island pages; absent when it has none to scan. */
  own?: string[]
  libraries?: IslandLibraryFiles[]
  rootDir: string
  ignore?: Ignore
}): Promise<IslandEntry[]> {
  const shown = (file: string) => slashPath(relative(rootDir, file))
  const found = new Map<string, IslandEntry>()
  for (const islandsDir of islandsDirs) {
    const listed = new Map<string, IslandEntry>()
    for (const rel of await listFiles(islandsDir, "", undefined, ignore)) {
      const slash = rel.indexOf("/")
      const folder = slash < 0 ? undefined : rel.slice(0, slash)
      const library = libraries.find(({ name }) => name === folder)
      const file = join(islandsDir, rel)
      if (!library && folder !== undefined && folder !== framework && LIBRARY_NAMES.includes(folder))
        throw new ScanError(
          "HAMUR_E1352",
          `${shown(join(islandsDir, folder))}/ holds ${folder} islands, but experimental.islandLibraries does not list ${folder}`,
        )
      const extension = (library ? library.extensions : (own ?? []))
        .toSorted((a, b) => b.length - a.length)
        .find((end) => rel.endsWith(end))
      if (library && !extension) {
        const foreign = COMPONENT_EXTENSIONS.find((end) => rel.endsWith(end))
        if (foreign)
          throw new ScanError(
            "HAMUR_E1353",
            `${shown(file)} is a ${foreign} file in the ${library.name} folder; ${library.name} does not compile ${foreign}`,
          )
      }
      if (!extension) continue
      const name = rel.slice(0, -extension.length)
      if (!NAME.test(name))
        throw new ScanError("HAMUR_E1107", diagnostic("HAMUR_E1107", {}), {
          at: shown(file),
        })
      const existing = listed.get(name)
      if (existing)
        throw new ScanError(
          "HAMUR_E1108",
          diagnostic("HAMUR_E1108", { name, first: shown(existing.file), second: shown(file) }),
        )
      listed.set(name, { name, key: `islands/${name}`, file, ...(library ? { library: library.name } : {}) })
    }
    for (const [name, entry] of listed) if (!found.has(name)) found.set(name, entry)
  }
  return [...found.values()]
}
