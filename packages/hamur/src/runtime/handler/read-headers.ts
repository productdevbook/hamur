import { markNoStore } from "../../server/cache.ts"
import { inPageRead } from "../../server/context.ts"
import type { HamurEvent } from "../../server/event.ts"
import { documentHeaders, HEADER_WRITES } from "../../shared/document-headers.ts"
import { CDN_CACHE_HEADERS } from "../../shared/shells.ts"
import { varyWith } from "./response.ts"

/** The headers that say how long an answer may be kept, and by whom. */
const LIFE: ReadonlySet<string> = /* @__PURE__ */ new Set(["cache-control", ...CDN_CACHE_HEADERS])

/** What a handler says of its own answer, which is not the document. */
const OWN_ANSWER: ReadonlySet<string> = /* @__PURE__ */ new Set([
  ...LIFE,
  "x-accel-expires",
  "expires",
  "age",
  "etag",
  "last-modified",
  "content-type",
  "content-length",
  "content-encoding",
  "content-range",
  "content-location",
  "content-disposition",
  "content-digest",
])

const KEPT_BY_NONE = /(^|[\s,])(private|no-store|no-cache)([\s,=]|$)/i

const namesOf = (vary: string): string[] =>
  vary
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean)

const guarded = new WeakSet<object>()

/**
 * From now on a header that a read of the page writes on `event.response`, or in a `Headers` or a response it puts in its place,
 * reaches the document only when it does not describe the handler's own answer. A `private`, `no-store` or `no-cache` of a read takes
 * the whole document out of every cache instead, and a `vary` adds its names to those the others wrote. The headers stay the object
 * they are, so code that holds them from before writes where it did.
 */
export function guardReadHeaders(event: HamurEvent): void {
  if (guarded.has(event)) return
  guarded.add(event)
  guardResponse(event, event.response)
  intercept(event, "response", (next, current) => {
    if (next === current) return next
    next.headers = admitted(event, next.headers ?? current.headers, current.headers)
    guardResponse(event, next)
    return next
  })
}

function guardResponse(event: HamurEvent, response: HamurEvent["response"]): void {
  if (guarded.has(response)) return
  guarded.add(response)
  guardHeaders(event, response.headers)
  intercept(response, "headers", (next, current) => {
    if (next === current) return next
    const headers = admitted(event, next, current)
    guardHeaders(event, headers)
    return headers
  })
}

/** Puts `take` before each write of `target[key]`, whose own accessor, when it has one, still holds the value. */
function intercept<T extends object, K extends keyof T>(target: T, key: K, take: (next: T[K], current: T[K]) => T[K]) {
  const accessor = Object.hasOwn(target, key)
    ? undefined
    : Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target) as object, key)
  let value = target[key]
  Object.defineProperty(target, key, {
    configurable: true,
    enumerable: true,
    get: () => value,
    set(next: T[K]) {
      value = take(next, value)
      accessor?.set?.call(target, value)
    },
  })
}

function guardHeaders(event: HamurEvent, headers: Headers): void {
  if (guarded.has(headers)) return
  guarded.add(headers)
  const own = {
    set: headers.set.bind(headers),
    append: headers.append.bind(headers),
    delete: headers.delete.bind(headers),
  }
  const write = (kind: "set" | "append", name: string, value: string) => {
    if (!inPageRead(event)) return own[kind](name, value)
    const key = String(name).toLowerCase()
    if (OWN_ANSWER.has(key)) {
      if (LIFE.has(key) && KEPT_BY_NONE.test(String(value))) markNoStore(event)
    } else if (key === "vary") own.set(key, varyWith(headers.get(key), namesOf(String(value))))
    else own[kind](name, value)
  }
  const define = (key: PropertyKey, value: unknown) =>
    Object.defineProperty(headers, key, { configurable: true, value })
  define(HEADER_WRITES, own)
  define("set", (name: string, value: string) => write("set", name, value))
  define("append", (name: string, value: string) => write("append", name, value))
  define("delete", (name: string) => {
    const key = String(name).toLowerCase()
    if (!inPageRead(event) || (key !== "vary" && !OWN_ANSWER.has(key))) own.delete(name)
  })
}

/** The headers a read puts in place of `current`: what they say of its own answer is taken out, what `current` says of the document put back. */
function admitted(event: HamurEvent, next: Headers, current: Headers): Headers {
  if (!inPageRead(event)) return next
  if ([...LIFE].some((name) => KEPT_BY_NONE.test(next.get(name) ?? ""))) markNoStore(event)
  const vary = next.get("vary")
  const apply = (headers: Headers): Headers => {
    const own = documentHeaders(headers)
    for (const name of [...OWN_ANSWER, "vary"]) {
      const value = current.get(name)
      if (value === null) own.delete(name)
      else own.set(name, value)
    }
    if (vary !== null) own.set("vary", varyWith(current.get("vary"), namesOf(vary)))
    return headers
  }
  try {
    return apply(next)
  } catch {
    // the headers of a fetched response refuse a write
    return apply(new Headers(next))
  }
}
