import { mkdir, writeFile } from "node:fs/promises"
import { join, relative } from "node:path"
import { DiagnosticError, useLogger, type HamurContext } from "hamur/kit"
import { openDatabases } from "./build/databases.ts"
import { loadMigrations } from "./build/migrations.ts"
import { queueOptions } from "./build/queue.ts"
import { resolvedOptions } from "./module.ts"
import { compareIds, migrate, migrationStatus } from "./runtime/migrate.ts"
import { createQueueTable } from "./runtime/queue.ts"

export { tableProblem } from "./build/tables.ts"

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
  if (!options)
    throw new DiagnosticError("HAMUR_E5501", "hamur db needs @hamur/db (bun add @hamur/db, then add it to modules)")
  const { connection, out } = args
  if (connection !== undefined && !Object.hasOwn(options.connections, connection)) {
    throw new DiagnosticError(
      "HAMUR_E5502",
      `No database "${connection}": set db.connections.${connection} in hamur.config.ts`,
    )
  }
  const names = connection === undefined ? Object.keys(options.connections) : [connection]
  const all = await loadMigrations(hamur, options)

  if (args.command === "new") {
    const { name } = args
    if (name === undefined)
      throw new DiagnosticError("HAMUR_E5503", "hamur db new needs a migration name (hamur db new add_users)")
    if (!MIGRATION_NAME.test(name))
      throw new DiagnosticError("HAMUR_E5504", `Migration name ${JSON.stringify(name)} may hold only a-z, 0-9 and _`)
    const target = connection ?? "default"
    if (!Object.hasOwn(options.connections, target))
      throw new DiagnosticError(
        "HAMUR_E5502",
        `No database "${target}": set db.connections.${target} in hamur.config.ts`,
      )
    const last = (all[target] ?? [])
      .map((migration) => migration.id)
      .sort(compareIds)
      .at(-1)
    const next = String(last === undefined ? 1n : BigInt(last) + 1n).padStart(4, "0")
    const dir = join(hamur.options.serverDir, "db", "migrations", ...(target === "default" ? [] : [target]))
    const file = join(dir, `${next}_${name}.sql`)
    await mkdir(dir, { recursive: true })
    await writeFile(file, `-- ${name}\n`, { flag: "wx" })
    out(`Created ${relative(hamur.options.rootDir, file)}`)
    return 0
  }

  const databases = openDatabases(hamur, options)
  try {
    for (const name of names) {
      if (options.connections[name]!.connector === "d1") {
        out(`db.connections.${name} uses d1; run wrangler d1 migrations apply or list`)
        continue
      }
      const list = all[name] ?? []
      if (args.command === "migrate") {
        const applied = await migrate(databases.use(name), list, {
          warn: (message) => useLogger("hamur").warn(message),
          applied: (migration, ms) => out(`Applied ${migration.id}_${migration.name} (${Math.round(ms)} ms)`),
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
        out(
          [`${state.id}_${state.name}`, state.state, ...(state.state === "applied" ? [state.appliedAt] : [])].join(
            "  ",
          ),
        )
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
  if (!options || !queue) throw new DiagnosticError("HAMUR_E5522", 'tasks.queue.driver "db" needs @hamur/db in modules')
  const databases = openDatabases(hamur, options)
  try {
    const table = createQueueTable(() => databases.use(queue.connection), queue)
    await table.ensure()
    if (args.command === "retry") {
      const id = args.id ?? ""
      const retried = await table.retry(id)
      if (retried.state === "missing")
        throw new DiagnosticError("HAMUR_E5523", `No failed task run ${JSON.stringify(id)} in ${queue.table}`)
      if (retried.state === "locked")
        throw new DiagnosticError(
          "HAMUR_E5524",
          `Task run ${JSON.stringify(id)} is still locked by a run until ${new Date(retried.until).toISOString()}; retry it after that`,
        )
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
