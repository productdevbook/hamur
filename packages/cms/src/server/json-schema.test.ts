import { describe, expect, test } from "bun:test"
import { collectionInput } from "./collections.ts"
import { currentSchema, jsonSchema, schemaProblem, typeOfSchema, type JsonSchema } from "./json-schema.ts"

const object = (properties: Record<string, unknown>, more: JsonSchema = {}): JsonSchema => ({
  type: "object",
  properties,
  ...more,
})

const issuesOf = async (field: JsonSchema, value: unknown) => {
  const result = await jsonSchema(object({ field }))["~standard"].validate({ field: value })
  return result.issues?.map(({ message, path }) => `${path!.join(".")}: ${message}`) ?? []
}

/** `[1, [1, … "end"]]`, `depth` arrays. */
function nested(depth: number, wrap = (value: unknown[]): unknown => value): unknown {
  let value: unknown = "end"
  for (let level = 0; level < depth; level++) value = wrap([1, value])
  return value
}

test.each(["stem", "extension", "excerpt", "headings", "toc", "readingTime", "navigationDirs"])(
  "a page collection cannot have a field %s, which its pages have; a data collection can",
  (name) => {
    const schema = object({ [name]: { type: "string" } })
    expect(() => collectionInput({ type: "page", schema }, "name")).toThrow(
      `schema has a field "${name}", which every page has; choose another name`,
    )
    expect(collectionInput({ type: "data", schema }, "name")).toMatchObject({ type: "data" })
  },
)

