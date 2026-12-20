import type { HamurEvent } from "hamur/server"
import type { CollectionDefinition, ContentEntry } from "../types.ts"
import { grantFor, type ReadGrant } from "./grant.ts"
import { dbStore, type DbStore } from "./server-store.ts"
import type { ContentStore } from "./store.ts"

export type QueryOperator =
  | "="
  | "<>"
  | ">"
  | ">="
  | "<"
  | "<="
  | "IN"
  | "NOT IN"
  | "BETWEEN"
  | "NOT BETWEEN"
  | "IS NULL"
  | "IS NOT NULL"
  | "LIKE"
  | "NOT LIKE"

/** One comparison of a query: `field` is a name or a dotted path into an object (`author.name`). */
export interface QueryCondition {
  field: string
  operator: QueryOperator
  value?: unknown
}

/** A parenthesised list of clauses, built by a callback. */
export interface QueryGroup {
  where: QueryClause[]
}

/** A condition or a group, joined to the clauses before it, left to right. */
export type QueryClause = { join: "AND" | "OR" } & (QueryCondition | QueryGroup)

export type QueryDirection = "ASC" | "DESC"

/** The JSON description of the builder's calls that `"api"` posts and every engine runs. */
export interface CollectionQuery {
  where?: QueryClause[]
  select?: string[]
  order?: Array<[field: string, direction: QueryDirection]>
  limit?: number
  skip?: number
  /** The entries in this locale, of a collection with `store: "db"` read at run time. */
  locale?: string
  /** Answers the number of matching entries; `select`, `order`, `skip` and `limit` do not apply. */
  count?: boolean
}

/** A query the engine refuses; the message is the endpoint's 400 text, and the builder puts `queryCollection: ` before it. */
export class QueryError extends Error {}

const OPERATORS = new Set<string>([
  "=",
  "<>",
  ">",
  ">=",
  "<",
  "<=",
  "IN",
  "NOT IN",
  "BETWEEN",
  "NOT BETWEEN",
  "IS NULL",
  "IS NOT NULL",
  "LIKE",
  "NOT LIKE",
])
const QUERY_KEYS = new Set(["where", "select", "order", "limit", "skip", "locale", "count"])
const DATA_FIELDS = ["collection", "id", "stem", "extension"]
const PAGE_FIELDS = [
  ...DATA_FIELDS,
  "path",
  "title",
  "description",
  "seo",
  "navigation",
  "draft",
  "navigationDirs",
  "body",
  "excerpt",
  "headings",
  "toc",
  "readingTime",
]

/** The endpoint a browser query posts to, below `app.baseURL`. */
export const QUERY_PATH = "/_hamur/content/query"

export const QUERY_LIMITS = {
  conditions: 100,
  depth: 8,
  values: 1000,
  select: 100,
  order: 10,
  field: 200,
  pattern: 200,
} as const

function fail(message: string): never {
  throw new QueryError(message)
}

const shown = (value: unknown): string =>
  typeof value === "function" ? "a function" : (JSON.stringify(value) ?? String(value))

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)

const FORBIDDEN_SEGMENTS = new Set(["__proto__", "constructor", "prototype"])

/** A name or a dotted path; a segment that reaches a prototype is refused so no path can write into one. */
function checkFieldPath(field: unknown): void {
  if (typeof field !== "string" || field === "" || field.length > QUERY_LIMITS.field || field.split(".").includes(""))
    fail(`a field is a name or a dotted path (got ${shown(field)})`)
  const segment = (field as string).split(".").find((part) => FORBIDDEN_SEGMENTS.has(part))
  if (segment !== undefined) fail(`a field may not name ${shown(segment)} (got ${shown(field)})`)
}

const isScalar = (value: unknown): boolean =>
  value === null ||
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value))

