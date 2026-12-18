import { describe, expect, test } from "bun:test"
import { jsonSchema, schemaProblem, typeOfSchema, type JsonSchema } from "./json-schema.ts"

const object = (properties: Record<string, unknown>, more: JsonSchema = {}): JsonSchema => ({
  type: "object",
  properties,
  ...more,
})

const issuesOf = async (field: JsonSchema, value: unknown) => {
  const result = await jsonSchema(object({ field }))["~standard"].validate({ field: value })
  return result.issues?.map(({ message, path }) => `${path!.join(".")}: ${message}`) ?? []
}

describe("schemaProblem", () => {
  test("passes the schema of every kind of field the admin edits", () => {
    const schema = object(
      {
        title: { type: "string", title: "Title", minLength: 1, maxLength: 200, default: "" },
        intro: { type: "string", "x-hamur-cms": "textarea" },
        text: { type: "object", "x-hamur-cms": "markdown" },
        price: { type: "number", minimum: 0, multipleOf: 0.01 },
        seats: { type: "integer", exclusiveMinimum: 0 },
        free: { type: "boolean" },
        day: { type: "string", format: "date" },
        at: { type: "string", format: "date-time" },
        kind: { enum: ["a", "b"] },
        tags: { type: "array", items: { enum: ["x", "y"] }, uniqueItems: true },
        cover: { type: "string", "x-hamur-cms": "media" },
        author: { type: "string", "x-hamur-cms": { reference: "authors" } },
        rows: { type: "array", items: object({ label: { type: "string" } }, { required: ["label"] }) },
        place: object({ city: { type: "string" } }),
      },
      { required: ["title"], additionalProperties: false },
    )
    expect(schemaProblem(schema)).toBeUndefined()
    expect(schemaProblem({ $schema: "https://json-schema.org/draft/2020-12/schema", ...schema })).toBeUndefined()
  })

  let deep: JsonSchema = { type: "string" }
  for (let depth = 0; depth < 10; depth++) deep = object({ in: deep })
  const many = Object.fromEntries(Array.from({ length: 501 }, (_, index) => [`f${index}`, { type: "string" }]))

  test.each<[unknown, string]>([
    [null, 'schema must be a JSON Schema of type "object" (got null)'],
    [{ type: "string" }, 'schema must be a JSON Schema of type "object" (got {"type":"string"})'],
    [object({ a: {} }), "schema.properties.a must have a type or an enum"],
    [object({ a: { type: "null" } }), "schema.properties.a.type must be one of"],
    [object({ a: { type: "string", pattern: "(a+)+" } }), 'schema.properties.a has "pattern", a keyword'],
    [object({ a: { $ref: "#/x" } }), "schema.properties.a must have a type or an enum"],
    [object({ a: { type: "string", $ref: "#/x" } }), 'schema.properties.a has "$ref", a keyword'],
    [object({ a: { enum: [] } }), "schema.properties.a.enum must list at least one value"],
    [object({ a: { type: "string", maxLength: -1 } }), "schema.properties.a.maxLength must be a whole number from 0"],
    [object({ a: { type: "number", multipleOf: 0 } }), "schema.properties.a.multipleOf must be a number above 0"],
    [object({ path: { type: "string" } }), 'schema has a field "path", which every entry has'],
    [object({ "a.b": { type: "string" } }), 'schema has a field "a.b"; a field is 1 to 100 characters'],
    [object({ $fileHash: { type: "string" } }), 'schema has a field "$fileHash"'],
    [JSON.parse('{"type":"object","properties":{"__proto__":{"type":"string"}}}'), 'schema has a field "__proto__"'],
    [object({}, { required: ["x"] }), 'schema.required names "x", which is not in properties'],
    [deep, "nests more than 8 deep"],
    [object(many), "schema has more than 500 fields"],
  ])("refuses %#", (schema, message) => {
    expect(schemaProblem(schema)).toContain(message)
  })
})

describe("jsonSchema", () => {
  test.each<[JsonSchema, unknown, string[]]>([
    [{ type: "string", maxLength: 2 }, "😀😀", []],
    [{ type: "string", maxLength: 2 }, "abc", ["field: Must be at most 2 characters"]],
    [{ type: "string" }, 3, ["field: Expected a string"]],
    [{ type: "integer" }, 1.5, ["field: Expected a whole number"]],
    [{ type: "number", multipleOf: 0.01 }, 19.99, []],
    [{ type: "number", multipleOf: 0.01 }, 19.999, ["field: Must be a multiple of 0.01"]],
    [{ type: "number", minimum: 1, maximum: 2 }, 3, ["field: Must be at most 2"]],
    [{ type: "string", format: "date" }, "2024-02-29", []],
    [{ type: "string", format: "date" }, "2023-02-29", ["field: Expected a date, such as 2026-01-31"]],
    [{ type: "string", format: "date-time" }, "2026-01-31T09:00:00Z", []],
    [
      { type: "string", format: "date-time" },
      "2026-01-31",
      ["field: Expected a date and time, such as 2026-01-31T09:00:00Z"],
    ],
    [{ enum: ["a", "b"] }, "c", ['field: Expected one of "a", "b"']],
    [
      { type: "array", uniqueItems: true },
      [
        { a: 1, b: 2 },
        { b: 2, a: 1 },
      ],
      ["field: Must not hold an item twice"],
    ],
    [{ type: "array", items: { type: "string" } }, ["a", 1], ["field.1: Expected a string"]],
    [object({ a: { type: "string" } }, { required: ["a"] }), {}, ["field.a: Required"]],
    [object({}, { additionalProperties: false }), { b: 1 }, ["field.b: Unknown field"]],
    [object({}), { toString: 1, b: 1 }, []],
  ])("checks %j against %j", async (schema, value, issues) => {
    expect(await issuesOf(schema, value)).toEqual(issues)
  })

  test("lists 100 issues at most", async () => {
    expect(await issuesOf({ type: "array", items: { type: "string" } }, Array(5000).fill(1))).toHaveLength(100)
  })
})

test("typeOfSchema writes the type of the values a schema takes", () => {
  expect(
    typeOfSchema(
      object(
        {
          title: { type: "string" },
          "the kind": { enum: ["a", 1] },
          rows: { type: "array", items: object({ n: { type: "integer" } }) },
          text: { type: "object" },
        },
        { required: ["title"] },
      ),
    ),
  ).toBe('{ title: string; "the kind"?: "a" | 1; rows?: Array<{ n?: number }>; text?: Record<string, unknown> }')
})
