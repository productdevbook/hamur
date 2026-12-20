import { createError, type HamurEvent, type StandardJSONSchemaV1, type StandardSchemaV1 } from "hamur/server"
import { grantFor } from "../runtime/grant.ts"
import {
  QueryError,
  askedPath,
  closedAnswer,
  entriesOf,
  queryRows,
  runQuery,
  type CollectionQuery,
  type QueryClause,
  type QueryCondition,
  type QueryOperator,
} from "../runtime/query.ts"
import type { ContentStore } from "../runtime/store.ts"
import { accessFor } from "./access.ts"

/** The most entries one REST answer holds, and its `limit` when none is sent. */
export const REST_LIMIT = 100

type DocumentedSchema = StandardSchemaV1<unknown, unknown> & StandardJSONSchemaV1<unknown, unknown>

const shown = (value: unknown): string => JSON.stringify(value) ?? String(value)

function fail(message: string): never {
  throw new QueryError(message)
}

const WHERE = /^where\[([^[\]]+)\](?:\[([^[\]]+)\])?$/
const NO_VALUE = new Set(["IS NULL", "IS NOT NULL"])
const LISTS = new Set(["IN", "NOT IN"])

/** A query value is its JSON when it parses to a scalar or an array, else the text: `3` is a number, `"3"` the string. */
function readValue(text: string): unknown {
  try {
    const value: unknown = JSON.parse(text)
    if (value === null || typeof value !== "object" || Array.isArray(value)) return value
  } catch {}
  return text
}

const listOf = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : [String(value)])

/** A `where` condition from its field, operator (default `=`) and sent text or texts, read as `restQuery` reads a query string. */
export function condition(field: string, written: string | undefined, sent: unknown): QueryCondition {
  const operator = (written === undefined ? "=" : written.toUpperCase()) as QueryOperator
  const texts = listOf(sent)
  if (NO_VALUE.has(operator))
    return texts.every((text) => text === "") ? { field, operator } : { field, operator, value: readValue(texts[0]!) }
  const values = texts.map(readValue)
  if (values.length > 1) return { field, operator, value: values }
  const value = values[0]
  return { field, operator, value: LISTS.has(operator) && !Array.isArray(value) ? [value] : value }
}

function count(name: string, sent: unknown): number {
  if (typeof sent !== "string" || !/^\d{1,15}$/.test(sent)) fail(`${name} must be a non-negative integer`)
  return Number(sent)
}

function orderOf(sent: unknown): Array<[string, "ASC" | "DESC"]> {
  return listOf(sent)
    .flatMap((text) => text.split(","))
    .map((item): [string, "ASC" | "DESC"] => {
      const at = item.lastIndexOf(":")
      const field = at === -1 ? item : item.slice(0, at)
      const direction = at === -1 ? "asc" : item.slice(at + 1).toLowerCase()
      if (field === "" || (direction !== "asc" && direction !== "desc"))
        fail(`order takes field, field:asc or field:desc (got ${shown(item)})`)
      return [field, direction === "asc" ? "ASC" : "DESC"]
    })
}

/** The query string of `GET /api/_content/<collection>` as the engine's query; `limit` is capped at `REST_LIMIT`. */
export function restQuery(input: unknown): CollectionQuery {
  const params = input !== null && typeof input === "object" ? (input as Record<string, unknown>) : {}
  const where: QueryClause[] = []
  const query: CollectionQuery = { limit: REST_LIMIT }
  for (const key of Object.keys(params)) {
    const sent = params[key]
    if (key === "limit") query.limit = Math.min(count(key, sent), REST_LIMIT)
    else if (key === "skip") query.skip = count(key, sent)
    else if (key === "order") query.order = orderOf(sent)
    else {
      const match =
        WHERE.exec(key) ??
        fail(`unknown query parameter ${shown(key)}; use where[field], where[field][operator], order, limit and skip`)
      where.push({ join: "AND", ...condition(match[1]!, match[2], sent) })
    }
  }
  if (where.length) query.where = where
  return query
}

