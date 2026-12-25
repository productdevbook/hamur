import { createError } from "../app/error.ts"
import type { HamurRedirect } from "../app/redirect.ts"
import type { IsError } from "../app/serialized.ts"
import { bodyBytes, declaredAbove } from "../server/body.ts"
import { inputOf, eventInternals, type HamurEvent } from "../server/event.ts"
import type { ValidationIssue } from "../server/handler.ts"
import { routeParams } from "../server/routes.ts"
import { toRecord } from "../shared/entries.ts"
import { whenReady, type MaybePromise } from "../shared/ready.ts"
import type { TaintCheck } from "../shared/stringify.ts"

const JSON_TYPE = "application/json"

/** Sets one key of the input: a `__proto__` key stays an own property. */
function put(target: Record<string, unknown>, key: string, value: unknown): void {
  if (key === "__proto__")
    Object.defineProperty(target, key, { value, writable: true, enumerable: true, configurable: true })
  else target[key] = value
}

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9"
type NameOf<S extends string, Name extends string = ""> = S extends `${infer C}${infer Rest}`
  ? C extends "_" | Digit
    ? NameOf<Rest, `${Name}${C}`>
    : Lowercase<C> extends Uppercase<C>
      ? Name
      : NameOf<Rest, `${Name}${C}`>
  : Name

/** The parameter names of a literal route, `never` for a route with none or a `string`. */
export type RouteParams<R extends string> = string extends R
  ? never
  : R extends `${string}:${infer Rest}`
    ? NameOf<Rest> | RouteParams<Rest>
    : never

/** A definition whose route cannot work: not callable, so the misuse fails where it is used, and the message is in the error. */
export interface RefusedHandler<Message> {
  readonly refused: Message
}

type NotJson<What extends string> = `returned ${What}, which JSON cannot carry; return plain data on a route`
type Depths = [never, 0, 1, 2, 3, 4, 5, 6, 7]
type JsonItem<T, D extends number> = 0 extends 1 & T
  ? never
  : T extends undefined
    ? NotJson<"undefined as an array item">
    : JsonRefusal<T, D>

/** The types `checkJsonValue` refuses, as it names them; past the depth, the run-time check alone. */
type JsonRefusal<T, D extends number = 8> = [D] extends [never]
  ? never
  : 0 extends 1 & T
    ? never
    : T extends bigint
      ? NotJson<"a bigint">
      : T extends symbol
        ? NotJson<"a symbol">
        : T extends Function
          ? NotJson<"a function">
          : T extends { toJSON(...args: never[]): unknown } | Response | Blob | HamurRedirect
            ? never
            : T extends ReadableStream<infer Chunk> | AsyncIterable<infer Chunk>
              ? JsonRefusal<Chunk, Depths[D]>
              : T extends readonly (infer Item)[]
                ? JsonItem<Item, Depths[D]>
                : T extends Map<any, any>
                  ? NotJson<"an instance of Map">
                  : T extends Set<any>
                    ? NotJson<"an instance of Set">
                    : T extends WeakMap<any, any> | WeakSet<any>
                      ? NotJson<"an instance of WeakMap or WeakSet">
                      : T extends RegExp
                        ? NotJson<"an instance of RegExp">
                        : IsError<T> extends true
                          ? NotJson<"an instance of Error">
                          : T extends ArrayBuffer | ArrayBufferView
                            ? NotJson<"an instance of a binary view">
                            : T extends object
                              ? { [K in keyof T]-?: JsonRefusal<T[K], Depths[D]> }[keyof T]
                              : never

/** `T` when a route's JSON answer carries it, else the message; a class shows as the methods on it. */
export type JsonSafe<T> = [JsonRefusal<T>] extends [never] ? T : RefusedHandler<JsonRefusal<T>>

type MissingParam<R extends string, I> = unknown extends I ? never : Exclude<RouteParams<R>, keyof I>
type RouteAnswer<Raw, O, F> = Raw extends true ? F : [JsonRefusal<O>] extends [never] ? F : JsonSafe<O>

/** What `defineHandler` gives for a `route`; without one, `F`. */
export type RouteChecked<R extends string, Raw, I, O, F> = string extends R
  ? F
  : [MissingParam<R, I>] extends [never]
    ? RouteAnswer<Raw, O, F>
    : RefusedHandler<`route "${R}" has parameter "${MissingParam<R, I>}", which input does not declare`>

/** The query of a serialized URL: a name is a string, or `string[]` when repeated. */
function queryOf(url: string): Record<string, unknown> {
  const start = url.indexOf("?")
  const hash = url.indexOf("#")
  if (start === -1 || (hash !== -1 && hash < start)) return {}
  return toRecord(new URLSearchParams(url.slice(start, hash === -1 ? undefined : hash)))
}

function refused(event: HamurEvent): never {
  const { method } = inputOf(event)
  const { headers } = event.response
  if (method === "POST") headers.set("accept-post", JSON_TYPE)
  if (method === "PATCH") headers.set("accept-patch", JSON_TYPE)
  if (method === "QUERY") headers.set("accept-query", JSON_TYPE)
  throw createError({ status: 415 })
}

const NO_BODY = new Set(["GET", "HEAD", "OPTIONS"])

/** The bytes of a body, which must be `application/json`; `undefined` when nothing was sent. */
function sentBytes(event: HamurEvent): MaybePromise<Uint8Array | undefined> {
  const { request } = event
  const media = request.headers.get("content-type") ?? ""
  const type = media === JSON_TYPE ? media : media.split(";")[0]!.trim().toLowerCase()
  const length = request.headers.get("content-length")
  if (length === "0") return undefined
  // Reading `request.body` makes a stream on Bun, so it is read only where its absence would change the answer.
  const { maxBodySize } = eventInternals(event)
  if ((length === null || type !== JSON_TYPE || declaredAbove(length, maxBodySize)) && request.body === null)
    return undefined
  if (type && type !== JSON_TYPE) refused(event)
  const bytes = bodyBytes(event, undefined, length)
  return type ? bytes : bytes.then((sent) => (sent?.length ? refused(event) : undefined))
}