/** Checks an operator and its value as the query operators type them. */
export function checkCondition(field: unknown, operator: unknown, value: unknown): void {
  if (typeof operator !== "string" || !OPERATORS.has(operator)) fail(`unknown operator ${shown(operator)}`)
  checkFieldPath(field)
  switch (operator) {
    case "IS NULL":
    case "IS NOT NULL":
      if (value !== undefined) fail(`${operator} takes no value (got ${shown(value)})`)
      return
    case "IN":
    case "NOT IN":
      if (!Array.isArray(value)) fail(`IN takes an array (got ${shown(value)})`)
      if ((value as unknown[]).length > QUERY_LIMITS.values)
        fail(`IN takes at most ${QUERY_LIMITS.values} values (got ${(value as unknown[]).length})`)
      if (!(value as unknown[]).every(isScalar))
        fail(`IN takes strings, numbers, booleans or null (got ${shown(value)})`)
      return
    case "BETWEEN":
    case "NOT BETWEEN":
      if (!Array.isArray(value) || value.length !== 2 || !value.every(isScalar))
        fail(`BETWEEN takes [low, high] (got ${shown(value)})`)
      return
    case "LIKE":
    case "NOT LIKE":
      if (typeof value !== "string") fail(`LIKE takes a string (got ${shown(value)})`)
      if ((value as string).length > QUERY_LIMITS.pattern)
        fail(`LIKE takes a pattern of at most ${QUERY_LIMITS.pattern} characters`)
      return
    default:
      if (
        isScalar(value) ||
        ((operator === "=" || operator === "<>") &&
          Array.isArray(value) &&
          value.length <= QUERY_LIMITS.values &&
          value.every(isScalar))
      )
        return
      fail(
        `${operator} takes a string, number, boolean or null${operator === "=" || operator === "<>" ? ", or an array of them" : ""} (got ${shown(value)})`,
      )
  }
}

/** The names a query may start a field with: the collection's built fields and every key an entry has. */
export function fieldsOf(type: CollectionDefinition["type"], entries: readonly ContentEntry[]): Set<string> {
  const fields = new Set(type === "page" ? PAGE_FIELDS : DATA_FIELDS)
  for (const entry of entries) for (const key of Object.keys(entry)) fields.add(key)
  return fields
}

const fieldCache = new WeakMap<readonly ContentEntry[], Set<string>>()

function knownFields(type: CollectionDefinition["type"], entries: readonly ContentEntry[]): Set<string> {
  let fields = fieldCache.get(entries)
  if (!fields) fieldCache.set(entries, (fields = fieldsOf(type, entries)))
  return fields
}

const nonNegative = (value: unknown, name: string): void => {
  if (!Number.isSafeInteger(value) || (value as number) < 0) fail(`${name} must be a non-negative integer`)
}

const checkLocale = (value: unknown): string =>
  typeof value === "string" && value !== "" && value.length <= QUERY_LIMITS.field
    ? value
    : fail(`locale must be the code of a locale (got ${shown(value)})`)

