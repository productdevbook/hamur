/// <reference path="../env.d.ts" />
import { DiagnosticError } from "hamur/server/internal"
import { migrations } from "#hamur/db/migrations"
import type { Logger } from "hamur/server"
import { migrate } from "../runtime/migrate.ts"
import { active, databases } from "./databases.ts"

/** What a server run applied: each connection's file names, in order. */
export type AppliedMigrations = Record<string, string[]>

/** The server's run over every bundled connection, or `only`; the plugin at start and the task `db:migrate` share it. */
export async function applyMigrations(log: Pick<Logger, "info" | "warn">, only?: string): Promise<AppliedMigrations> {
  if (only !== undefined && active[only]?.connector === "d1")
    throw new DiagnosticError("HAMUR_E5534", `db.connections.${only} uses d1; run wrangler d1 migrations apply or list`)
  const names = only === undefined ? Object.keys(migrations) : [only]
  const applied: AppliedMigrations = {}
  for (const name of names) {
    const database = databases.use(name)
    const done = await migrate(database, migrations[name] ?? [], {
      warn: (message) => log.warn(message),
      applied: (migration, ms) =>
        log.info(`Applied ${migration.id}_${migration.name} to "${name}" (${Math.round(ms)} ms)`),
    })
    applied[name] = done.map((migration) => migration.file)
  }
  return applied
}
