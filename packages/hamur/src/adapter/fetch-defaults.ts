import type { AppContext } from "../app/app.ts"
import type { AsyncDataEntry } from "../app/async-data.ts"

const isPlain = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== "object") return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function copy(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copy)
  if (isPlain(value)) return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, copy(item)]))
  return value
}

const namedHeaders = (value: unknown): Record<string, string> => Object.fromEntries(new Headers(value as HeadersInit))

const call = (value: unknown): unknown => (typeof value === "function" ? (value as () => unknown)() : value)

/**
 * The options of one `createUseFetch` or `createUseAsyncData` call over the defaults. Only values that come from
 * the defaults are copied, so a call that changes them never changes the defaults of the next; the call's own values keep
 * their identity, because a Vue `reactive()` or a Svelte `$state` object must go on tracking. A call's value wins when it is
 * not `undefined`; `headers` merge by name and `query` by key. `read` turns a query that is a getter or a ref into its
 * value; when both sides have a `query` the merged one is a getter, so what the call's query tracks keeps tracking.
 */
export function mergeCallOptions<D extends object, O extends object = D>(
  defaults: D,
  options: O,
  read: (value: unknown) => unknown = call,
): D & O {
  const base = defaults as Record<string, unknown>
  const own = options as Record<string, unknown>
  const merged: Record<string, unknown> = {}
  for (const name of new Set([...Object.keys(base), ...Object.keys(own)])) {
    if (own[name] !== undefined) merged[name] = own[name]
    else if (base[name] !== undefined) merged[name] = copy(base[name])
  }
  if (merged.headers !== undefined && !isPlain(merged.headers)) merged.headers = namedHeaders(merged.headers)
  if (base.headers !== undefined && own.headers !== undefined)
    merged.headers = { ...namedHeaders(base.headers), ...namedHeaders(own.headers) }
  if (base.query !== undefined && own.query !== undefined) {
    const defaultQuery = copy(base.query)
    merged.query = () => ({ ...(read(defaultQuery) as object), ...(read(own.query) as object) })
  }
  return merged as D & O
}

/** `defaults` as an object is merged under the call's options; as a function it gets them (a shallow copy, the values as they are) and returns the options to use. */
export function resolveCallOptions<O extends object>(
  defaults: O | ((options: O) => O),
  options: O | undefined,
  read?: (value: unknown) => unknown,
): O {
  const own = options ?? ({} as O)
  return typeof defaults === "function" ? defaults({ ...own }) : mergeCallOptions(defaults, own, read)
}

/** `status === "pending"`, or an `idle` entry with no data under `app.asyncData.pendingWhenIdle`. */
export function isPending(app: Pick<AppContext, "config">, entry: Pick<AsyncDataEntry, "status" | "data">): boolean {
  return (
    entry.status === "pending" ||
    (entry.status === "idle" && entry.data === undefined && app.config.pendingWhenIdle === true)
  )
}