/** The strict check of a query object, so a client cannot make an engine do unbounded work; without `fields` any field name passes. */
export function checkQuery(
  value: unknown,
  fields: ReadonlySet<string> | undefined,
  collection: string,
): CollectionQuery {
  if (!isRecord(value)) fail(`query must be an object (got ${shown(value)})`)
  const query = value as Record<string, unknown>
  for (const key of Object.keys(query)) if (!QUERY_KEYS.has(key)) fail(`unknown query key ${shown(key)}`)
  const field = (name: unknown): void => {
    checkFieldPath(name)
    if (fields && !fields.has((name as string).split(".")[0]!))
      fail(`unknown field ${shown(name)} in collection ${shown(collection)}`)
  }
  let conditions = 0
  const clauses = (list: unknown, depth: number): void => {
    if (!Array.isArray(list)) fail(`where must be an array (got ${shown(list)})`)
    if (depth > QUERY_LIMITS.depth) fail(`groups nest at most ${QUERY_LIMITS.depth} deep`)
    for (const clause of list as unknown[]) {
      if (!isRecord(clause)) fail(`a where clause must be an object (got ${shown(clause)})`)
      const { join, ...rest } = clause as Record<string, unknown>
      if (join !== "AND" && join !== "OR") fail(`join must be "AND" or "OR" (got ${shown(join)})`)
      if (++conditions > QUERY_LIMITS.conditions) fail(`a query takes at most ${QUERY_LIMITS.conditions} conditions`)
      if (Object.hasOwn(rest, "where")) {
        for (const key of Object.keys(rest)) if (key !== "where") fail(`unknown key ${shown(key)} in a where group`)
        clauses(rest.where, depth + 1)
        continue
      }
      for (const key of Object.keys(rest))
        if (key !== "field" && key !== "operator" && key !== "value")
          fail(`unknown key ${shown(key)} in a where condition`)
      checkCondition(rest.field, rest.operator, rest.value)
      field(rest.field)
    }
  }
  if (query.where !== undefined) clauses(query.where, 1)
  if (query.select !== undefined) {
    if (!Array.isArray(query.select)) fail(`select must be an array of fields (got ${shown(query.select)})`)
    if ((query.select as unknown[]).length > QUERY_LIMITS.select)
      fail(`select takes at most ${QUERY_LIMITS.select} fields`)
    ;(query.select as unknown[]).forEach(field)
  }
  if (query.order !== undefined) {
    if (!Array.isArray(query.order))
      fail(`order must be an array of [field, "ASC" | "DESC"] (got ${shown(query.order)})`)
    if ((query.order as unknown[]).length > QUERY_LIMITS.order) fail(`order takes at most ${QUERY_LIMITS.order} fields`)
    for (const item of query.order as unknown[]) {
      if (!Array.isArray(item) || item.length !== 2)
        fail(`order must be an array of [field, "ASC" | "DESC"] (got ${shown(item)})`)
      const [name, direction] = item as unknown[]
      field(name)
      if (direction !== "ASC" && direction !== "DESC")
        fail(`order direction must be "ASC" or "DESC" (got ${shown(direction)})`)
    }
  }
  if (query.limit !== undefined) nonNegative(query.limit, "limit")
  if (query.skip !== undefined) nonNegative(query.skip, "skip")
  if (query.locale !== undefined) checkLocale(query.locale)
  if (query.count !== undefined && typeof query.count !== "boolean")
    fail(`count must be a boolean (got ${shown(query.count)})`)
  return query as CollectionQuery
}

/** A missing field, `undefined` and `null` are all SQL NULL. */
function valueAt(entry: unknown, field: string): unknown {
  let value = entry
  for (const key of field.split(".")) {
    if (!isRecord(value) || !Object.hasOwn(value, key)) return null
    value = value[key]
  }
  return value ?? null
}

const kind = (value: unknown): number =>
  typeof value === "boolean"
    ? 1
    : typeof value === "number"
      ? 2
      : typeof value === "string"
        ? 3
        : Array.isArray(value)
          ? 4
          : 5

/** SQLite's `BINARY` collation: code point order, not UTF-16 code unit order. */
function compareText(a: string, b: string): number {
  if (a === b) return 0
  const left = a[Symbol.iterator]()
  const right = b[Symbol.iterator]()
  for (;;) {
    const x = left.next()
    const y = right.next()
    if (x.done || y.done) return x.done ? (y.done ? 0 : -1) : 1
    const delta = x.value.codePointAt(0)! - y.value.codePointAt(0)!
    if (delta) return delta < 0 ? -1 : 1
  }
}

/** Two non-null values: different types order by type (boolean, number, string, array, object), never equal. */
function compare(a: unknown, b: unknown): number {
  const ka = kind(a)
  const kb = kind(b)
  if (ka !== kb) return ka - kb
  if (ka === 1) return Number(a) - Number(b)
  if (ka === 2) return (a as number) < (b as number) ? -1 : (a as number) > (b as number) ? 1 : 0
  if (ka === 3) return compareText(a as string, b as string)
  return compareText(JSON.stringify(a), JSON.stringify(b))
}

const equal = (a: unknown, b: unknown): boolean => a !== null && b !== null && compare(a, b) === 0

/** `null` is SQL's unknown. */
const ordered = (a: unknown, b: unknown, test: (order: number) => boolean): boolean | null =>
  a === null || b === null ? null : test(compare(a, b))

