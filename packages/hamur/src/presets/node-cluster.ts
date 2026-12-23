import cluster from "node:cluster"
import { availableParallelism } from "node:os"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2158 } from "../shared/diagnostics/server/HAMUR_E2158.ts"
import { startSchedules, type ScheduledTask } from "../server/cron.ts"
import { useLogger } from "../server/event.ts"
import { drainTasks, runScheduled } from "../server/task.ts"
import type { AppHandler } from "./bun.ts"
import { closeHandler, SHUTDOWN_TIMEOUT } from "./drain.ts"

/** What the primary sends a listening worker to make it drain and exit. */
export const DRAIN_MESSAGE = "hamur:drain"
/** Set in the env of each worker this primary forks; `cluster.isWorker` alone is also true under PM2 or another cluster manager. */
export const CLUSTER_WORKER_ENV = "HAMUR_CLUSTER_WORKER"

/** Whether this process is a worker forked by Hamur's own cluster primary. */
export function isHamurWorker(): boolean {
  return process.env[CLUSTER_WORKER_ENV] === "1"
}
/** Ms before a slot's first replacement worker starts; it doubles with each exit up to `RESPAWN_MAX`. */
export const RESPAWN_FIRST = 100
export const RESPAWN_MAX = 10_000
/** Ms a worker must live for its slot's next replacement to start after `RESPAWN_FIRST` again. */
export const RESPAWN_RESET = 60_000
/** Ms the primary waits for draining workers before it kills them: a worker's own drain and close hook take up to `SHUTDOWN_TIMEOUT` each. */
export const CLUSTER_SHUTDOWN_TIMEOUT = 2 * SHUTDOWN_TIMEOUT + 1_000

type Worker = ReturnType<typeof cluster.fork>

interface Slot {
  delay: number
  timer?: ReturnType<typeof setTimeout>
}

/** The worker count from `HAMUR_CLUSTER_WORKERS`, else from `node.cluster`; undefined when neither is set. */
export function clusterSize(env: string | undefined, configured: number | "auto" | undefined): number | undefined {
  const value = env === undefined || env === "" ? configured : env
  if (value === undefined) return undefined
  if (value === "auto") return availableParallelism()
  const count = typeof value === "number" ? value : /^[0-9]+$/.test(value) ? Number(value) : Number.NaN
  if (Number.isInteger(count) && count > 0) return count
  throw new DiagnosticError(HAMUR_E2158, { value: JSON.stringify(value) })
}

/** The delay before a slot's next worker starts, given how long the one that exited lived; advances the slot's backoff. */
export function respawnDelay(slot: { delay: number }, lived: number): number {
  if (lived >= RESPAWN_RESET) slot.delay = RESPAWN_FIRST
  const wait = slot.delay
  slot.delay = Math.min(slot.delay * 2, RESPAWN_MAX)
  return wait
}

/**
 * The cluster primary. Forks `size` workers that run this entry and share its port, replaces one that exits, runs the schedules
 * once for the cluster, and on `SIGTERM` or `SIGINT` drains every worker before it exits: 0 when each drained, 1 otherwise or on a second signal.
 */
export function runPrimary(size: number, handler: AppHandler, schedules: readonly ScheduledTask[] = []): void {
  const log = useLogger().child({ name: "hamur" })
  const live = new Map<Worker, { listening: boolean }>()
  const slots: Slot[] = Array.from({ length: size }, () => ({ delay: RESPAWN_FIRST }))
  let stopping = false
  let failed = false
  let exited = () => {}

  const start = (slot: Slot) => {
    slot.timer = undefined
    if (stopping) return
    const born = performance.now()
    const worker = cluster.fork({ [CLUSTER_WORKER_ENV]: "1" })
    const state = { listening: false }
    live.set(worker, state)
    worker.once("listening", () => (state.listening = true))
    worker.once("exit", (code, signal) => {
      live.delete(worker)
      if (stopping) {
        // a worker that had not listened yet is ended by the signal before its drain handler exists
        if (code !== 0 && state.listening) failed = true
        if (!live.size) exited()
        return
      }
      const wait = respawnDelay(slot, performance.now() - born)
      log.warn(`worker ${worker.process.pid} exited with ${signal ?? code}; a new worker starts in ${wait} ms`)
      slot.timer = setTimeout(() => start(slot), wait)
    })
  }

  const scheduler = schedules.length
    ? startSchedules(schedules, (schedule, time) => runScheduled(schedule.cron, schedule.tasks, time))
    : undefined

  const stop = async () => {
    stopping = true
    for (const slot of slots) clearTimeout(slot.timer)
    scheduler?.stop()
    drainTasks()
    const done = new Promise<void>((resolve) => (exited = () => resolve()))
    if (!live.size) exited()
    for (const [worker, state] of live) {
      if (state.listening) worker.send(DRAIN_MESSAGE, () => {})
      else worker.process.kill("SIGTERM")
    }
    const timer = setTimeout(() => {
      failed = true
      for (const worker of live.keys()) worker.process.kill("SIGKILL")
    }, CLUSTER_SHUTDOWN_TIMEOUT)
    await done
    clearTimeout(timer)
    await closeHandler(handler)
    process.exit(failed ? 1 : 0)
  }

  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.on(signal, () => {
      if (!stopping) return void stop()
      for (const worker of live.keys()) worker.process.kill("SIGKILL")
      process.exit(1)
    })
  }
  for (const slot of slots) start(slot)
}

/** In a worker, drains when the primary sends `DRAIN_MESSAGE`. */
export function drainOnMessage(drain: () => void): void {
  if (cluster.isWorker && isHamurWorker()) process.on("message", (message) => message === DRAIN_MESSAGE && drain())
}
