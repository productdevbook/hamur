import type { TaskRunRecord } from "../server/task.ts"

/** The runner keeps this many settled runs, the newest. */
export const TASK_RUN_RING = 200
/** How long a cancel waits for the generation that holds the run. */
export const TASK_CANCEL_TIMEOUT_MS = 5_000
export const TASK_PROCESS_ENDED = "The server process ended before the run finished"
export const TASK_CANCEL_TIMEOUT = "The server process did not answer the cancel within 5 s"

const settled = (record: TaskRunRecord) => record.status !== "pending" && record.status !== "running"

/** The worker's side: the latest record per id, posted at most once per `delay` ms; `flush` posts now. */
export function createTaskRunPoster(post: (runs: TaskRunRecord[]) => void, delay = 100) {
  const latest = new Map<string, TaskRunRecord>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const flush = () => {
    clearTimeout(timer)
    timer = undefined
    if (!latest.size) return
    const runs = [...latest.values()]
    latest.clear()
    post(runs)
  }
  return {
    add(run: TaskRunRecord) {
      latest.set(run.id, run)
      timer ??= setTimeout(flush, delay)
    },
    flush,
  }
}

export interface TaskRunHubOptions<G extends object> {
  /** Sends `{ cancelTaskRun: id }` to the process of `generation`. */
  send(generation: G, id: string): void
  /** False once the generation's process exited. */
  alive(generation: G): boolean
  /** The records the hub changed, for the `devtools:task` push. */
  push(runs: TaskRunRecord[]): void
  size?: number
  timeoutMs?: number
}

export interface TaskRunHub<G extends object> {
  accept(from: G, runs: readonly TaskRunRecord[]): void
  answer(id: string, cancelled: boolean): void
  /** Settles what `generation` still holds: `pending` as `cancelled`, `running` as `failed`. */
  ended(generation: G): void
  /** Newest `createdAt` first. */
  list(): TaskRunRecord[]
  /** `false` for an unknown id, a settled run or a generation that exited; rejects when the generation does not answer in time. */
  cancel(id: string): Promise<boolean>
}

/** The runner's ring of task runs from every live generation. */
export function createTaskRunHub<G extends object>(options: TaskRunHubOptions<G>): TaskRunHub<G> {
  const { send, alive, push, size = TASK_RUN_RING, timeoutMs = TASK_CANCEL_TIMEOUT_MS } = options
  const runs = new Map<string, { record: TaskRunRecord; from: G }>()
  const order: string[] = []
  const waiting = new Map<string, Array<(cancelled: boolean) => void>>()

  function keep(id: string, record: TaskRunRecord, from: G): void {
    const known = runs.has(id)
    runs.set(id, { record, from })
    if (!settled(record)) return
    if (known) {
      const at = order.indexOf(id)
      if (at !== -1) order.splice(at, 1)
    }
    order.push(id)
    while (order.length > size) runs.delete(order.shift()!)
  }

  function release(id: string, cancelled: boolean): void {
    for (const done of waiting.get(id) ?? []) done(cancelled)
    waiting.delete(id)
  }

  return {
    accept(from, records) {
      const changed: TaskRunRecord[] = []
      for (const record of records) {
        const known = runs.get(record.id)
        if (known && settled(known.record) && !settled(record)) continue
        keep(record.id, record, from)
        changed.push(record)
      }
      if (changed.length) push(changed)
    },
    answer: release,
    ended(generation) {
      const changed: TaskRunRecord[] = []
      for (const [id, { record, from }] of runs) {
        if (from !== generation || settled(record)) continue
        const next: TaskRunRecord = {
          ...record,
          status: record.status === "pending" ? "cancelled" : "failed",
          error: { message: TASK_PROCESS_ENDED },
        }
        delete next.startsAt
        keep(id, next, from)
        changed.push(next)
        release(id, false)
      }
      if (changed.length) push(changed)
    },
    list: () => [...runs.values()].map(({ record }) => record).sort((a, b) => b.createdAt - a.createdAt),
    cancel(id) {
      const held = runs.get(id)
      if (!held || !alive(held.from)) return Promise.resolve(false)
      return new Promise<boolean>((resolve, reject) => {
        const done = (cancelled: boolean) => {
          clearTimeout(timer)
          resolve(cancelled)
        }
        const timer = setTimeout(() => {
          const list = waiting.get(id)
          const at = list?.indexOf(done) ?? -1
          if (at !== -1) list!.splice(at, 1)
          reject(new Error(TASK_CANCEL_TIMEOUT))
        }, timeoutMs)
        waiting.set(id, [...(waiting.get(id) ?? []), done])
        send(held.from, id)
      })
    },
  }
}
