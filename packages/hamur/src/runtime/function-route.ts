import { createError } from "../app/error.ts"
import type { HamurRedirect } from "../app/redirect.ts"
import type { IsError } from "../app/serialized.ts"
import { bodyBytes, declaredAbove } from "../server/body.ts"
import { inputOf, eventInternals, type HamurEvent } from "../server/event.ts"
import type { ValidationIssue } from "../server/handler.ts"
import { routeParams } from "../server/routes.ts"
import { toRecord } from "../shared/entries.ts"
import type { MaybePromise } from "../shared/ready.ts"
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

/** The query of a serialized URL: a name is a string, or `string[]` when repeated; `undefined` without one. */
function queryOf(url: string): Record<string, unknown> | undefined {
  const start = url.indexOf("?")
  const hash = url.indexOf("#")
  if (start === -1 || (hash !== -1 && hash < start)) return undefined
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
export function sentBytes(event: HamurEvent): MaybePromise<Uint8Array | undefined> {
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

/** Where each key of a route's input came from. */
export interface SourcedInput {
  readonly source: InputSource
}

const isEmpty = (record: Record<string, unknown>): boolean => Object.keys(record).length === 0

/** Path, then query, then body, one object. A name in two sources must hold one value, so a value on the path cannot pass a check and write another row from the body. */
export class RouteInput implements SourcedInput {
  input: unknown
  readonly #params: Record<string, string | string[]>
  readonly #query: Record<string, unknown> | undefined
  readonly #route: string
  readonly #body: boolean
  /** Neither the path nor the query gave a field. */
  readonly #bare: boolean

  constructor(event: HamurEvent, params: Record<string, string | string[]>, route: string, body: boolean) {
    const fields: Record<string, unknown> = {}
    this.input = fields
    this.#params = params
    this.#query = queryOf(inputOf(event).url)
    this.#route = route
    this.#body = body
    const placed = !isEmpty(params)
    if (placed) this.#merge(fields, "path", params)
    if (this.#query) this.#merge(fields, "query", this.#query)
    this.#bare = !placed && this.#query === undefined
  }

  get source(): InputSource {
    return (key) => {
      const name = String(key)
      const sent = this.#fromURL(name)
      if (sent === "path" || routeParams(this.#route).includes(name)) return "params"
      return sent ?? (this.#body ? "body" : "query")
    }
  }

  /** Adds the JSON of a body; `undefined` or no bytes when nothing was sent. */
  add(bytes: Uint8Array | undefined): void {
    if (!bytes?.length) return
    const body = parsed(bytes)
    const fields = this.input as Record<string, unknown>
    if (typeof body === "object" && body !== null && !Array.isArray(body)) {
      // Middleware may have written to the params while the body was read.
      if (this.#bare && isEmpty(this.#params)) this.input = body
      else this.#merge(fields, "body", body as Record<string, unknown>)
    } else if (isEmpty(fields)) this.input = body
    else
      throw createError({
        status: 400,
        message: "The body must be a JSON object: this route also takes input from its path or query",
      })
  }

  #fromURL(name: string): "path" | "query" | undefined {
    if (Object.hasOwn(this.#params, name)) return "path"
    return this.#query && Object.hasOwn(this.#query, name) ? "query" : undefined
  }

  #merge(fields: Record<string, unknown>, origin: "path" | "query" | "body", values: Record<string, unknown>): void {
    for (const key of Object.keys(values)) {
      const value = values[key]
      const earlier = this.#fromURL(key)
      if (earlier === undefined || earlier === origin) put(fields, key, value)
      else if (String(fields[key]) !== String(value))
        throw createError({
          status: 400,
          message: `Input ${JSON.stringify(key)} differs between ${earlier} and ${origin}`,
        })
    }
  }
}

/** Whether a route reads the body of `event`: `raw` leaves it unread on `event.request`. */
export const takesBody = (event: HamurEvent, raw: boolean): boolean => !raw && !NO_BODY.has(inputOf(event).method)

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
  return (event, params) => {
    const body = takesBody(event, raw)
    const sent = new RouteInput(event, params, route, body)
    if (!body) return sent
    const added = (bytes: Uint8Array | undefined): RouteInput => {
      sent.add(bytes)
      return sent
    }
    const bytes = sentBytes(event)
    return bytes instanceof Promise ? bytes.then(added) : added(bytes)
  }
}

function refusal(label: string, what: string, path: string): TypeError {
  return new TypeError(`${label} returned ${what} at ${path}, which JSON cannot carry; return plain data on a route`)
}

/** What `JSON.stringify` would lose or throw on, refused before it runs; the type check sees only the declared type. */
export function checkJsonValue(value: unknown, root: string, label: string, taint?: TaintCheck): void {
  // Reuse a path slot per depth. Only a diagnostic reads the active prefix.
  const keys: Array<string | number> = []
  let depth = 0
  const path = () => {
    let text = root
    for (let i = 0; i < depth; i++) {
      const key = keys[i]!
      text += typeof key === "number" ? `[${key}]` : `.${key}`
    }
    return text
  }
  // The direct parent travels with the call. A list of flat records needs no set.
  let ancestors: Set<object> | undefined
  const check = (item: unknown, level: number, parent?: object): void => {
    depth = level
    if (item === null || typeof item === "boolean") return
    if (typeof item === "string") {
      taint?.(item, path)
      return
    }
    if (typeof item === "number") {
      if (!Number.isFinite(item)) throw refusal(label, String(item), path())
      return
    }
    if (typeof item !== "object") throw refusal(label, item === undefined ? "undefined" : `a ${typeof item}`, path())
    taint?.(item, path)
    if (typeof (item as { toJSON?: unknown }).toJSON === "function") {
      const json = (item as { toJSON(): unknown }).toJSON()
      if (json !== item && json !== undefined) check(json, level, parent)
      return
    }
    if (item === parent || ancestors?.has(item)) throw refusal(label, "a cycle", path())
    const array = Array.isArray(item)
    const prototype = Object.getPrototypeOf(item)
    if (!array && prototype !== Object.prototype && prototype !== null)
      throw refusal(label, `an instance of ${prototype.constructor?.name ?? "a class"}`, path())
    // When descending into another object, the caller's parent must remain visible as an ancestor.
    let saved: object | undefined
    const visit = (one: unknown, key: string | number) => {
      if (parent && !saved && typeof one === "object" && one !== null) {
        ancestors ??= new Set()
        ancestors.add(parent)
        saved = parent
      }
      keys[level] = key
      check(one, level + 1, item)
    }
    if (array) {
      for (let i = 0, length = item.length; i < length; i++) {
        if (i in item) visit(item[i], i)
      }
    } else {
      for (const key of Object.keys(item)) {
        const one = (item as Record<string, unknown>)[key]
        if (one === undefined) continue
        depth = level
        taint?.(key, path)
        if (one === null || typeof one === "boolean" || (typeof one === "number" && Number.isFinite(one))) continue
        if (typeof one === "string") {
          keys[level] = key
          depth = level + 1
          taint?.(one, path)
        } else visit(one, key)
      }
    }
    if (saved) ancestors!.delete(saved)
  }
  check(value, 0)
}

/** The text of a route's JSON answer. */
export function routeJson(value: unknown, label: string, taint?: TaintCheck): string {
  checkJsonValue(value, "output", label, taint)
  return JSON.stringify(value) ?? "null"
}
