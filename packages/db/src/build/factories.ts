import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { DiagnosticError, addTemplate, type HamurContext } from "hamur/kit"
import type { Dialect, ResolvedDbOptions } from "../types.ts"
import { loadMigrations, shown } from "./migrations.ts"
import { readSchema } from "./schema.ts"
import { HAMUR_E5525 } from "../diagnostics/HAMUR_E5525.ts"

const FILE = /^(.+)\.(ts|mts|js|mjs)$/
const IGNORED_FILE = /\.(test|spec)\.[^/]+$|\.d\.m?ts$/
const TABLE = /^[A-Za-z_][A-Za-z0-9_]*$/

const ignored = (name: string) => name.startsWith("_") || name.startsWith(".")

async function entries(dir: string) {
  try {
    return await readdir(dir, { withFileTypes: true })
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT" || (error as { code?: string }).code === "ENOTDIR") return []
    throw error
  }
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]!
}

function nearest(name: string, known: string[]): string | undefined {
  let best: { table: string; at: number } | undefined
  for (const table of known) {
    const at = distance(name, table)
    if (at <= 2 && (!best || at < best.at)) best = { table, at }
  }
  return best?.table
}

/** The app's and each layer's `server/db/factories` (`default` at its top, another connection in its own folder), the app's file first; `connection` then table name to the file. */
export async function scanFactories(
  hamur: HamurContext,
  options: ResolvedDbOptions,
  dialects: Record<string, Dialect>,
): Promise<Record<string, Record<string, string>>> {
  const { rootDir } = hamur.options
  const roots = [hamur.options.serverDir, ...hamur.options.layers.map((layer) => layer.serverDir)].map((dir) =>
    join(dir, "db", "factories"),
  )
  const migrations = await loadMigrations(hamur, options)
  const problems: string[] = []
  const found: Record<string, Record<string, string>> = {}
  const schemas = new Map<string, ReturnType<typeof readSchema>>()
  const schemaOf = (connection: string) => {
    let schema = schemas.get(connection)
    if (!schema) {
      schema = readSchema(
        dialects[connection] ?? options.connections[connection]!.dialect,
        migrations[connection] ?? [],
      )
      schemas.set(connection, schema)
    }
    return schema
  }
  for (const root of roots) {
    const place = async (connection: string, dir: string, folders: boolean) => {
      for (const entry of (await entries(dir)).sort((a, b) => a.name.localeCompare(b.name))) {
        if (ignored(entry.name)) continue
        const path = join(dir, entry.name)
        if (entry.isDirectory()) {
          if (folders && !Object.hasOwn(options.connections, entry.name))
            problems.push(`${shown(rootDir, path)}: db.connections has no connection "${entry.name}"`)
          continue
        }
        const match = entry.isFile() ? FILE.exec(entry.name) : null
        if (!match || IGNORED_FILE.test(entry.name)) continue
        const table = match[1]!
        if (!Object.hasOwn(options.connections, connection)) {
          problems.push(`${shown(rootDir, path)}: db.connections has no connection "${connection}"`)
          continue
        }
        const files = (found[connection] ??= {})
        const schema = schemaOf(connection)
        if (!TABLE.test(table) || !schema.tables.has(table)) {
          const hint = nearest(table, [...schema.tables.keys()])
          problems.push(
            `${shown(rootDir, path)}: db "${connection}" has no table "${table}"${hint ? ` (did you mean "${hint}"?)` : ""}`,
          )
          continue
        }
        if (Object.hasOwn(files, table) && files[table]!.startsWith(root)) {
          problems.push(
            `${shown(rootDir, files[table]!)} and ${shown(rootDir, path)} both write the factory of "${table}"`,
          )
          continue
        }
        if (!Object.hasOwn(files, table)) files[table] = path
      }
    }
    await place("default", root, true)
    for (const connection of Object.keys(options.connections)) {
      if (connection !== "default") await place(connection, join(root, connection), false)
    }
  }
  if (problems.length) throw new DiagnosticError(HAMUR_E5525, { problems: problems.join("\n") })
  return Object.fromEntries(Object.entries(found).filter(([, files]) => Object.keys(files).length > 0))
}

/** `#hamur/db/factories`, every factory file by connection and table, for `factory(table)`; a bad file fails the build. */
export function setupFactories(
  options: ResolvedDbOptions,
  hamur: HamurContext,
  dialects: Record<string, Dialect>,
): void {
  addTemplate({
    filename: "db/factories",
    getContents: async (_hamur, module) => {
      const found = await scanFactories(hamur, options, dialects)
      const imports: string[] = []
      const tables = Object.entries(found).map(([connection, files]) => {
        const members = Object.entries(files).map(([table, file]) => {
          const name = `factory${imports.length}`
          imports.push(`import ${name} from ${JSON.stringify(module.importPath(file))};`)
          return `${JSON.stringify(table)}: ${name}`
        })
        return `${JSON.stringify(connection)}: { ${members.join(", ")} }`
      })
      return `${imports.join("\n")}\nexport const factories = { ${tables.join(", ")} };\n`
    },
  })
  hamur.hooks.hook("build:before", async () => void (await scanFactories(hamur, options, dialects)))
}
