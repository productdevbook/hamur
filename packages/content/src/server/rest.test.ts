import { expect, test } from "bun:test"
import { createStore } from "../runtime/store.ts"
import { answerRest, missingCollection, REST_LIMIT, restQuery } from "./rest.ts"

const entry = (id: string, fields: Record<string, unknown>) => ({
  collection: "blog",
  id,
  stem: id,
  extension: "md",
  ...fields,
})
const BLOG = [
  entry("a", { date: "2026-01-01", n: 3, tags: ["x"], draft: false }),
  entry("b", { date: "2026-02-01", n: 1, tags: ["y"], draft: true }),
  entry("c", { date: "2026-03-01", n: 2, tags: [], title: "3" }),
]
const store = createStore({
  blog: { type: "data", expose: true, load: async () => ({ default: BLOG }) },
  authors: { type: "data", expose: false, load: async () => ({ default: [] }) },
})

async function refusal(promise: Promise<unknown>): Promise<{ status: number; message: string }> {
  try {
    await promise
  } catch (error) {
    const { status, message } = error as { status: number; message: string }
    return { status, message }
  }
  throw new Error("expected a refusal")
}

const ids = async (input: Record<string, unknown>) =>
  ((await answerRest(store, "blog", input)) as Array<{ id: string }>).map(({ id }) => id)

test("where[field]=x is equality, read as JSON when it parses to a scalar, else as text", async () => {
  expect(await ids({ "where[n]": "3" })).toEqual(["a"])
  expect(await ids({ "where[draft]": "true" })).toEqual(["b"])
  expect(await ids({ "where[date]": "2026-02-01" })).toEqual(["b"])
  expect(await ids({ "where[title]": '"3"' })).toEqual(["c"])
  expect(await ids({ "where[title]": "3" })).toEqual([])
})

test("where[field][operator] takes the engine's operators in any case; IN takes a JSON array, repeated values or one value", async () => {
  expect(await ids({ "where[n][>=]": "2" })).toEqual(["a", "c"])
  expect(await ids({ "where[tags][in]": '["y","x"]' })).toEqual(["a", "b"])
  expect(await ids({ "where[tags][IN]": ["x", "y"] })).toEqual(["a", "b"])
  expect(await ids({ "where[tags][IN]": "y" })).toEqual(["b"])
  expect(await ids({ "where[n][BETWEEN]": "[1,2]" })).toEqual(["b", "c"])
  expect(await ids({ "where[title][IS NULL]": "" })).toEqual(["a", "b"])
  expect(await ids({ "where[n][>]": "1", "where[draft]": "false" })).toEqual(["a"])
})

test("order takes field, field:asc and field:desc, comma-separated or repeated; skip and limit page the result", async () => {
  expect(await ids({ order: "n" })).toEqual(["b", "c", "a"])
  expect(await ids({ order: "draft:desc,date:DESC" })).toEqual(["b", "a", "c"])
  expect(await ids({ order: ["draft:asc", "n:desc"] })).toEqual(["c", "a", "b"])
  expect(await ids({ order: "date:desc", skip: "1", limit: "1" })).toEqual(["b"])
})

test(`limit is ${REST_LIMIT} without one and is capped at ${REST_LIMIT}`, () => {
  expect(restQuery({})).toEqual({ limit: REST_LIMIT })
  expect(restQuery({ limit: "100000" }).limit).toBe(REST_LIMIT)
  expect(restQuery({ limit: "0" }).limit).toBe(0)
})

test.each<[string, Record<string, unknown>, string]>([
  ["an unknown field", { "where[nope]": "1" }, 'unknown field "nope" in collection "blog"'],
  ["an unknown operator", { "where[n][==]": "1" }, 'unknown operator "=="'],
  [
    "a field through __proto__",
    { "where[id.__proto__.x]": "1" },
    'a field may not name "__proto__" (got "id.__proto__.x")',
  ],
  [
    "an order field through constructor",
    { order: "constructor:asc" },
    'a field may not name "constructor" (got "constructor")',
  ],
  ["an unknown order field", { order: "nope" }, 'unknown field "nope" in collection "blog"'],
  ["a bad direction", { order: "n:up" }, 'order takes field, field:asc or field:desc (got "n:up")'],
  ["a negative limit", { limit: "-1" }, "limit must be a non-negative integer"],
  ["a repeated skip", { skip: ["1", "2"] }, "skip must be a non-negative integer"],
  [
    "an unknown parameter",
    { select: "id" },
    'unknown query parameter "select"; use where[field], where[field][operator], order, limit and skip',
  ],
  [
    "a nested where key",
    { "where[a][b][c]": "1" },
    'unknown query parameter "where[a][b][c]"; use where[field], where[field][operator], order, limit and skip',
  ],
  ["BETWEEN with one value", { "where[n][BETWEEN]": "1" }, "BETWEEN takes [low, high] (got 1)"],
])("%s answers 400", async (_, input, message) => {
  const toString = Object.prototype.toString
  expect(await refusal(answerRest(store, "blog", input))).toEqual({ status: 400, message })
  expect({}.toString).toBe(toString)
})

test("an unexposed or unknown collection answers 404 with one message, so the answer does not tell them apart", async () => {
  expect(await refusal(answerRest(store, "authors", {}))).toEqual({
    status: 404,
    message: 'unknown collection "authors"',
  })
  expect(await refusal(answerRest(store, "nope", {}))).toEqual({ status: 404, message: 'unknown collection "nope"' })
  expect(await refusal(Promise.resolve().then(() => missingCollection({ collection: "authors" })))).toEqual({
    status: 404,
    message: 'unknown collection "authors"',
  })
})

test("a result is a copy: editing it never reaches the store", async () => {
  const [first] = (await answerRest(store, "blog", { limit: "1" })) as Array<Record<string, unknown>>
  first!.n = 99
  expect(((await answerRest(store, "blog", { limit: "1" })) as Array<Record<string, unknown>>)[0]!.n).toBe(3)
})
