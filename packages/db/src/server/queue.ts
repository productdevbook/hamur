/// <reference path="../env.d.ts" />
import { queue } from "#hamur/db/queue"
import type { HamurServer } from "hamur/server"
import { attemptQueued, setQueueSender, tasksReady } from "hamur/server/internal"
import { createQueueTable, startQueueWorker, type QueueWorker } from "../runtime/queue.ts"
import { databases } from "./databases.ts"

/**
 * With `tasks.queue: { driver: "db" }`, `enqueue` inserts a row and this process runs a worker once the plugins ran.
 * Its `close` hook goes before the one that closes the connections: the worker stops claiming and its runs end first.
 */
export function startQueue(server: HamurServer): void {
  const options = queue
  if (!options) return
  const table = createQueueTable(() => databases.use(options.connection), options)
  let worker: QueueWorker | undefined
  let closed = false
  setQueueSender(async (message, delay) => {
    await table.insert(message.task, message.payload, delay)
    if (delay === 0) worker?.wake()
  })
  const log = server.log.child({ name: "hamur" })
  void tasksReady().then(
    () => {
      if (closed) return
      worker = startQueueWorker(table, {
        concurrency: options.concurrency,
        run: (row) => attemptQueued(row),
        error: (error) => log.error(error),
      })
    },
    () => {},
  )
  server.hooks.hook("close", async () => {
    closed = true
    await worker?.stop()
  })
}
