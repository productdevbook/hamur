import { addTemplate, DiagnosticError, type HamurContext } from "hamur/kit"
import { QUEUE_DEFAULTS, type QueueOptions } from "../runtime/queue.ts"
import type { DbSetup } from "../types.ts"

/** `tasks.queue` when it is `{ driver: "db" }`, its defaults filled; `undefined` for another queue or none. */
export function queueOptions(hamur: HamurContext): QueueOptions | undefined {
  const queue = hamur.options.tasks.queue
  if (!queue || !("driver" in queue)) return undefined
  return {
    connection: queue.connection ?? QUEUE_DEFAULTS.connection,
    table: queue.table ?? QUEUE_DEFAULTS.table,
    concurrency: queue.concurrency ?? QUEUE_DEFAULTS.concurrency,
    maxAttempts: queue.maxAttempts ?? QUEUE_DEFAULTS.maxAttempts,
  }
}

/** `#hamur/db/queue`, which the server door reads to start the worker; the queue's connection must be one of `db.connections`. */
export const setupQueue: DbSetup = (options, hamur) => {
  const queue = queueOptions(hamur)
  if (queue && !Object.hasOwn(options.connections, queue.connection))
    throw new DiagnosticError(
      "HAMUR_E5521",
      `tasks.queue.connection ${JSON.stringify(queue.connection)} is not in db.connections; set db.connections.${queue.connection} in hamur.config.ts`,
    )
  addTemplate({
    filename: "db/queue",
    getContents: () => `export const queue = ${queue ? JSON.stringify(queue) : "undefined"};\n`,
  })
}
