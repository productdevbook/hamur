import { describe, expect, test } from "bun:test"
import type { LazyServerRoute } from "./routes.ts"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "./standard-schema.ts"
import type { Handler } from "../app/server-function.ts"
import { defineHandler } from "../runtime/function.ts"
import { getOpenAPIDocument } from "./openapi.ts"
import { cursorInput, cursorPage, offsetInput, offsetPage } from "./pagination.ts"

const run = async <O>(schema: StandardSchemaV1<unknown, O>, value: unknown) => schema["~standard"].validate(value)
const messages = (result: StandardSchemaV1.Result<unknown>) =>
  (result.issues ?? []).map((issue) => `${issue.path?.join(".")}: ${issue.message}`)

const text: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) => (typeof value === "string" ? { value } : { issues: [{ message: "not a string" }] }),
  },
}

describe("cursorInput", () => {
  const schema = cursorInput()

  test("defaults limit to 20 and leaves cursor out", async () => {
    expect(await run(schema, undefined)).toEqual({ value: { limit: 20 } })
    expect(await run(schema, {})).toEqual({ value: { limit: 20 } })
  })

  test("takes numbers and decimal integer strings", async () => {
    expect(await run(schema, { limit: "7", cursor: "abc_-123" })).toEqual({ value: { cursor: "abc_-123", limit: 7 } })
    expect(await run(schema, { limit: 100 })).toEqual({ value: { limit: 100 } })
  })

  test.each([0, 101, 1.5, "1.5", "abc", "", "0x10", null, -3])("refuses limit %p", async (limit) => {
    expect(messages(await run(schema, { limit }))).toEqual(["limit: limit must be an integer from 1 to 100"])
  })

  test.each(["not base64url!", "a=", "", 5, "x".repeat(1025)])("refuses cursor %p", async (cursor) => {
    expect(messages(await run(schema, { cursor }))).toEqual(["cursor: cursor must be a cursor this API returned"])
  })

  test("accepts a cursor of 1024 characters", async () => {
    expect((await run(schema, { cursor: "x".repeat(1024) })).issues).toBeUndefined()
  })

  test("reports every bad field", async () => {
    expect(messages(await run(schema, { limit: 0, cursor: "!" }))).toHaveLength(2)
  })

  test("options set the default and the maximum", async () => {
    const custom = cursorInput({ limit: { default: 10, max: 50 } })
    expect(await run(custom, {})).toEqual({ value: { limit: 10 } })
    expect(messages(await run(custom, { limit: 51 }))).toEqual(["limit: limit must be an integer from 1 to 50"])
  })

  test("jsonSchema", () => {
    const converter = (schema as unknown as StandardJSONSchemaV1)["~standard"].jsonSchema
    expect(converter.input({ target: "draft-2020-12" })).toEqual({
      type: "object",
      properties: {
        cursor: { type: "string", maxLength: 1024 },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 20 },
      },
    })
  })
})

describe("offsetInput", () => {
  const schema = offsetInput()

  test("defaults", async () => {
    expect(await run(schema, {})).toEqual({ value: { page: 1, perPage: 20 } })
  })

  test("takes numeric strings", async () => {
    expect(await run(schema, { page: "3", perPage: "50" })).toEqual({ value: { page: 3, perPage: 50 } })
  })

  test.each([0, -1, 1.2, "x"])("refuses page %p", async (page) => {
    expect(messages(await run(schema, { page }))).toEqual(["page: page must be an integer from 1"])
  })

  test.each([0, 101, "x"])("refuses perPage %p", async (perPage) => {
    expect(messages(await run(schema, { perPage }))).toEqual(["perPage: perPage must be an integer from 1 to 100"])
  })
})

describe("pages", () => {
  test("cursorPage validates every item and prefixes the path", async () => {
    const schema = cursorPage(text)
    expect(await run(schema, { items: ["a", "b"], nextCursor: null })).toEqual({
      value: { items: ["a", "b"], nextCursor: null },
    })
    expect(messages(await run(schema, { items: ["a", 2], nextCursor: 3 }))).toEqual([
      "nextCursor: nextCursor must be a string or null",
      "items.1: not a string",
    ])
    expect(messages(await run(schema, {}))).toContain("items: items must be an array")
  })

  test("offsetPage validates the counts", async () => {
    const schema = offsetPage(text)
    const page = { items: ["a"], page: 1, perPage: 20, total: 1, pages: 1 }
    expect(await run(schema, page)).toEqual({ value: page })
    expect(messages(await run(schema, { ...page, page: 0, total: -1 }))).toEqual([
      "page: page must be an integer from 1",
      "total: total must be an integer from 0",
    ])
  })
})

describe("routed handler document", () => {
  test("input is the query parameters and output the 200", async () => {
    const item = {
      "~standard": {
        ...text["~standard"],
        jsonSchema: { input: () => ({ type: "string" }), output: () => ({ type: "string" }) },
      },
    }
    const handler = defineHandler({
      route: "/posts",
      method: "GET",
      input: cursorInput(),
      output: cursorPage(item),
      handler: () => ({ items: [], nextCursor: null }),
    } as never) as unknown as Handler<never, unknown>
    const route: LazyServerRoute = {
      name: "posts",
      path: "/posts",
      method: "GET",
      fn: { id: "posts", name: "posts", file: "posts.ts", export: "default", raw: false },
      handler: async () => ({ default: handler }),
    }
    const document = await getOpenAPIDocument({ routes: [route] })
    const operation = document.paths["/posts"]!.get as {
      parameters: Array<Record<string, unknown>>
      responses: Record<string, { content: { "application/json": { schema: unknown } } }>
    }
    expect(operation.parameters.map((parameter) => [parameter.name, parameter.in])).toEqual([
      ["cursor", "query"],
      ["limit", "query"],
    ])
    expect(operation.parameters[1]!.schema).toEqual({ type: "integer", minimum: 1, maximum: 100, default: 20 })
    expect(operation.responses["200"]!.content["application/json"].schema).toEqual({
      type: "object",
      required: ["items", "nextCursor"],
      properties: {
        items: { type: "array", items: { type: "string" } },
        nextCursor: { type: ["string", "null"] },
      },
    })
  })
})
