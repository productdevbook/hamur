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
  /** The event of the page whose read runs. */
  pageRead?: HamurEvent
  /** Who the running call acts as, when its middleware required an access token. */
  identity?: CallIdentity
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

/** Runs a read of the page of `event`, marked so that what it writes is told from the document's; a `lazy` one also so that the static guard tells it from the render beside it. */
export function withinPageRead<R>(event: HamurEvent, lazy: boolean, fn: () => R): R {
  if (!context) return fn()
  const store = { ...context.getStore(), pageRead: event }
  return context.run((lazy ? { ...store, event, reason: undefined, lazyRead: true } : store) as RequestStore, fn)
}

const pendingReads = new WeakMap<HamurEvent, number>()

/** Notes that reads of the page of `event` begin; the function it returns ends them. */
export function beginPageReads(event: HamurEvent): () => void {
  pendingReads.set(event, (pendingReads.get(event) ?? 0) + 1)
  return () => void pendingReads.set(event, pendingReads.get(event)! - 1)
}

/** Whether the running code belongs to a read of the page of `event`; where nothing says whose code runs, while any read of that page is pending. */
export function inPageRead(event: HamurEvent): boolean {
  const store = context?.getStore()
  return store ? store.pageRead === event : (pendingReads.get(event) ?? 0) > 0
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