/** SQLite's text of a value LIKE reads: booleans are 0 and 1, arrays and objects their JSON. */
const textOf = (value: unknown): string =>
  typeof value === "string"
    ? value
    : typeof value === "boolean"
      ? value
        ? "1"
        : "0"
      : typeof value === "number"
        ? String(value)
        : JSON.stringify(value)

const foldAscii = (char: string): string =>
  char.length === 1 && char >= "A" && char <= "Z" ? String.fromCharCode(char.charCodeAt(0) + 32) : char

/** SQLite's LIKE without ESCAPE: `%` any run, `_` one character, case folded for ASCII letters only. */
function like(text: string, pattern: string): boolean {
  const s = Array.from(text, foldAscii)
  const p = Array.from(pattern, foldAscii)
  let i = 0
  let j = 0
  let star = -1
  let mark = 0
  while (i < s.length) {
    if (j < p.length && p[j] !== "%" && (p[j] === "_" || p[j] === s[i])) {
      i++
      j++
    } else if (j < p.length && p[j] === "%") {
      star = j++
      mark = i
    } else if (star !== -1) {
      j = star + 1
      i = ++mark
    } else return false
  }
  while (p[j] === "%") j++
  return j === p.length
}

function matches(entry: unknown, { field, operator, value }: QueryCondition): boolean {
  const actual = valueAt(entry, field)
  switch (operator) {
    case "IS NULL":
      return actual === null
    case "IS NOT NULL":
      return actual !== null
    case "=":
      return equal(actual, value ?? null)
    case "<>":
      return actual !== null && value !== null && !equal(actual, value)
    case ">":
      return ordered(actual, value ?? null, (order) => order > 0) === true
    case ">=":
      return ordered(actual, value ?? null, (order) => order >= 0) === true
    case "<":
      return ordered(actual, value ?? null, (order) => order < 0) === true
    case "<=":
      return ordered(actual, value ?? null, (order) => order <= 0) === true
    case "IN":
    case "NOT IN": {
      const list = value as unknown[]
      if (list.length === 0) return operator === "NOT IN"
      if (actual === null) return false
      const items = Array.isArray(actual) ? actual : [actual]
      const found = items.some((item) => list.some((candidate) => equal(item, candidate)))
      if (operator === "IN") return found
      return !found && !list.includes(null)
    }
    case "BETWEEN":
    case "NOT BETWEEN": {
      const [low, high] = value as [unknown, unknown]
      const above = ordered(actual, low, (order) => order >= 0)
      const below = ordered(actual, high, (order) => order <= 0)
      const inside = above === false || below === false ? false : above === null || below === null ? null : true
      return inside === null ? false : operator === "BETWEEN" ? inside : !inside
    }
    case "LIKE":
    case "NOT LIKE":
      return actual !== null && like(textOf(actual), value as string) === (operator === "LIKE")
  }
}

/** Left to right: `a OR b AND c` is `(a OR b) AND c`. A group is one term. */
function passes(entry: unknown, clauses: readonly QueryClause[]): boolean {
  let result = true
  clauses.forEach((clause, index) => {
    const term = "where" in clause ? passes(entry, clause.where) : matches(entry, clause)
    result = index === 0 ? term : clause.join === "AND" ? result && term : result || term
  })
  return result
}

/** Nulls first ascending, last descending; ties keep source order. */
function sorter(order: ReadonlyArray<readonly [string, QueryDirection]>): (a: unknown, b: unknown) => number {
  return (a, b) => {
    for (const [field, direction] of order) {
      const x = valueAt(a, field)
      const y = valueAt(b, field)
      const result = x === null ? (y === null ? 0 : -1) : y === null ? 1 : compare(x, y)
      if (result) return direction === "DESC" ? -result : result
    }
    return 0
  }
}

