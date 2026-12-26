import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { isQueryLocation, pageTarget, type RouteLocation } from "./location.ts"
import { customSearchCodec, searchCodecFor, searchOf } from "./search-codec.ts"

type Query = Record<string, unknown>
type Outcome = Record<string, unknown> | undefined

/** The search string of `next` through the codec of the app: an array is one entry per item in the default codec, `undefined` and `null` are left out. */
export function encodeSearch(next: Record<string, unknown>, schemas: readonly StandardSchemaV1[] = []): string {
  return searchCodecFor(schemas).stringify(next)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

/** Deep equality of two search values (plain data). */
export function equalSearch(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (!Array.isArray(a)) {
    for (const value of [a, b]) {
      const prototype = Object.getPrototypeOf(value)
      if (prototype !== Object.prototype && prototype !== null) return false
    }
  }
  const left = Object.keys(a)
  if (left.length !== Object.keys(b).length) return false
  return left.every(
    (key) =>
      Object.hasOwn(b, key) && equalSearch((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  )
}

const present = (value: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== null))

function omit(value: Record<string, unknown>, key: string): Record<string, unknown> {
  const { [key]: _removed, ...rest } = value
  return rest
}

function merge(results: Outcome[]): Outcome {
  const merged: Record<string, unknown> = {}
  for (const result of results) {
    if (!result) return undefined
    Object.assign(merged, result)
  }
  return merged
}

function valueOf(result: StandardSchemaV1.Result<unknown>): Outcome {
  return result.issues || !isRecord(result.value) ? undefined : result.value
}

/** Validates `query` through every schema and merges the outputs; `undefined` when one refuses it or answers with a promise. */
function validateSync(schemas: StandardSchemaV1[], query: Query): Outcome {
  const results: Outcome[] = []
  for (const schema of schemas) {
    const result = schema["~standard"].validate(query)
    if (typeof (result as { then?: unknown }).then === "function") return undefined
    results.push(valueOf(result as StandardSchemaV1.Result<unknown>))
  }
  return merge(results)
}

async function validateAsync(schemas: StandardSchemaV1[], query: Query): Promise<Outcome> {
  return merge(await Promise.all(schemas.map(async (schema) => valueOf(await schema["~standard"].validate(query)))))
}

/**
 * The query string of `next` without the keys the schemas output at a value that removal does not change: the
 * keys go one at a time and the rest is validated again after each, so a fallback or alias key keeps its meaning. A key
 * no schema outputs is never dropped. A search the schemas refuse, no schema, or a schema that answers with a promise
 * leaves `next` as it is.
 */
export function trimSearchSync(schemas: StandardSchemaV1[], next: Record<string, unknown>): string {
  const codec = searchCodecFor(schemas)
  let rest = present(next)
  if (!schemas.length) return codec.stringify(rest)
  const input = (value: Record<string, unknown>): Query => codec.parse(codec.stringify(value))
  const base = validateSync(schemas, input(rest))
  if (!base) return codec.stringify(rest)
  for (const key of Object.keys(rest)) {
    if (!Object.hasOwn(base, key)) continue
    const candidate = omit(rest, key)
    const outcome = validateSync(schemas, input(candidate))
    if (outcome && equalSearch(outcome, base)) rest = candidate
  }
  return codec.stringify(rest)
}

export async function trimSearch(schemas: StandardSchemaV1[], next: Record<string, unknown>): Promise<string> {
  const codec = searchCodecFor(schemas)
  let rest = present(next)
  if (!schemas.length) return codec.stringify(rest)
  const input = (value: Record<string, unknown>): Query => codec.parse(codec.stringify(value))
  const base = await validateAsync(schemas, input(rest))
  if (!base) return codec.stringify(rest)
  for (const key of Object.keys(rest)) {
    if (!Object.hasOwn(base, key)) continue
    const candidate = omit(rest, key)
    const outcome = await validateAsync(schemas, input(candidate))
    if (outcome && equalSearch(outcome, base)) rest = candidate
  }
  return codec.stringify(rest)
}

interface SearchRoute {
  path?: string
  hash?: string
  search: Record<string, unknown>
  query?: Record<string, string | string[]>
  fullPath?: string
  matched?: ReadonlyArray<{ searchRetain?: readonly string[] }>
}

/** The search of the page on screen as the app's codec reads it before any schema: the raw query keys, or what `app/search.ts` parses; empty when that parse throws. */
function rawSearch(route: SearchRoute): Record<string, unknown> {
  if (route.fullPath === undefined) return route.query ?? {}
  try {
    return searchCodecFor().parse(searchOf(route.fullPath))
  } catch {
    return {}
  }
}

/** The raw search keys of `route` that no search schema outputs (a layout's `searchParam()`, `utm_*`): an updater over `search` cannot see them, so a write carries them over. */
export function uncoveredQuery(route: SearchRoute): Record<string, unknown> {
  return Object.fromEntries(Object.entries(rawSearch(route)).filter(([key]) => !Object.hasOwn(route.search, key)))
}

const isAppTarget = (to: string) => (to.startsWith("/") && !to.startsWith("//")) || to.startsWith("?")

/** The `searchRetain` keys of the pages on screen that the search of the page has and `set` does not hold, with their raw values. */
function retainedMissing(route: SearchRoute | undefined, has: (key: string) => boolean): Record<string, unknown> {
  const names = new Set(route?.matched?.flatMap((entry) => entry.searchRetain ?? []))
  if (!route || !names.size) return {}
  const current = rawSearch(route)
  return Object.fromEntries(
    [...names].filter((key) => Object.hasOwn(current, key) && !has(key)).map((key) => [key, current[key]]),
  )
}

/** `next`, the whole query an updater wrote, plus the retained keys it does not set. */
export function withRetained(route: SearchRoute | undefined, next: Record<string, unknown>): Record<string, unknown> {
  return { ...retainedMissing(route, (key) => Object.hasOwn(next, key)), ...next }
}

/**
 * The app path of the page `route` with the query `next`, as `stringify` writes it: the keys of `searchRetain` that `next` does not
 * set and those no schema outputs are kept, and so is the page's hash without `hash`.
 */
export async function queryTarget(
  route: SearchRoute & { path: string },
  next: Record<string, unknown>,
  hash: string | undefined,
  stringify?: (next: Record<string, unknown>) => Promise<string>,
): Promise<string> {
  const whole = withRetained(route, { ...uncoveredQuery(route), ...next })
  let query: string
  try {
    query = stringify ? await stringify(whole) : encodeSearch(whole)
  } catch {
    query = encodeSearch(whole)
  }
  return pageTarget(route.path, query, hash ?? route.hash)
}

/**
 * `to` with the keys that `searchRetain` of the pages on screen names, taken from the search of the page, added
 * when `to` does not set them. `to` itself when nothing is added, so a target is never rewritten otherwise; the flat
 * params of a string target that a custom codec does not read are kept.
 */
export function retainTarget(to: string | RouteLocation, route: SearchRoute | undefined): string | RouteLocation {
  if (!route || (typeof to === "string" && !isAppTarget(to))) return to
  if (!customSearchCodec() && !route.matched?.some((entry) => entry.searchRetain?.length)) return to
  const codec = searchCodecFor()
  if (typeof to !== "string") {
    const added = retainedMissing(route, (key) => Object.hasOwn(to.query ?? {}, key))
    if (!Object.keys(added).length) return to
    return { ...to, query: { ...added, ...to.query } } as RouteLocation
  }
  const text = searchOf(to)
  let own: Record<string, unknown>
  try {
    own = codec.parse(text)
  } catch {
    return to
  }
  const added = retainedMissing(route, (key) => Object.hasOwn(own, key))
  if (!Object.keys(added).length) return to
  const params = new URLSearchParams(codec.stringify({ ...own, ...added }))
  const read = new URLSearchParams(codec.stringify(own))
  for (const [key, value] of new URLSearchParams(text)) if (!read.getAll(key).includes(value)) params.append(key, value)
  const [, path, hash] = /^([^?#]*)(?:\?[^#]*)?(#.*)?$/s.exec(to)!
  return `${path}?${params}${hash ?? ""}`
}

/**
 * `Link query={fn}`: the target `to` with the query `update` makes from `prev`, encoded by the codec of the app and
 * not trimmed (the trim happens when the link is clicked, `data-hamur-trim`). The keys of `searchRetain` the updater does not set are
 * kept; without `update` the target is `retainTarget`'s. A `{ query }` location is the page on screen with its own query.
 */
export function searchTarget(
  to: string | RouteLocation,
  route: SearchRoute,
  update?: (prev: never) => Record<string, unknown>,
): string | RouteLocation {
  const page = isQueryLocation(to) ? to : undefined
  if (!update && !page) return retainTarget(to, route)
  const next = update ? update(route.search as never) : page!.query
  const query = withRetained(route, { ...uncoveredQuery(route), ...next })
  if (page) return pageTarget(route.path ?? "/", encodeSearch(query), page.hash)
  if (typeof to !== "string") return { ...to, query } as RouteLocation
  const search = encodeSearch(query)
  const [, path, hash] = /^([^?#]*)(?:\?[^#]*)?(#.*)?$/s.exec(to)!
  return `${path}${search ? `?${search}` : ""}${hash ?? ""}`
}
