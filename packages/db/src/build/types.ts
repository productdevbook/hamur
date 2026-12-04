import { addTypeTemplate, diagnostic, useLogger, type HamurContext } from "hamur/kit"
import type { Dialect, ResolvedDbOptions } from "../types.ts"
import { loadMigrations } from "./migrations.ts"
import { isOptionalOnInsert, readSchema, typeOfColumn, warningsOf } from "./schema.ts"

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
        for (const warning of warningsOf(schema)) log.warn(diagnostic("HAMUR_W5519", `db "${name}": ${warning}`))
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
