import { DiagnosticError } from "hamur/server/internal"
import { defineTask } from "hamur/server"
import { applyMigrations, type AppliedMigrations } from "./migrations.ts"
import { HAMUR_E5526 } from "../diagnostics/HAMUR_E5526.ts"

/** `db:migrate`, the run of the server's start, on demand: `runTask`, `tasks.runOnStart`, `scheduledTasks`, the CLI. */
export default defineTask({
  description: "Apply the pending SQL migrations of every connection, or of one",
  run(payload: { connection?: string } | undefined, ctx): Promise<AppliedMigrations> {
    const connection = payload?.connection
    const valid =
      payload === undefined ||
      (typeof payload === "object" && payload !== null && (connection === undefined || typeof connection === "string"))
    if (!valid)
      throw new DiagnosticError(HAMUR_E5526, {
        text: `db:migrate takes { connection?: string } (got ${JSON.stringify(payload)})`,
      })
    return applyMigrations(ctx.log, connection)
  },
})
