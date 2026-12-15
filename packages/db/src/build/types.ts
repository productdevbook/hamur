import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"
import { addTypeTemplate, diagnostic, useLogger, type HamurContext } from "hamur/kit"
import type { Dialect, ResolvedDbOptions } from "../types.ts"
import { loadMigrations } from "./migrations.ts"
import { queriesCheckFile, readQueries, type QueryCheck } from "./queries.ts"
import { isOptionalOnInsert, readSchema, typeOfColumn, warningsOf } from "./schema.ts"
import { HAMUR_W5519 } from "../diagnostics/HAMUR_W5519.ts"

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const key = (name: string) => (IDENTIFIER.test(name) ? name : JSON.stringify(name))

/** `.hamur/types/db.d.ts`, one `HamurDatabases` entry per connection with the tables its migrations leave; `dialects` are the configured ones, before `dev` replaced a connection. */
export function setupTypes(
  options: ResolvedDbOptions,
  hamur: HamurContext,
  dialects: Record<string, Dialect> = {},
): void {
  addTypeTemplate({
    filename: "db.d.ts",
    getContents: async () => {
      const all = await loadMigrations(hamur, options)
      const log = useLogger("hamur")
      const entries: string[] = []
      for (const [name, connection] of Object.entries(options.connections)) {
        const dialect = dialects[name] ?? connection.dialect
        const schema = readSchema(dialect, all[name] ?? [])
        for (const warning of warningsOf(schema)) log.warn(diagnostic(HAMUR_W5519, { name, warning }))
        const tables = [...schema.tables.values()]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map(
            (table) =>
              `        ${key(table.name)}: { ${[...table.columns.values()].map((column) => `${key(column.name)}: ${typeOfColumn(column)}`).join("; ")} };`,
          )
        const inserts = [...schema.tables.values()]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map(
            (table) =>
              `        ${key(table.name)}: { ${[...table.columns.values()].map((column) => `${key(column.name)}${isOptionalOnInsert(column, dialect) ? "?" : ""}: ${typeOfColumn(column)}`).join("; ")} };`,
          )
        const block = (field: string, lines: string[]) =>
          `      ${field}: {${lines.length ? `\n${lines.join("\n")}\n      ` : " "}};`
        entries.push(
          `    ${key(name)}: {\n      dialect: ${JSON.stringify(dialect)};\n${block("tables", tables)}\n${block("inserts", inserts)}\n    };`,
        )
      }
      return `declare module "@hamur/db" {\n  interface HamurDatabases {\n${entries.join("\n")}\n  }\n}\nexport {};\n`
    },
  })
}

async function typescriptFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true }).catch(() => [])
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts"))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => !relative(dir, path).split(/[\\/]/).includes("node_modules"))
    .sort()
}

/** .hamur/types/queries.check.ts: the rows of the queries under the server folders, which hamur typecheck holds to the types they name. */
export function setupQueryCheck(
  options: ResolvedDbOptions,
  hamur: HamurContext,
  dialects: Record<string, Dialect> = {},
): void {
  addTypeTemplate({
    filename: "queries.check.ts",
    getContents: async () => {
      const all = await loadMigrations(hamur, options)
      const databases = Object.fromEntries(
        Object.entries(options.connections).map(([name, connection]) => {
          const dialect = dialects[name] ?? connection.dialect
          return [name, { dialect, schema: readSchema(dialect, all[name] ?? []) }]
        }),
      )
      const { rootDir, serverDir, layers } = hamur.options
      const checks: QueryCheck[] = []
      for (const dir of [serverDir, ...layers.map((layer) => layer.serverDir)]) {
        for (const path of await typescriptFiles(dir))
          checks.push(
            ...readQueries(await Bun.file(path).text(), relative(rootDir, path).split("\\").join("/"), databases),
          )
      }
      return queriesCheckFile(checks)
    },
  })
}
