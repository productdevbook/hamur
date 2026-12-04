import type { RestoredResult } from "./action-runner.ts"
import type { Handler } from "./server-function.ts"

/** One running `useAction` or `Form action={fn}` call. */
export interface PendingRun<I = unknown> {
  fn: Handler<any, any>
  instance?: string | number
  input: I
  formData?: FormData
}

/** One store per (id, instance); the id holds no `:`. */
export const storeKey = (id: string, instance: string | number | undefined) =>
  instance === undefined ? id : `${id}:${instance}`

/** What a handler run of (`id`, `instance`) did to its store: a `result`, or none when a run starts and clears the last failure. */
export interface RunChange {
  id: string
  instance: string | number | undefined
  result: RestoredResult<unknown> | undefined
}

type RunListener = (change?: RunChange) => void
interface Runs {
  list: readonly PendingRun[]
  listeners: Set<RunListener>
}

const NO_RUNS: readonly PendingRun[] = []
const appRuns = new WeakMap<object, Runs>()

function runsOf(app: object): Runs {
  let runs = appRuns.get(app)
  if (!runs) appRuns.set(app, (runs = { list: NO_RUNS, listeners: new Set() }))
  return runs
}

function emit(runs: Runs, change?: RunChange): void {
  for (const listener of [...runs.listeners]) listener(change)
}

/** The running handler calls of `app`, oldest first. The same array until one starts or ends. */
export function pendingRuns(app: object): readonly PendingRun[] {
  return appRuns.get(app)?.list ?? NO_RUNS
}

/** Lists `run` in `pendingRuns(app)`; the returned function ends it. */
export function startRun(app: object, run: PendingRun): () => void {
  const runs = runsOf(app)
  runs.list = [...runs.list, run]
  emit(runs)
  return () => {
    if (!runs.list.includes(run)) return
    runs.list = runs.list.filter((item) => item !== run)
    emit(runs)
  }
}

export function reportRun(
  app: object,
  id: string,
  instance: string | number | undefined,
  result?: RestoredResult<unknown>,
): void {
  emit(runsOf(app), { id, instance, result })
}

/** Hears every change of `pendingRuns(app)`, and each `reportRun` with its `change`. */
export function subscribeRuns(app: object, listener: RunListener): () => void {
  const { listeners } = runsOf(app)
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export interface OptimisticSource {
  get(): readonly PendingRun[]
  subscribe(listener: () => void): () => void
}

/** The list of one `useOptimistic`, a store: `get` returns the same array until the list changed. */
export function optimisticSource(app: object | null | undefined): OptimisticSource {
  return {
    get: () => (app ? pendingRuns(app) : NO_RUNS),
    subscribe: (listener) => (app ? subscribeRuns(app, () => listener()) : () => {}),
  }
}