function pick(entry: ContentEntry, select: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = { id: entry.id }
  const whole = ["id"]
  for (const field of select.toSorted((a, b) => a.length - b.length)) {
    if (whole.some((taken) => field === taken || field.startsWith(`${taken}.`))) continue
    const value = valueAt(entry, field)
    whole.push(field)
    const keys = field.split(".")
    let target = out
    for (const key of keys.slice(0, -1)) {
      if (!Object.hasOwn(target, key) || !isRecord(target[key]))
        Object.defineProperty(target, key, { value: {}, writable: true, enumerable: true, configurable: true })
      target = target[key] as Record<string, unknown>
    }
    Object.defineProperty(target, keys.at(-1)!, {
      value: structuredClone(value),
      writable: true,
      enumerable: true,
      configurable: true,
    })
  }
  return out
}

export interface QueriedCollection {
  type: CollectionDefinition["type"]
  order?: CollectionDefinition["order"]
  store?: CollectionDefinition["store"]
  /** Who may read it; left out, every visitor. */
  read?: CollectionDefinition["read"]
}

/** What a request from outside may read of a page collection. */
export interface QueryAccess {
  /** Throws the refusal of the page at `path`. */
  enforce(path: string): Promise<void>
  /** The entries whose page the request may read; `undefined` for all. */
  visible(entries: readonly ContentEntry[]): Promise<((entry: ContentEntry) => boolean) | undefined>
  /** Whether the app has an access rule, so `visible` may leave an entry out; without one a query keeps `skip`, `limit` and `count` in SQL. */
  restricted(): boolean
}

/** The path a query asks one page by, as `.path(path)` writes it. */
export function askedPath(query: unknown): string | undefined {
  const where = isRecord(query) && Array.isArray(query.where) ? (query.where as unknown[]) : []
  if (!where.every((clause) => isRecord(clause) && clause.join === "AND")) return undefined
  const clause = where.find((one) => isRecord(one) && one.field === "path" && one.operator === "=") as
    { value?: unknown } | undefined
  return typeof clause?.value === "string" && clause.value.startsWith("/") ? clause.value : undefined
}

/** The engine, over one collection's entries in source order. */
export function runQuery(
  name: string,
  collection: QueriedCollection,
  entries: readonly ContentEntry[],
  value: unknown,
  visible?: (entry: ContentEntry) => boolean,
): ContentEntry[] | Record<string, unknown>[] | number {
  const query = checkQuery(value, knownFields(collection.type, entries), name)
  if (query.locale !== undefined)
    fail(
      `collection ${shown(name)} is read at build, and locale() needs store: "db" read at run time; use where("locale", "=", ${shown(query.locale)})`,
    )
  const where = query.where ?? []
  const readable = visible ? entries.filter(visible) : entries
  const found = where.length ? readable.filter((entry) => passes(entry, where)) : [...readable]
  if (query.count) return found.length
  const order = query.order ?? (collection.order ? [collection.order] : [])
  const sorted = order.length ? found.sort(sorter(order)) : found
  const skip = query.skip ?? 0
  const page = sorted.slice(skip, query.limit === undefined ? undefined : skip + query.limit)
  return query.select ? page.map((entry) => pick(entry, query.select!)) : page.map((entry) => structuredClone(entry))
}

/**
 * A query of a collection with `store: "db"`, run by the store `setDbStore` set: the collection's `order` when the query
 * has none, then `select` over the entries it found. A page query by path is refused as the page is; under an access rule the
 * pages the request may not read are left out before `skip`, `limit` and `count`. A `QueryError` of the store names the
 * collection.
 */
