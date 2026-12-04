import { currentRequestContext, requestStore, type RequestStore } from "./context.ts"
import type { HamurEvent } from "./event.ts"

/** Who one call runs as: the values `event.context` has for that call only. */
export interface CallIdentity {
  id: number
  context: HamurEvent["context"]
  values: Record<string, unknown>
}

const scopedGetters = new WeakSet<object>()
let count = 0

/** The identity the running call has on `event`; a cache fork and the event of an in-process `$fetch` have their own context, so none. */
export function identityOf(event: HamurEvent): CallIdentity | undefined {
  const identity = requestStore()?.identity
  return identity?.context === event.context ? identity : undefined
}

/** Runs `fn` with `identity`, or with none. */
export function inIdentity<R>(identity: CallIdentity | undefined, fn: () => R): R {
  const store = requestStore()
  return store?.identity === identity ? fn() : currentRequestContext()!.run({ ...store, identity } as RequestStore, fn)
}

/** `fn` with the identity of the call that hands it over, for work that runs outside that call. */
export function keepIdentity<A extends unknown[], R>(fn: (...args: A) => R): (...args: A) => R {
  const identity = requestStore()?.identity
  return (...args) => inIdentity(identity, () => fn(...args))
}

function scope(context: Record<string, unknown>, key: string): void {
  const getter = Object.getOwnPropertyDescriptor(context, key)?.get
  if (getter && scopedGetters.has(getter)) return
  let shared = context[key]
  const own = () => {
    const identity = requestStore()?.identity
    return identity?.context === context && Object.hasOwn(identity.values, key) ? identity.values : undefined
  }
  const get = () => {
    const values = own()
    return values ? values[key] : shared
  }
  scopedGetters.add(get)
  Object.defineProperty(context, key, {
    get,
    set(value) {
      const values = own()
      if (values) values[key] = value
      else shared = value
    },
    enumerable: true,
    configurable: true,
  })
}

/** Runs `fn` with `values` on `event.context`, seen by `fn` and what it calls in process and by nothing else on the request or its socket; a write to one of them stays with the call too. */
export function withIdentity<R>(event: HamurEvent, values: Record<string, unknown>, fn: () => R): R {
  const context = currentRequestContext()
  if (!context)
    throw new Error(
      "an access token needs the request context: server.asyncContext: true in hamur.config.ts, and on cloudflare the nodejs_compat compatibility flag",
    )
  for (const key of Object.keys(values)) scope(event.context, key)
  const identity: CallIdentity = { id: ++count, context: event.context, values }
  return context.run({ event, ...context.getStore(), identity }, fn)
}

const perCallerSteps = new WeakSet<object>()

/** Marks the `server` part of a middleware that identifies the caller of every request, so no route rule may answer in its place. */
export function perCaller<T extends object>(step: T): T {
  perCallerSteps.add(step)
  return step
}

export const isPerCaller = (step: object): boolean => perCallerSteps.has(step)