const utf8 = new TextDecoder()

/** The body is `JSON.parse`d, never read with the wire codec. */
function parsed(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(utf8.decode(bytes))
  } catch {
    throw createError({ status: 400, message: "Invalid JSON body" })
  }
}

/** The `in` of an issue, from the first key of its path. */
export type InputSource = (key: string | number | undefined) => ValidationIssue["in"]

/** Path, then query, one object. A name in two sources must hold one value, so a value on the path cannot pass a check and write another row from the body. */
function sentFields(
  event: HamurEvent,
  params: Record<string, string | string[]>,
  route: string,
  rest: "query" | "body",
) {
  const input: Record<string, unknown> = {}
  const query = queryOf(inputOf(event).url)
  const fromURL = (name: string) =>
    Object.hasOwn(params, name) ? "path" : Object.hasOwn(query, name) ? "query" : undefined
  const source: InputSource = (key) => {
    const name = String(key)
    const sent = fromURL(name)
    return sent === "path" || routeParams(route).includes(name) ? "params" : (sent ?? rest)
  }
  const merge = (origin: "path" | "query" | "body", values: Record<string, unknown>) => {
    for (const key of Object.keys(values)) {
      const value = values[key]
      const earlier = fromURL(key)
      if (earlier === undefined || earlier === origin) put(input, key, value)
      else if (String(input[key]) !== String(value))
        throw createError({
          status: 400,
          message: `Input ${JSON.stringify(key)} differs between ${earlier} and ${origin}`,
        })
    }
  }
  merge("path", params)
  merge("query", query)
  return { input, source, merge }
}

/** The input of one request to a route, and where each key of it came from. */
export type RouteReader = (
  event: HamurEvent,
  params: Record<string, string | string[]>,
) => MaybePromise<{ input: unknown; source: InputSource }>

/**
 * Reads the input of the record's pattern `route`: path, query and body in one object. `raw` leaves the body unread on
 * `event.request`. A parameter missing from an optional segment is still the path's.
 */
export function routeReader(route: string, raw: boolean): RouteReader {
  const withoutBody: RouteReader = (event, params) => {
    const { input, source } = sentFields(event, params, route, "query")
    return { input, source }
  }
  if (raw) return withoutBody
  const withBody: RouteReader = (event, params) => {
    const { input, source, merge } = sentFields(event, params, route, "body")
    return whenReady(sentBytes(event), (bytes) => {
      if (!bytes?.length) return { input, source }
      const body = parsed(bytes)
      if (typeof body === "object" && body !== null && !Array.isArray(body)) {
        merge("body", body as Record<string, unknown>)
        return { input, source }
      }
      if (Object.keys(input).length === 0) return { input: body, source }
      throw createError({
        status: 400,
        message: "The body must be a JSON object: this route also takes input from its path or query",
      })
    })
  }
  return (event, params) => (NO_BODY.has(inputOf(event).method) ? withoutBody : withBody)(event, params)
}

function refusal(label: string, what: string, path: string): TypeError {
  return new TypeError(`${label} returned ${what} at ${path}, which JSON cannot carry; return plain data on a route`)
}

/** What `JSON.stringify` would lose or throw on, refused before it runs; the type check sees only the declared type. */
export function checkJsonValue(value: unknown, root: string, label: string, taint?: TaintCheck): void {
  const keys: Array<string | number> = []
  // A flat answer has just one ancestor. Allocate the set only for nested objects and arrays.
  let first: object | undefined
  let parents: Set<object> | undefined
  const path = () => root + keys.map((key) => (typeof key === "number" ? `[${key}]` : `.${key}`)).join("")
  const check = (item: unknown): void => {
    if (typeof item === "string") taint?.(item, path)
    if (item === null || typeof item === "boolean" || typeof item === "string") return
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw refusal(label, String(item), path())
      return
    }
    if (typeof item !== "object") throw refusal(label, item === undefined ? "undefined" : `a ${typeof item}`, path())
    taint?.(item, path)
    if (typeof (item as { toJSON?: unknown }).toJSON === "function") {
      const json = (item as { toJSON(): unknown }).toJSON()
      if (json !== item && json !== undefined) check(json)
      return
    }
    if (item === first || parents?.has(item)) throw refusal(label, "a cycle", path())
    const prototype = Object.getPrototypeOf(item)
    if (!Array.isArray(item) && prototype !== Object.prototype && prototype !== null)
      throw refusal(label, `an instance of ${prototype.constructor?.name ?? "a class"}`, path())
    if (first === undefined) first = item
    else (parents ??= new Set()).add(item)
    if (Array.isArray(item)) item.forEach((one, index) => checkAt(one, index))
    else {
      for (const key of Object.keys(item)) {
        const one = (item as Record<string, unknown>)[key]
        if (one === undefined) continue
        taint?.(key, path)
        checkAt(one, key)
      }
    }
    if (item === first) first = undefined
    else parents!.delete(item)
  }
  const checkAt = (item: unknown, key: string | number): void => {
    keys.push(key)
    check(item)
    keys.pop()
  }
  check(value)
}

/** The text of a route's JSON answer. */
export function routeJson(value: unknown, label: string, taint?: TaintCheck): string {
  checkJsonValue(value, "output", label, taint)
  return JSON.stringify(value) ?? "null"
}