export async function queryRows(
  grant: ReadGrant,
  collection: QueriedCollection,
  value: unknown,
  event?: HamurEvent,
  access?: QueryAccess,
): Promise<ContentEntry[] | Record<string, unknown>[] | number> {
  const { collection: name } = grant
  const rows = rowStore(name)
  const query = checkQuery(value, undefined, name)
  const page = access !== undefined && collection.type === "page"
  const path = page ? askedPath(query) : undefined
  if (path !== undefined) await access!.enforce(path)
  const ordered = query.order || query.count || !collection.order ? query : { ...query, order: [collection.order] }
  const filtered = page && access!.restricted()
  const { count, skip = 0, limit, select, ...all } = ordered
  const found = await rows.query(grant, filtered ? all : ordered, event).catch((error: unknown) => {
    throw error instanceof QueryError && !error.message.startsWith("queryCollection(")
      ? new QueryError(`queryCollection(${shown(name)}): ${error.message}`)
      : error
  })
  if (typeof found === "number") return found
  const visible = filtered ? await access!.visible(found) : undefined
  const readable = visible ? found.filter(visible) : found
  if (filtered && count) return readable.length
  const window = filtered ? readable.slice(skip, limit === undefined ? undefined : skip + limit) : readable
  return window.map((entry) => (select ? pick(entry, select) : { ...entry }))
}

const rowStore = (name: string): DbStore =>
  dbStore() ?? fail(`collection ${shown(name)} has store: "db", which @hamur/cms provides; add cms() to use`)

/** The entries a query of a collection of files runs over; a mixed collection's have the rows of `event`'s tenant merged over them, those in `locale` alone when it is given. */
export async function entriesOf(
  store: ContentStore,
  grant: ReadGrant,
  event?: HamurEvent,
  locale?: string,
): Promise<ContentEntry[]> {
  const { collection: name, only } = grant
  const all = await store.entries(grant)
  const files = only === undefined ? all : all.filter(({ id }) => id === only)
  return store.collections[name]!.mixed ? rowStore(name).merge(grant, files, event, locale) : files
}

/** The entries `query` runs over, and what is left of it: a mixed collection's are read in its locale, and it may name a field only an entry of another locale has. */
async function readFor(
  store: ContentStore,
  grant: ReadGrant,
  query: unknown,
  event?: HamurEvent,
): Promise<{ entries: ContentEntry[]; query: unknown }> {
  const { collection: name } = grant
  if (!store.collections[name]!.mixed || !isRecord(query) || query.locale === undefined)
    return { entries: await entriesOf(store, grant, event), query }
  const { locale, ...rest } = query
  const entries = await entriesOf(store, grant, event, checkLocale(locale))
  if (rest.where !== undefined || rest.select !== undefined || rest.order !== undefined)
    fieldCache.set(entries, knownFields(store.collections[name]!.type, await entriesOf(store, grant, event)))
  return { entries, query: rest }
}

/** What a reader without a grant gets: no entry, with the query checked for its form alone, so no answer tells which fields the entries have. */
export const closedAnswer = (name: string, query: unknown): [] | 0 =>
  checkQuery(query, undefined, name).count ? 0 : []

/** How a query asks for its collection. */
export interface QueryReader {
  /** Reads whoever asks. */
  asApp?: boolean
  /** A reader who is signed out gets a 401 in place of no entries. */
  signIn?: boolean
}

/** The server's run of a query: any collection, exposed or not; `event` is the request a handler names. */
export async function queryStore(
  store: ContentStore,
  name: string,
  query: unknown,
  event?: HamurEvent,
  { asApp = false, signIn = false }: QueryReader = {},
): Promise<unknown> {
  const reader = { as: asApp ? "app" : "reader", signIn } as const
  if (!Object.hasOwn(store.collections, name)) {
    const made = event && (await dbStore()?.collection?.(name, event))
    if (!made) fail(`unknown collection ${shown(name)}`)
    const grant = await grantFor(event, name, made, reader)
    return typeof grant === "string" ? closedAnswer(name, query) : queryRows(grant, made, query, event)
  }
  const collection = store.collections[name]!
  const grant = await grantFor(event, name, collection, reader)
  if (typeof grant === "string") return closedAnswer(name, query)
  if (collection.store === "db") return queryRows(grant, collection, query, event)
  const read = await readFor(store, grant, query, event)
  return runQuery(name, collection, read.entries, read.query)
}

