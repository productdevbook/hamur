import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2427, HAMUR_E2455, HAMUR_E2428, HAMUR_E2429 } from "../shared/diagnostics/texts/server.ts"
import type { HamurEvent } from "./event.ts"
import type { CallIdentity } from "./identity.ts"
import type { AsyncContext, TraceState } from "./telemetry/trace.ts"

/** What the request context holds while a request runs; `reason` marks a request of a handler that has no context of its own. */
export interface RequestStore {
  event: HamurEvent
  trace?: TraceState
  reason?: NoContextReason
  /** The task whose `run` this is; a task runs with no event. */
  task?: string
  /** The join keys of the task runs this one runs inside, so a run never joins itself. */
  taskKeys?: readonly string[]
  /** The platform's `waitUntil` the task run got, where an `enqueue` inside it hands its run. */
  taskWaitUntil?: (promise: Promise<unknown>) => void
  /** Set while the server plugins run. */
  plugins?: true
  /** Set while the principal resolver, an entity source or `links` runs, where a check would wait for itself. */
  authz?: "principal" | "source" | "links"
  /** Set while a read of the page runs that the page does not wait for. */
  lazyRead?: true
  /** The memoized call or the reads of a page the running code belongs to. */
  run?: CallRun
  /** Who the running call acts as, when its middleware required an access token. */
  identity?: CallIdentity
}

/** A header a call wrote for its own answer: what the document said `before`, and the write below it. */
export interface HeaderChange {
  event: HamurEvent
  name: string
  before: string | null
  after: string | null
  below?: HeaderChange
  undone?: true
}

/** One run of a memoized call, or with `page` the reads of the page of `event`. */
export interface CallRun {
  event: HamurEvent
  page?: true
  /** The runs that wait for this one or joined it, settled or not: what it says of caches counts for each. */
  callers: Set<CallRun>
  /** It took its answer out of the caches. */
  noStore?: true
  /** The handlers with `authorize` it called. */
  checks?: Set<string>
  own: HeaderChange[]
}

/** Why a handler runs without the request context: switched off, or its runtime has no `AsyncLocalStorage`. */
export type NoContextReason = "off" | "missing"

let context: AsyncContext<RequestStore> | undefined
let fallback: NoContextReason | undefined

/** The one request context of this module, made by the first handler whose preset provides one; every handler runs in it. */
export function sharedRequestContext(
  factory: () => AsyncContext<RequestStore> | undefined,
): AsyncContext<RequestStore> | undefined {
  return (context ??= factory())
}

/** The request context, if any handler made it. */
export function currentRequestContext(): AsyncContext<RequestStore> | undefined {
  return context
}

/** Called by a handler that runs without a context, for `useEvent()` calls when no handler has one. */
export function noteNoContext(reason: NoContextReason): void {
  fallback = reason
}

/** The store of the request running now. */
export function requestStore(): RequestStore | undefined {
  return context?.getStore()
}

/** Runs `fn` with `event` as the current event, keeping the request's trace; without a context it just runs `fn`. */
export function withEvent<R>(event: HamurEvent, fn: () => R): R {
  if (!context) return fn()
  const store = context.getStore()
  return context.run(store ? { ...store, event, reason: undefined } : { event }, fn)
}

/** Runs the principal resolver, an entity source or `links` with `event` as the current event, marked as such. */
export function withinAuthz<R>(part: NonNullable<RequestStore["authz"]>, event: HamurEvent, fn: () => R): R {
  if (!context) return fn()
  return context.run({ ...context.getStore(), event, reason: undefined, authz: part }, fn)
}

const running = new WeakMap<HamurEvent, Set<CallRun>>()

/** The run the code running now belongs to; where nothing says whose code runs, every run of `event` that has not ended. */
export function currentRuns(event: HamurEvent): CallRun[] {
  const store = context?.getStore()
  return store ? (store.run ? [store.run] : []) : [...(running.get(event) ?? [])]
}

/** `runs` and every run that waits for one of them or joined it. */
export function withCallers(runs: Iterable<CallRun>): Set<CallRun> {
  const found = new Set(runs)
  for (const run of found) for (const caller of run.callers) found.add(caller)
  return found
}

/** Begins a run on `event`, called by the code running now, or the reads of its page; `endRun` ends it. */
export function startRun(event: HamurEvent, page?: true): CallRun {
  const run: CallRun = { event, callers: new Set(page ? [] : currentRuns(event)), own: [], ...(page ? { page } : {}) }
  const runs = running.get(event)
  if (runs) runs.add(run)
  else running.set(event, new Set([run]))
  return run
}

export function endRun(run: CallRun): void {
  running.get(run.event)?.delete(run)
}

/** Runs `fn` as the code of `run`. */
export function withinRun<R>(run: CallRun, fn: () => R): R {
  const store = context?.getStore()
  return store ? context!.run({ ...store, run }, fn) : fn()
}

/** Runs a read of the page of `run`; a `lazy` one is also marked so that the static guard tells it from the render beside it. */
export function withinPageRead<R>(run: CallRun, lazy: boolean, fn: () => R): R {
  if (!context) return fn()
  const { event } = run
  const store = { ...context.getStore(), run }
  return context.run((lazy ? { ...store, event, reason: undefined, lazyRead: true } : store) as RequestStore, fn)
}

/** Whether the running code belongs to a read of the page of `event`, or to a call such a read joined. */
export function inPageRead(event: HamurEvent): boolean {
  for (const run of withCallers(currentRuns(event))) if (run.page && run.event === event) return true
  return false
}

/** Notes that the code running now, on `events`, takes its answer out of the caches; gives the events of the pages whose reads it counts for. */
export function noteNoStore(events: HamurEvent[]): Set<HamurEvent> {
  const pages = new Set<HamurEvent>()
  for (const run of withCallers(events.flatMap(currentRuns))) {
    run.noStore = true
    if (run.page) pages.add(run.event)
  }
  return pages
}

/** The event of the request running now, the cache fork inside a cached computation. */
export function useEvent(): HamurEvent {
  const store = context?.getStore()
  if (store?.event) return store.event
  if (store?.task !== undefined)
    throw new DiagnosticError(HAMUR_E2455, { call: "useEvent()", task: JSON.stringify(store.task) })
  const reason = store?.reason ?? (context ? undefined : fallback)
  if (reason === "off") throw new DiagnosticError(HAMUR_E2428, { call: "useEvent()" })
  if (reason === "missing") throw new DiagnosticError(HAMUR_E2429, { call: "useEvent()" })
  throw new DiagnosticError(HAMUR_E2427, { call: "useEvent()" })
}
