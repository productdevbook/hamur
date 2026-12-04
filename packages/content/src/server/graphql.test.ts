import { expect, test } from "bun:test"
import { createStore } from "../runtime/store.ts"
import { contentItem, contentList, graphqlQuery, jsonField } from "./graphql.ts"
import { REST_LIMIT } from "./rest.ts"

const entry = (id: string, fields: Record<string, unknown>) => ({
  collection: "blog",
  id,
  stem: id,
  extension: "md",
  ...fields,
})
const store = createStore({
  blog: {
    type: "page",
    expose: true,
    order: ["date", "DESC"],
    load: async () => ({
      default: [
        entry("a", { path: "/a", date: "2026-01-01", n: 3 }),
        entry("b", { path: "/b", date: "2026-02-01", n: 1 }),
      ],
    }),
  },
  authors: { type: "data", expose: false, load: async () => ({ default: [] }) },
})

const ids = async (args: Parameters<typeof contentList>[2]) =>
  ((await contentList(store, "blog", args)) as Array<{ id: string }>).map(({ id }) => id)

test("the arguments run as REST's query: values read as JSON or text, the collection's order by default, limit capped", async () => {
  expect(await ids({ limit: 1 })).toEqual(["b"])
  expect(await ids({ where: [{ field: "n", operator: ">=", value: "2" }] })).toEqual(["a"])
  expect(await ids({ where: [{ field: "date", value: "2026-01-01" }] })).toEqual(["a"])
  expect(await ids({ order: [{ field: "n" }], skip: 1 })).toEqual(["a"])
  expect(await ids({ where: [{ field: "title", operator: "is null" }] })).toEqual(["b", "a"])
  expect(graphqlQuery({ limit: 5000 }).limit).toBe(REST_LIMIT)
  expect(graphqlQuery({}).limit).toBe(REST_LIMIT)
})

test("the engine's guards answer as REST does: 400 for an unknown field or a forbidden segment, 404 for an unexposed collection", async () => {
  const refusal = (promise: Promise<unknown>) =>
    promise.then(
      () => undefined,
      (error: { status: number; message: string }) => ({ status: error.status, message: error.message }),
    )
  expect(await refusal(contentList(store, "blog", { where: [{ field: "nope", value: "1" }] }))).toEqual({
    status: 400,
    message: 'unknown field "nope" in collection "blog"',
  })
  expect(await refusal(contentList(store, "blog", { order: [{ field: "id.__proto__" }] }))).toEqual({
    status: 400,
    message: 'a field may not name "__proto__" (got "id.__proto__")',
  })
  expect(await refusal(contentList(store, "blog", { limit: -1 }))).toEqual({
    status: 400,
    message: "limit must be a non-negative integer",
  })
  expect(await refusal(contentList(store, "authors", {}))).toEqual({
    status: 404,
    message: 'unknown collection "authors"',
  })
})

test("an item is found by its key, null when none matches; a JSON field answers its value as text", async () => {
  expect(await contentItem(store, "blog", "path", "/b")).toMatchObject({ id: "b" })
  expect(await contentItem(store, "blog", "path", "/nope")).toBeNull()
  expect(jsonField("body")({ body: ["root", {}] })).toBe('["root",{}]')
  expect(jsonField("body")({})).toBeNull()
})