/** What `POST /_hamur/content/query` answers for its body `{ collection, query, signIn? }`; a query for one page by its path is refused as the page is. */
export async function answerQuery(
  store: ContentStore,
  body: unknown,
  access?: QueryAccess,
  event?: HamurEvent,
): Promise<unknown> {
  if (!isRecord(body)) fail("the body must be { collection, query }")
  const { collection, query, signIn, ...rest } = body as Record<string, unknown>
  for (const key of Object.keys(rest)) fail(`unknown key ${shown(key)}; the body is { collection, query }`)
  if (signIn !== undefined && typeof signIn !== "boolean") fail(`signIn must be a boolean (got ${shown(signIn)})`)
  if (typeof collection !== "string") fail(`collection must be a string (got ${shown(collection)})`)
  const name = collection as string
  const meta = Object.hasOwn(store.collections, name)
    ? store.collections[name]!
    : fail(`unknown collection ${shown(name)}`)
  if (!meta.expose) fail(`collection ${shown(name)} is not exposed`)
  const grant = await grantFor(event, name, meta, { signIn: signIn === true })
  if (typeof grant === "string") return closedAnswer(name, query ?? {})
  if (meta.store === "db") return queryRows(grant, meta, query ?? {}, event, access)
  const { entries, query: asked } = await readFor(store, grant, query ?? {}, event)
  if (!access || meta.type !== "page") return runQuery(name, meta, entries, asked)
  const path = askedPath(query)
  if (path !== undefined) await access.enforce(path)
  return runQuery(name, meta, entries, asked, await access.visible(entries))
}

/** A field name of a collection or a dotted path that starts with one; `string` while no collection is typed. */
export type FieldPath<K extends string = string> = K | `${K}.${string}`

type Where<K extends string> = {
  (field: FieldPath<K>, operator: QueryOperator, value?: unknown): QueryGroupBuilder<K>
  (group: (query: QueryGroupBuilder<K>) => unknown): QueryGroupBuilder<K>
}

/** `where`, `andWhere` and `orWhere` combine left to right (`where` is `andWhere`); a callback builds a group. */
export interface QueryGroupBuilder<K extends string = string> {
  where: Where<K>
  andWhere: Where<K>
  orWhere: Where<K>
}

type Chained<B, K extends string> = {
  (field: FieldPath<K>, operator: QueryOperator, value?: unknown): B
  (group: (query: QueryGroupBuilder<K>) => unknown): B
}

/** The top-level key a field path writes: `"author"` for `"author.name"`. */
export type FieldHead<F extends string> = F extends `${infer Head}.${string}` ? Head : F

/** What a query returns: the entry, or after `select` its `id` and the selected top-level keys. */
export type QueryResult<T, S extends string> = [S] extends [never]
  ? T
  : { id: string } & { [K in Exclude<S, "id">]: K extends keyof T ? T[K] : unknown }

/** The builder `queryCollection` returns; `S` collects the top-level keys `select` named, `K` is the field names `where`, `order` and `select` take (dotted paths are typed by their first segment). */
export interface CollectionQueryBuilder<T = ContentEntry, S extends string = never, K extends string = string> {
  where: Chained<CollectionQueryBuilder<T, S, K>, K>
  andWhere: Chained<CollectionQueryBuilder<T, S, K>, K>
  orWhere: Chained<CollectionQueryBuilder<T, S, K>, K>
  /** `where("path", "=", path)`. */
  path(path: string): CollectionQueryBuilder<T, S, K>
  /** Limits the returned fields; `id` is always returned. Calls add up. */
  select<F extends FieldPath<K>>(...fields: F[]): CollectionQueryBuilder<T, S | FieldHead<F>, K>
  /** Stacks: the first call sorts first. Without one, the collection's `order`, else source order. */
  order(field: FieldPath<K>, direction: QueryDirection): CollectionQueryBuilder<T, S, K>
  /**
   * The entries in a locale, of a collection with `store: "db"` read at run time. With `settings.localeFallback` of the site, an entry that
   * has no translation in it is read in `i18n.defaultLocale`.
   */
  locale(code: string): CollectionQueryBuilder<T, S, K>
  limit(limit: number): CollectionQueryBuilder<T, S, K>
  skip(skip: number): CollectionQueryBuilder<T, S, K>
  all(): Promise<QueryResult<T, S>[]>
  first(): Promise<QueryResult<T, S> | undefined>
  count(): Promise<number>
}

