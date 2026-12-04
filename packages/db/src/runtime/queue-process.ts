import openBunSql from "../connectors/bun-sql.ts"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import type { Dialect } from "../types.ts"
import { createDatabase } from "./database.ts"
import { createQueueTable, startQueueWorker } from "./queue.ts"

/**
 * One server process of `queue.test.ts`: `bun queue-process.ts <dialect> <path or url> <table>` runs a worker over the table
 * until no row is left, then prints the payloads it ran as JSON.
 */
const [dialect, target, table] = process.argv.slice(2) as [Dialect, string, string]
const db = createDatabase("queue", dialect, () =>
  dialect === "sqlite"
    ? openBunSqlite({ name: "queue", dialect, path: target })
    : openBunSql({ name: "queue", dialect, url: target }),
)
const queue = createQueueTable(() => db, { table, maxAttempts: 3 })
await queue.ensure()
const ran: string[] = []
const worker = startQueueWorker(queue, {
  concurrency: 4,
  pollMs: 5,
  run: async (row) => {
    ran.push(row.payload)
    await Bun.sleep(1)
    return undefined
  },
  error: (error) => void process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`),
})
const quoted = dialect === "mysql" ? `\`${table}\`` : `"${table}"`
const count = `SELECT COUNT(*) AS n FROM ${quoted}`
for (;;) {
  await Bun.sleep(20)
  const [left] = await db.sql<{ n: unknown }>(Object.assign([count], { raw: [count] }))
  if (Number(left?.n) === 0) break
}
await worker.stop()
await db.close()
process.stdout.write(JSON.stringify(ran))
