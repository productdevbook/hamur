import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"
import { exportedNames, ScanError } from "./pages.ts"
import type { ParamMatcherEntry } from "./types.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const MATCHER_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const MATCHER_FILE = /^(.+?)\.(?:ts|mts|js|mjs)$/
const IGNORED_FILE = /\.(test|spec)\.[^/]+$|\.d\.ts$/

export interface ScanParamsOptions {
  /** The `app/params` folders, highest priority first. */
  paramsDirs: string[]
  rootDir?: string
}

/** The `app/params/<name>.ts` files, each checked to export `match`, read with nothing imported. */
export async function scanParams({ paramsDirs, rootDir }: ScanParamsOptions): Promise<ParamMatcherEntry[]> {
  const shown = (file: string) => slashPath(rootDir ? relative(rootDir, file) : file)
  const found = new Map<string, ParamMatcherEntry>()
  for (const dir of paramsDirs) {
    let entries
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue
      throw error
    }
    const own = new Map<string, string>()
    const names = entries
      .filter((entry) => entry.isFile() && !entry.name.startsWith(".") && !IGNORED_FILE.test(entry.name))
      .map((entry) => entry.name)
      .sort()
    for (const file of names) {
      const name = MATCHER_FILE.exec(file)?.[1]
      if (name === undefined) continue
      const path = join(dir, file)
      if (!MATCHER_NAME.test(name))
        throw new ScanError("HAMUR_E1109", diagnostic("HAMUR_E1109", { pattern: String(MATCHER_NAME) }), {
          at: shown(path),
        })
      const other = own.get(name)
      if (other)
        throw new ScanError(
          "HAMUR_E1110",
          diagnostic("HAMUR_E1110", { name, first: shown(other), second: shown(path) }),
        )
      own.set(name, path)
      if (!(await exportedNames(path)).includes("match"))
        throw new ScanError("HAMUR_E1111", diagnostic("HAMUR_E1111", { file: shown(path) }))
    }
    for (const [name, file] of own) if (!found.has(name)) found.set(name, { name, file })
  }
  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name))
}