/** Runs `query` (built by `build`, which may throw a `QueryError`) over an exposed collection: 404 for one the store does not expose, 400 for a query the engine refuses, and what the page answers for a query for one page by its path. A reader who may not read the collection gets no entries. REST and GraphQL both answer through it, with the documents `event` may read. */
export async function answerExposed(
  store: ContentStore,
  name: string,
  build: () => CollectionQuery,
  event?: HamurEvent,
): Promise<unknown> {
  const meta = Object.hasOwn(store.collections, name) ? store.collections[name] : undefined
  if (!meta?.expose) throw createError({ status: 404, message: `unknown collection ${shown(name)}` })
  try {
    const grant = await grantFor(event, name, meta)
    if (typeof grant === "string") return closedAnswer(name, build())
    if (meta.store === "db") return await queryRows(grant, meta, build(), event, event && accessFor(event))
    const query = build()
    const access = event && meta.type === "page" ? accessFor(event) : undefined
    const path = askedPath(query)
    if (path !== undefined) await access?.enforce(path)
    const entries = await entriesOf(store, grant, event)
    return runQuery(name, meta, entries, query, await access?.visible(entries))
  } catch (error) {
    if (error instanceof QueryError) throw createError({ status: 400, message: error.message })
    throw error
  }
}

/** The answer of `GET /api/_content/<name>`. */
export const answerRest = (store: ContentStore, name: string, input: unknown, event?: HamurEvent): Promise<unknown> =>
  answerExposed(store, name, () => restQuery(input), event)

/** `GET /api/_content/<name>` of a name with no route: unknown, or not exposed. */
export function missingCollection(input: unknown): never {
  const name = (input as { collection?: unknown } | null)?.collection
  throw createError({ status: 404, message: `unknown collection ${shown(String(name))}` })
}

function documented(schema: Record<string, unknown>): DocumentedSchema {
  return {
    "~standard": {
      version: 1,
      vendor: "hamur-content",
      validate: (value: unknown) => ({ value }),
      jsonSchema: { input: () => schema, output: () => schema },
    },
  }
}

/** The query parameters as OpenAPI lists them; `where[...]` keys have no fixed names, so the operation's description gives them. */
export const restInput: DocumentedSchema = documented({
  type: "object",
  properties: {
    order: {
      type: "string",
      description: "Comma-separated `field`, `field:asc` or `field:desc`; the collection's order without it.",
    },
    limit: {
      type: "integer",
      minimum: 0,
      description: `At most ${REST_LIMIT} entries are answered: a larger value is cut to ${REST_LIMIT}, and no limit means ${REST_LIMIT}.`,
    },
    skip: { type: "integer", minimum: 0 },
  },
})

/** The success body: an array of the collection's entries, each `item`. */
export const restOutput = (item: Record<string, unknown>): DocumentedSchema => documented(item)

const ERROR = {
  type: "object",
  required: ["status", "message"],
  properties: { status: { type: "integer" }, message: { type: "string" } },
}

export const restResponses = {
  400: {
    description: "An unknown field or operator, or a bad value",
    content: { "application/json": { schema: ERROR } },
  },
  404: { description: "An unknown or unexposed collection", content: { "application/json": { schema: ERROR } } },
}

export const REST_DESCRIPTION =
  "Filter with `where[field]=value` (equal) or `where[field][operator]=value`, an operator of the queryCollection table (`>=`, `IN`, `LIKE`, …), URL-encoded. A value is read as JSON when it is a number, boolean, null, quoted string or array, else as text; `IN` and `BETWEEN` take a JSON array or repeated parameters. A field is a name or a dotted path."

export const CLOSED_DESCRIPTION = `${REST_DESCRIPTION} Answers no entries to a caller who may not read this collection.`
