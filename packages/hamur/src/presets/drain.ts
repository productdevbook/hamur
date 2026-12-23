import { realpathSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { useLogger } from "../server/event.ts"
import { startDraining } from "../server/health.ts"
import { drainTasks } from "../server/task.ts"
import type { AppHandler } from "./bun.ts"

/** How long in-flight requests may run after a shutdown signal before their connections are closed. */
export const SHUTDOWN_TIMEOUT = 10_000

export interface DrainableServer {
  /** Stops accepting connections; resolves once every connection is closed. */
  stop(): Promise<void>
  /** Closes every connection that is still open; the promise, when there is one, resolves once the server has told the requests of those connections. */
  closeAll(): Promise<unknown> | void
}

/** Waits for `promise` up to `SHUTDOWN_TIMEOUT`; a rejection counts as done. */
export async function bounded(promise: Promise<unknown>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  await Promise.race([
    promise.catch(() => {}),
    new Promise<void>((resolve) => (timer = setTimeout(resolve, SHUTDOWN_TIMEOUT))),
  ])
  clearTimeout(timer)
}

/**
 * On the first `SIGTERM` or `SIGINT`: stop accepting, wait for in-flight requests up to `SHUTDOWN_TIMEOUT`, close the rest, run the `close` hook for up to
 * `SHUTDOWN_TIMEOUT` too, exit 0. A second signal exits 1. The returned function starts the same drain without counting as a signal.
 */
export function drainOnSignal(server: DrainableServer, handler: AppHandler): () => void {
  let draining = false
  let signalled = false
  const drain = async () => {
    draining = true
    startDraining()
    drainTasks()
    await bounded(server.stop())
    await bounded(Promise.resolve(server.closeAll()))
    await closeHandler(handler)
    process.exit(0)
  }
  for (const signal of ["SIGTERM", "SIGINT"] as const)
    process.on(signal, () => (signalled ? process.exit(1) : ((signalled = true), void (draining || drain()))))
  return () => void (draining || drain())
}

/** Runs the `close` hook for up to `SHUTDOWN_TIMEOUT`, logging what it throws. */
export function closeHandler(handler: AppHandler): Promise<void> {
  return bounded(Promise.resolve(handler.close?.()).catch((error) => useLogger().child({ name: "hamur" }).error(error)))
}

/** Whether the process's entry script is the built server file this code is bundled into. */
export function isMain(): boolean {
  const entry = globalThis.process?.argv?.[1]
  if (!entry) return false
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}
