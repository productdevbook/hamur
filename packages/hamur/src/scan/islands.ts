import { join, relative } from "node:path"
import { NO_IGNORE, type Ignore } from "./ignore.ts"
import { listFiles, ScanError } from "./pages.ts"
import { slashPath } from "../shared/slash-path.ts"

/** A file under `app/islands/`, its own client chunk `#hamur-chunk/<key>`. */
export interface IslandEntry {
  /** The path below `app/islands/` without its extension: `Counter`, `blog/Like`. */
  name: string
  /** `islands/<name>`, the chunk key `Island` writes as `component="#hamur-chunk/<key>"`. */
  key: string
  file: string
  /** The second library whose adapter renders and hydrates the island; absent for the app's own adapter. */
  library?: string
}

const NAME = /^[\w-]+(?:\/[\w-]+)*$/

/** `<islandsDir>/**` with one of `extensions`; two files with one name are an error naming both from `rootDir`. */
export async function scanIslands({
  islandsDir,
  extensions,
  rootDir,
  libraries = [],
  ignore = NO_IGNORE,
}: {
  islandsDir: string
  extensions: string[]
  rootDir: string
  libraries?: Array<{ name: string; extensions: string[] }>
  ignore?: Ignore
}): Promise<IslandEntry[]> {
  const owners = new Map<string, string | undefined>([
    ...extensions.map((end) => [end, undefined] as const),
    ...libraries.flatMap(({ name, extensions: ends }) => ends.map((end) => [end, name] as const)),
  ])
  const sorted = [...owners.keys()].sort((a, b) => b.length - a.length)
  const found = new Map<string, IslandEntry>()
  for (const rel of await listFiles(islandsDir, "", undefined, ignore)) {
    const extension = sorted.find((end) => rel.endsWith(end))
    if (!extension) continue
    const name = rel.slice(0, -extension.length)
    const file = join(islandsDir, rel)
    if (!NAME.test(name))
      throw new ScanError("HAMUR_E1107", `an island's path may hold only letters, digits, "_" and "-"`, {
        at: slashPath(relative(rootDir, file)),
      })
    const existing = found.get(name)
    if (existing)
      throw new ScanError(
        "HAMUR_E1108",
        `Island ${name} is defined twice: ${slashPath(relative(rootDir, existing.file))} and ${slashPath(relative(rootDir, file))}`,
      )
    const library = owners.get(extension)
    found.set(name, { name, key: `islands/${name}`, file, ...(library ? { library } : {}) })
  }
  return [...found.values()]
}
