import { mkdir, writeFile } from "node:fs/promises"
import { join, relative } from "node:path"
import { DiagnosticError, slashPath, useLogger, type HamurContext } from "hamur/kit"
import { asBun, openDatabases } from "./build/databases.ts"
import { applyBeforePrerender, loadMigrations } from "./build/migrations.ts"
import { queueOptions } from "./build/queue.ts"
import { resolvedOptions } from "./module.ts"
import { compareIds, labelOf, migrate, migrationStatus } from "./runtime/migrate.ts"
import { createQueueTable } from "./runtime/queue.ts"
import { HAMUR_E5501 } from "./diagnostics/HAMUR_E5501.ts"
import { HAMUR_E5502 } from "./diagnostics/HAMUR_E5502.ts"
import { HAMUR_E5503 } from "./diagnostics/HAMUR_E5503.ts"
import { HAMUR_E5504 } from "./diagnostics/HAMUR_E5504.ts"
import { HAMUR_E5522 } from "./diagnostics/HAMUR_E5522.ts"
import { HAMUR_E5523 } from "./diagnostics/HAMUR_E5523.ts"
import { HAMUR_E5524 } from "./diagnostics/HAMUR_E5524.ts"
import { HAMUR_E5534 } from "./diagnostics/HAMUR_E5534.ts"

export { readAppSqlTables, type AppSqlTable } from "./build/app-sql.ts"
export { tableProblem } from "./build/tables.ts"
export { openedDatabases } from "./build/databases.ts"
export { readMigrations } from "./build/migrations.ts"
export { migrate, migrationStatus } from "./runtime/migrate.ts"

/** The connections `db()` resolved for `hamur`, with their dialects; `undefined` when `db()` is not in use. */
export const connectionsOf = (hamur: HamurContext) => resolvedOptions.get(hamur)?.connections

/**
 * The connections as the build's prerender opens them, each one's `dev` when it has one, on Bun, once the migrations the build
 * applies before its prerender ran; `undefined` without `db()`.
 */
export async function prerenderDatabases(hamur: HamurContext): Promise<ReturnType<typeof openDatabases> | undefined> {
  const options = resolvedOptions.get(hamur)
  if (!options) return undefined
  await applyBeforePrerender(hamur, options)
  const connections = Object.fromEntries(
    Object.entries(options.connections).map(([name, connection]) => [name, asBun(connection.dev ?? connection)]),
  )
  return openDatabases(hamur, { ...options, connections })
}

/** The connections as `hamur db` opens them, with no migration applied; `undefined` without `db()`. */
export function commandDatabases(hamur: HamurContext): ReturnType<typeof openDatabases> | undefined {
  const options = resolvedOptions.get(hamur)
  return options && openDatabases(hamur, options)
}

export interface DbCommand {
  command: "migrate" | "status" | "new"
  /** The migration name of `new`. */
  name?: string
  /** `--connection`: one connection instead of every one. */
  connection?: string
  out(line: string): void
}

const MIGRATION_NAME = /^[a-z0-9_]+$/

/**
 * The body of `hamur db`, on a context `createContext` made with the dev config (or the production one for `--prod`).
 * Resolves to the exit code; a failure rejects with the message the CLI prints.
 */
export async function runDbCommand(args: DbCommand, hamur: HamurContext): Promise<number> {
  const options = resolvedOptions.get(hamur)
  if (!options) throw new DiagnosticError(HAMUR_E5501, {})
  const { connection, out } = args
  if (connection !== undefined && !Object.hasOwn(options.connections, connection)) {
    throw new DiagnosticError(HAMUR_E5502, { name: connection })
  }
  const names = connection === undefined ? Object.keys(options.connections) : [connection]
  const all = await loadMigrations(hamur, options)

  if (args.command === "new") {
    const { name } = args
    if (name === undefined) throw new DiagnosticError(HAMUR_E5503, {})
    if (!MIGRATION_NAME.test(name)) throw new DiagnosticError(HAMUR_E5504, { name: JSON.stringify(name) })
    const target = connection ?? "default"
    if (!Object.hasOwn(options.connections, target)) throw new DiagnosticError(HAMUR_E5502, { name: target })
    const last = (all[target] ?? [])
      .filter((migration) => migration.namespace === undefined)
      .map((migration) => migration.id)
      .sort(compareIds)
      .at(-1)
    const next = String(last === undefined ? 1n : BigInt(last) + 1n).padStart(4, "0")
    const dir = join(hamur.options.serverDir, "db", "migrations", ...(target === "default" ? [] : [target]))
    const file = join(dir, `${next}_${name}.sql`)
    await mkdir(dir, { recursive: true })
    await writeFile(file, `-- ${name}\n`, { flag: "wx" })
    out(`Created ${slashPath(relative(hamur.options.rootDir, file))}`)
    return 0
  }

  const databases = openDatabases(hamur, options)
  try {
    for (const name of names) {
      if (options.connections[name]!.connector === "d1") {
        out(new DiagnosticError(HAMUR_E5534, { name }).text)
        continue
      }
      const list = all[name] ?? []
      if (args.command === "migrate") {
        const applied = await migrate(databases.use(name), list, {
          warn: (message) => useLogger("hamur").warn(message),
          applied: (migration, ms) => out(`Applied ${labelOf(migration)} (${Math.round(ms)} ms)`),
        })
        out(
          applied.length
            ? `${applied.length} migration${applied.length === 1 ? "" : "s"} applied to "${name}"`
            : `No pending migrations on "${name}"`,
        )
        continue
      }
      if (names.length > 1) out(`${name}:`)
      const states = await migrationStatus(databases.use(name), list)
      if (!states.length) out(`No migrations on "${name}"`)
      for (const state of states)
        out([labelOf(state), state.state, ...(state.state === "applied" ? [state.appliedAt] : [])].join("  "))
    }
  } finally {
    await databases.close()
  }
  return 0
}

export interface QueueCommand {
  command: "failed" | "retry"
  /** The row id of `retry`. */
  id?: string
  out(line: string): void
}

const firstLine = (text: string | null) => (text ?? "").split("\n", 1)[0]

/**
 * The body of `hamur task failed` and `hamur task retry <id>`, on a context `createContext` made with the production
 * config: they read the queue table of the server's own connection. Resolves to the exit code.
 */
export async function runQueueCommand(args: QueueCommand, hamur: HamurContext): Promise<number> {
  const options = resolvedOptions.get(hamur)
  const queue = queueOptions(hamur)
  if (!options || !queue) throw new DiagnosticError(HAMUR_E5522, {})
  const databases = openDatabases(hamur, options)
  try {
    const table = createQueueTable(() => databases.use(queue.connection), queue)
    await table.ensure()
    if (args.command === "retry") {
      const id = args.id ?? ""
      const retried = await table.retry(id)
      if (retried.state === "missing")
        throw new DiagnosticError(HAMUR_E5523, { id: JSON.stringify(id), table: queue.table })
      if (retried.state === "locked")
        throw new DiagnosticError(HAMUR_E5524, { id: JSON.stringify(id), until: new Date(retried.until).toISOString() })
      args.out(`Task run ${id} is due again`)
      return 0
    }
    const rows = await table.failed()
    if (!rows.length) args.out("No failed task runs")
    for (const row of rows)
      args.out(
        [
          row.id,
          row.task,
          `${row.attempts} ${row.attempts === 1 ? "attempt" : "attempts"}`,
          new Date(row.failedAt!).toISOString(),
          firstLine(row.lastError),
        ].join("  "),
      )
    return 0
  } finally {
    await databases.close()
  }
}
