import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"
import type { HamurContext } from "hamur/kit"
import type { Dialect } from "../types.ts"
import { readSqlTables } from "./queries.ts"

/** A table named by SQL in a server file of the app: its absolute path, the path shown from the root, the line and the name as written. */
export interface AppSqlTable {
  path: string
  file: string
  line: number
  table: string
}

const DIALECTS: Dialect[] = ["sqlite", "postgres", "mysql"]

export async function typescriptFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => [])
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts"))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => !relative(dir, path).split(/[\\/]/).includes("node_modules"))
    .sort()
}

/** The tables the tagged templates under `serverDir` and the server folder of each layer name, read under every dialect. */
export async function readAppSqlTables(hamur: HamurContext): Promise<AppSqlTable[]> {
  const { rootDir, serverDir, layers } = hamur.options
  const found: AppSqlTable[] = []
  for (const dir of new Set([serverDir, ...layers.map((layer) => layer.serverDir)])) {
    for (const path of await typescriptFiles(dir)) {
      const source = await Bun.file(path).text()
      const file = relative(rootDir, path).split("\\").join("/")
      const seen = new Set<string>()
      for (const dialect of DIALECTS)
        for (const { line, table } of readSqlTables(source, dialect)) {
          const key = line + ":" + table
          if (seen.has(key)) continue
          seen.add(key)
          found.push({ path, file, line, table })
        }
    }
  }
  return found
}
