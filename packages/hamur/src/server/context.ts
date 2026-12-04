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
  /** Who the running call acts as, when its middleware required an access token. */
  identity?: CallIdentity
}

/** Why a handler runs without the request context: switched off, or its runtime has no `AsyncLocalStorage`. */
export type NoContextReason = "off" | "missing"

const OUTSIDE = "useEvent() was called outside a request"
const MESSAGES: Record<NoContextReason, string> = {
  off: "useEvent() needs the request context; set server.asyncContext: true in hamur.config.ts",
  missing:
    "useEvent() needs AsyncLocalStorage, which this runtime does not provide; on cloudflare add the nodejs_compat compatibility flag",
}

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

/** The event of the request running now, the cache fork inside a cached computation. */
export function useEvent(): HamurEvent {
  const store = context?.getStore()
  if (store?.event) return store.event
  if (store?.task !== undefined)
    throw new Error(`useEvent() was called in task ${JSON.stringify(store.task)}, which runs outside a request`)
  const reason = store?.reason ?? (context ? undefined : fallback)
  throw new Error(reason ? MESSAGES[reason] : OUTSIDE)
}