describe("schemaProblem", () => {
  const values = (count: number) => Array.from({ length: count }, (_, index) => `v${index}`)

  test.each([
    [object({ kind: { enum: values(501) } }), "schema.properties.kind.enum lists 501 values; it takes at most 500"],
    [
      object({ tags: { type: "array", items: { enum: ["a", "x".repeat(199)] } } }),
      "schema.properties.tags.items.enum[1] is longer than 200 characters",
    ],
    [object({ a: { type: "string" } }, { required: ["a", "a"] }), 'schema.required names "a" twice'],
    [
      object({ a: { type: "string", description: "é".repeat(40_000) } }),
      "schema is 80071 bytes of JSON; it takes at most 65536",
    ],
  ])("bounds what every save reads", (schema, problem) => {
    expect(schemaProblem(schema)).toBe(problem)
  })

  test("a schema at the byte limit is taken again as it is stored", () => {
    const empty = JSON.stringify(object({ a: { type: "string", title: "" } })).length
    const schema = object({ a: { type: "string", title: "x".repeat(65_536 - empty) } })
    const made = collectionInput({ type: "page", schema }, "name")
    const again = collectionInput({ singleton: true }, "version", { name: "events", version: 1, ...made })
    expect(again).toEqual({ ...made, singleton: true })
    expect(collectionInput({ schema: made.schema }, "version", { name: "events", version: 1, ...made })).toEqual(made)
  })

  test("a schema nested without end is refused before it is read", () => {
    expect(schemaProblem(object({ a: { type: "string", default: nested(50_000) } }))).toBe(
      "schema nests more than 100 deep",
    )
  })

  test("an object over the number of values is read no further than it", async () => {
    let reads = 0
    const wide = Object.defineProperties(
      {},
      Object.fromEntries(
        Array.from({ length: 60_000 }, (_, at) => [`f${at}`, { enumerable: true, get: () => void reads++ }]),
      ),
    )
    expect(schemaProblem(object({ a: { type: "string", default: wide } }))).toBe("schema holds more than 50000 values")
    expect(reads).toBeLessThanOrEqual(50_000)
  })

  test("a number JSON writes as null is refused, wherever the schema holds it", () => {
    const huge = JSON.parse("1e400") as number
    for (const field of [
      { type: "number", maximum: huge },
      { type: "integer", multipleOf: huge },
      { type: "number", exclusiveMinimum: -huge },
      { enum: [1, huge] },
      { type: "number", default: huge },
    ])
      expect(schemaProblem(object({ field }))).toBe("schema holds a number that is out of range")
  })

  test("takes an enum at its limit", () => {
    expect(schemaProblem(object({ kind: { enum: values(500) } }))).toBeUndefined()
  })
  test("passes the schema of every kind of field the admin edits", () => {
    const schema = object(
      {
        title: { type: "string", title: "Title", minLength: 1, maxLength: 200, default: "" },
        intro: { type: "string", "x-hamur-cms": "textarea" },
        text: { type: "array", "x-hamur-cms": "markdown" },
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

describe("a rich text field", () => {
  const rich = { type: "array", "x-hamur-cms": "markdown" }
  const root = (...nodes: unknown[]) => ["root", {}, ...nodes]

  test("is an array without keywords of its own", () => {
    expect(schemaProblem(object({ text: rich }))).toBeUndefined()
    expect(schemaProblem(object({ text: { ...rich, type: "object" } }))).toBe(
      'schema.properties.text.type must be "array", the Markdown AST of x-hamur-cms "markdown" (got "object")',
    )
    expect(schemaProblem(object({ text: { ...rich, items: { type: "string" } } }))).toBe(
      'schema.properties.text has "items", a keyword the CMS does not check',
    )
    expect(schemaProblem(object({ text: { ...rich, enum: [root()] } }))).toBe(
      'schema.properties.text has "enum", a keyword the CMS does not check',
    )
  })

  test("takes a Markdown AST by its own bounds, not those of the data", async () => {
    expect(await issuesOf(rich, root(["p", {}, "Hi"]))).toEqual([])
    expect(await issuesOf(rich, root(...Array.from({ length: 20_000 }, () => ["p", {}, "x"])))).toEqual([])
    let deep: unknown = "x"
    for (let level = 0; level < 60; level++) deep = ["blockquote", {}, deep]
    let prop: unknown = 1
    for (let level = 0; level < 60; level++) prop = [prop]
    expect(await issuesOf(rich, root(deep, ["card", { prop }]))).toEqual([])
  })

  test("refuses what is no Markdown AST with its place", async () => {
    expect(await issuesOf(rich, root(["math", {}, "x"]))).toEqual([
      'field.children.0: "math" cannot be written as Markdown',
    ])
    expect(await issuesOf(rich, { type: "root" })).toEqual([
      'field: Expected a Markdown AST, ["root", {}, ...children] (got {"type":"root"})',
    ])
    expect(await issuesOf(rich, null)).toEqual(["field: Expected an array"])
  })

  test("stored with the type an earlier CMS gave it is read as an array, at any depth, and takes a document meanwhile", async () => {
    const old = { type: "object", "x-hamur-cms": "markdown", title: "Text" }
    const now = { ...old, type: "array" }
    const of = (field: JsonSchema) =>
      object({
        field,
        rows: { type: "array", items: object({ field }) },
        any: { type: "object", additionalProperties: field },
      })
    expect(schemaProblem(of(old))).toBeDefined()
    expect(currentSchema(of(old))).toEqual(of(now))
    expect(schemaProblem(currentSchema(of(old)))).toBeUndefined()
    expect(currentSchema(of(now))).toEqual(of(now))
    expect(await issuesOf(old, root(["p", {}, "x"]))).toEqual([])
    for (const more of [
      { type: "object", enum: [{}], properties: {}, default: {} },
      { type: "array", enum: [[]], items: { type: "string" }, minItems: 1 },
    ])
      expect(currentSchema(of({ ...old, ...more }))).toEqual(of(now))
  })

  test("is checked wherever the schema has one", async () => {
    const math = root(["math", {}])
    const message = '"math" cannot be written as Markdown'
    expect(await issuesOf({ type: "array", items: object({ text: rich }) }, [{}, { text: math }])).toEqual([
      `field.1.text.children.0: ${message}`,
    ])
    expect(await issuesOf({ type: "object", additionalProperties: rich }, { any: math })).toEqual([
      `field.any.children.0: ${message}`,
    ])
  })

  test("that is required holds at least one node", async () => {
    const schema = jsonSchema(object({ text: rich }, { required: ["text"] }))
    const messages = async (data: unknown) =>
      (await schema["~standard"].validate(data)).issues?.map(({ message, path }) => [message, path])
    expect(await messages({ text: root() })).toEqual([["Must hold at least one node", ["text"]]])
    expect(await messages({})).toEqual([["Required", ["text"]]])
    expect(await messages({ text: root("x") })).toBeUndefined()
    expect(await issuesOf(rich, root())).toEqual([])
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
    [{ type: "number", multipleOf: 1e200 }, 1, ["field: Must be a multiple of 1e+200"]],
    [{ type: "number", multipleOf: 5 }, 1e-20, ["field: Must be a multiple of 5"]],
    [{ type: "number", multipleOf: 5 }, 0, []],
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

  /** `target`, which counts in `reads` how often its element 0 is read. */
  const counted = (reads: { count: number }) => (target: unknown[]) =>
    new Proxy(target, {
      get(own, key) {
        if (key === "0") reads.count++
        return Reflect.get(own, key) as unknown
      },
    })

  test("an enum is read once for a list however long, and an issue names its first values", async () => {
    const values = Array.from({ length: 4000 }, (_, index) => index)
    const reads = { count: 0 }
    const items = { enum: counted(reads)(values) }
    expect(await issuesOf({ type: "array", items }, Array(1000).fill(3999))).toEqual([])
    expect(reads.count).toBe(1)
    expect(await issuesOf({ enum: values }, "x")).toEqual([
      "field: Expected one of 0, 1, 2, 3, 4, 5, 6, 7, 8, 9 and 3990 more",
    ])
  })

  test("uniqueItems reads each value of a list a fixed number of times, however many levels of it are unique", async () => {
    const readsOf = async (levels: number) => {
      let schema: JsonSchema = { type: "array", uniqueItems: true }
      for (let level = 1; level < levels; level++) schema = { type: "array", uniqueItems: true, items: schema }
      const reads = { count: 0 }
      let value: unknown = "end"
      for (let level = 0; level < 90; level++) value = counted(reads)([[level], value])
      await issuesOf(schema, value)
      return reads.count
    }
    expect(await readsOf(8)).toBeLessThanOrEqual((await readsOf(1)) + 8 * 4)
  })

  test("uniqueItems tells apart what differs at any depth and not by the order of keys", async () => {
    const schema = { type: "array", uniqueItems: true }
    const twice = ["field: Must not hold an item twice"]
    for (const [items, issues] of [
      [[1, "1", true, "true", null, "null", [], {}, [1], ["1"], [[1]], { a: 1 }, { a: [1] }], []],
      [[["a,b"], ["a", "b"], ["#0"], [[]], ["[]"]], []],
      [[{ a: { b: [1, 2], c: 0 } }, { a: { c: 0, b: [1, 2] } }], twice],
      [[0, -0], twice],
      [["a", "b", "a"], twice],
      [[[[1]], [[1]]], twice],
    ] as const)
      expect(await issuesOf(schema, items)).toEqual([...issues])
    expect(await issuesOf({ enum: [{ a: [1], b: 2 }] }, { b: 2, a: [1] })).toEqual([])
  })

  test("a field nested more than 100 deep is refused before anything else of it is read", async () => {
    const refused = ["field: Must not nest more than 100 deep"]
    for (const schema of [{ type: "array", uniqueItems: true }, { enum: ["a"] }, { type: "object" }]) {
      expect(await issuesOf(schema, nested(101))).toEqual(refused)
      expect(await issuesOf(schema, nested(50_000))).toEqual(refused)
    }
    expect(await issuesOf({ type: "array", uniqueItems: true }, nested(100))).toEqual([])
  })

  test("data of more than 50,000 values is refused before it is checked", async () => {
    const schema = jsonSchema(object({ field: { type: "array" }, other: { type: "string" } }))["~standard"]
    const over = [{ message: "Must not hold more than 50000 values in all", path: [] }]
    expect(await schema.validate({ field: Array(49_999).fill(0) })).toEqual({ value: expect.anything() })
    expect(await schema.validate({ field: Array(49_999).fill(0), other: 1 })).toEqual({ issues: over })
    expect(await schema.validate({ field: Array(500_000).fill([]) })).toEqual({ issues: over })
  })

  test("a document no field marks is one value too, and is checked as one before the schema reads it", async () => {
    const text = ["root", {}, ...Array(100).fill("x")]
    expect(await issuesOf({ type: "array" }, Array(1000).fill(text))).toEqual([])
    expect(await issuesOf({ type: "array", uniqueItems: true }, [["root", {}, nested(50_000)]])).toEqual([
      expect.stringContaining("Expected text or [tag, props, ...children]"),
    ])
  })

  test("data no entry can hold is a 413 before it is checked", async () => {
    const value = ["x".repeat(2_000_000), 1]
    await expect(issuesOf({ type: "array", uniqueItems: true }, value)).rejects.toMatchObject({ status: 413 })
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
          story: { type: "array", "x-hamur-cms": "markdown" },
        },
        { required: ["title"] },
      ),
    ),
  ).toBe(
    '{ title: string; "the kind"?: "a" | 1; rows?: Array<{ n?: number }>; text?: Record<string, unknown>; story?: import("hamur/markdown").MdRoot }',
  )
})

describe("a field type of an extension", () => {
  const types = new Map<string, unknown>([
    ["color", "string"],
    ["any", undefined],
  ])
  const field = (type: string, mark: string) => object({ tint: { type, "x-hamur-cms": mark } })

  test("is taken with the type its fields have alone, and is unknown without its extension", () => {
    expect(schemaProblem(field("string", "color"), types)).toBeUndefined()
    expect(schemaProblem(field("number", "any"), types)).toBeUndefined()
    expect(schemaProblem(field("number", "color"), types)).toBe(
      'schema.properties.tint.type must be "string", the type of the field type "color" (got "number")',
    )
    expect(schemaProblem(field("string", "color"))).toContain("schema.properties.tint.x-hamur-cms must be ")
  })

  test("that was removed stays in the collection that has it, and is refused in another", () => {
    const schema = field("string", "color")
    const current = { name: "events", type: "data", singleton: false, version: 1, schema } as Parameters<
      typeof collectionInput
    >[2]
    const input = { type: "data", schema: { ...schema, title: "Events" } }
    expect(collectionInput(input, "version", current)).toMatchObject({ schema: { title: "Events" } })
    expect(() => collectionInput(input, "name")).toThrow("schema.properties.tint.x-hamur-cms must be ")
  })

  test("that has another type by now refuses a save that changes its field, and no other save", () => {
    const stars = { type: "string", "x-hamur-cms": "acme-rating" }
    const rating = new Map<string, unknown>([["acme-rating", "number"]])
    const schemaOf = (properties: JsonSchema) => object({ rows: { type: "array", items: object(properties) } })
    const current = {
      name: "events",
      type: "data" as const,
      singleton: false,
      version: 1,
      read: "everyone" as const,
      schema: schemaOf({ stars }),
    }
    const save = (properties: JsonSchema) =>
      collectionInput({ schema: schemaOf(properties) }, "version", current, rating)
    const text = { type: "string", title: "Text" }
    expect(save({ text, stars: { "x-hamur-cms": "acme-rating", type: "string" } }).schema).toMatchObject(
      schemaOf({ text, stars }),
    )
    const refusal = 'stars.type must be "number", the type of the field type "acme-rating" (got "string")'
    expect(() => save({ stars: { ...stars, title: "Stars" } })).toThrow(refusal)
    expect(() => save({ stars, more_stars: stars })).toThrow(refusal)
    expect(save({ stars: { ...stars, type: "number" } }).type).toBe("data")
  })

  test("is no field of a form, whose own mark is none either", () => {
    const formOf = (field: JsonSchema) => ({ ...object({ field }), "x-hamur-cms": "form" })
    const current = {
      name: "contact",
      type: "data" as const,
      singleton: false,
      version: 1,
      read: "everyone" as const,
      schema: formOf({ type: "string" }),
    }
    for (const before of [undefined, current]) {
      const save = (field: JsonSchema) =>
        collectionInput({ type: "data", schema: formOf(field) }, "version", before, types)
      expect(() => save({ type: "string", "x-hamur-cms": "color" })).toThrow(
        "schema.properties.field is no field of a form",
      )
      expect(() => save({ type: "array", items: { enum: ["a"], "x-hamur-cms": "form" } })).toThrow(
        "schema.properties.field.items.x-hamur-cms must be ",
      )
    }
  })

  test("is checked by its schema, whatever the element sent", async () => {
    const tint = { type: "string", maxLength: 7, "x-hamur-cms": "color" }
    expect(await issuesOf(tint, "#112233")).toEqual([])
    expect(await issuesOf(tint, "#11223344")).toHaveLength(1)
    expect(await issuesOf(tint, { hex: 1 })).toHaveLength(1)
  })
})