const prefixed = (error: unknown): unknown =>
  error instanceof QueryError && !error.message.startsWith("queryCollection(")
    ? new QueryError(`queryCollection: ${error.message}`)
    : error

function clauseAdder(clauses: QueryClause[], join: "AND" | "OR") {
  return (
    field: string | ((query: QueryGroupBuilder<string>) => unknown),
    operator?: QueryOperator,
    value?: unknown,
  ): void => {
    if (typeof field === "function") {
      const group: QueryClause[] = []
      field(groupBuilder(group))
      clauses.push({ join, where: group })
      return
    }
    try {
      checkCondition(field, operator, value)
    } catch (error) {
      throw prefixed(error)
    }
    clauses.push(
      value === undefined ? { join, field, operator: operator! } : { join, field, operator: operator!, value },
    )
  }
}

function groupBuilder(clauses: QueryClause[]): QueryGroupBuilder {
  const builder = {} as QueryGroupBuilder
  const chain = (add: ReturnType<typeof clauseAdder>): Where<string> =>
    ((field: never, operator?: QueryOperator, value?: unknown) => {
      add(field, operator, value)
      return builder
    }) as Where<string>
  builder.where = chain(clauseAdder(clauses, "AND"))
  builder.andWhere = builder.where
  builder.orWhere = chain(clauseAdder(clauses, "OR"))
  return builder
}

/** The builder over `run`, which takes the checked-later query object and answers what the engine answers. */
export function createQuery<T = ContentEntry, K extends string = string>(
  run: (query: CollectionQuery) => Promise<unknown>,
): CollectionQueryBuilder<T, never, K> {
  const where: QueryClause[] = []
  const state: {
    select?: string[]
    order?: Array<[string, QueryDirection]>
    limit?: number
    skip?: number
    locale?: string
  } = {}
  const execute = async (query: CollectionQuery): Promise<unknown> => {
    try {
      return await run(query)
    } catch (error) {
      throw prefixed(error)
    }
  }
  const paging = (value: number, name: "limit" | "skip"): void => {
    if (!Number.isSafeInteger(value) || value < 0)
      throw new QueryError(`queryCollection: ${name} must be a non-negative integer`)
    state[name] = value
  }
  const listed = (): CollectionQuery => ({ ...(where.length ? { where } : {}), ...state })
  const builder: CollectionQueryBuilder<T> = {
    where: undefined as never,
    andWhere: undefined as never,
    orWhere: undefined as never,
    path: (path) => builder.where("path", "=", path),
    select(...fields) {
      state.select = [...(state.select ?? []), ...fields]
      return builder as never
    },
    order(field, direction) {
      ;(state.order ??= []).push([field, direction])
      return builder
    },
    locale(code) {
      try {
        state.locale = checkLocale(code)
      } catch (error) {
        throw prefixed(error)
      }
      return builder
    },
    limit(value) {
      paging(value, "limit")
      return builder
    },
    skip(value) {
      paging(value, "skip")
      return builder
    },
    all: () => execute(listed()) as Promise<T[]>,
    first: async () => ((await execute({ ...listed(), limit: 1 })) as T[])[0],
    count: () =>
      execute({
        ...(where.length ? { where } : {}),
        ...(state.locale === undefined ? {} : { locale: state.locale }),
        count: true,
      }) as Promise<number>,
  }
  const chain = (add: ReturnType<typeof clauseAdder>): Chained<CollectionQueryBuilder<T>, string> =>
    ((field: never, operator?: QueryOperator, value?: unknown) => {
      add(field, operator, value)
      return builder
    }) as Chained<CollectionQueryBuilder<T>, string>
  builder.where = chain(clauseAdder(where, "AND"))
  builder.andWhere = builder.where
  builder.orWhere = chain(clauseAdder(where, "OR"))
  return builder as unknown as CollectionQueryBuilder<T, never, K>
}
