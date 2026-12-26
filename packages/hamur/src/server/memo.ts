import { stringify } from "../shared/serialize.ts"
import { requestStore } from "./context.ts"
import { eventInternals, type HamurEvent } from "./event.ts"
import { identityOf } from "./identity.ts"
import { joinCall, trackCall } from "./read-headers.ts"

/** A page-owned input's key, carried by its private call init. User-supplied init fields cannot select a memo entry. */
export const readKeys = new WeakMap<object, { fn: unknown; input: unknown; key: string }>()

const settled = new WeakSet<Promise<unknown>>()

/** One map per owner (a handler id, a `memo` wrapper, the request-bound fetch), each keyed by the call. */
export type RequestMemo = Map<unknown, Map<string, Promise<unknown>>>

/** The event's memo, made at the first memoized call; a cache fork has its own internals and so its own memo. */
export function requestMemo(event: HamurEvent): RequestMemo {
  return (eventInternals(event).memo ??= new Map())
}

/** A mutation clears the memo before it runs, so a later read in the request sees it. */
export function clearMemo(event: HamurEvent): void {
  eventInternals(event).memo?.clear()
}

/**
 * `run` once per `owner` and `key` in the event's request; a call that arrives while it runs joins it. A rejection,
 * or a value `keep` refuses, reaches every call that joined it and is then dropped, so the next call runs again. The principal
 * resolver and an entity source join no read still running: it may wait for them. A call with an identity of its own
 * shares no value with the rest of the request.
 */
export function memoized<T>(
  event: HamurEvent,
  owner: unknown,
  key: string,
  run: () => Promise<T>,
  keep?: (value: T) => boolean,
): Promise<T> {
  const identity = identityOf(event)
  if (identity) key = `${identity.id}\0${key}`
  const memo = requestMemo(event)
  let calls = memo.get(owner)
  if (!calls) memo.set(owner, (calls = new Map()))
  const held = calls.get(key)
  if (held && (settled.has(held) || !requestStore()?.authz)) {
    joinCall(event, held)
    return held as Promise<T>
  }
  if (held) return trackCall(event, run)
  const map = calls
  const pending = trackCall(event, run)
  map.set(key, pending)
  const drop = () => {
    if (map.get(key) === pending) map.delete(key)
  }
  pending.then((value) => {
    settled.add(pending)
    if (keep && !keep(value)) drop()
  }, drop)
  return pending
}

/** `fn` once per request for the same arguments (keyed by `stringify(args, "args")`); outside a request it runs every time. */
export function memo<A extends unknown[], R>(fn: (...args: A) => R | Promise<R>): (...args: A) => Promise<R> {
  const wrapper = async (...args: A): Promise<R> => {
    const event = requestStore()?.event
    if (!event) return fn(...args)
    return memoized(event, wrapper, stringify(args, "args"), async () => fn(...args))
  }
  return wrapper
}
