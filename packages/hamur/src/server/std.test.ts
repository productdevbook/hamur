import { describe, expect, test } from "bun:test"
import type { StandardJSONSchemaV1, StandardSchemaV1 } from "./standard-schema.ts"
import { std } from "./std.ts"

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const same = <A, B>(_ok: Equal<A, B>) => {}

const run = (schema: StandardSchemaV1, value: unknown) => schema["~standard"].validate(value)
const json = (schema: StandardJSONSchemaV1, side: "input" | "output" = "output") =>
  schema["~standard"].jsonSchema[side]({ target: "draft-2020-12" })
const issues = (result: unknown) => (result as StandardSchemaV1.FailureResult).issues
const required = { issues: [{ message: "Required", path: [] }] }

describe("std.string", () => {
  test("accepts a string and refuses everything else", () => {
    expect(run(std.string(), "ada")).toEqual({ value: "ada" })
    for (const value of [1, null, true, {}, []])
      expect(run(std.string(), value)).toEqual({ issues: [{ message: "Expected a string", path: [] }] })
    expect(run(std.string(), undefined)).toEqual(required)
  })

  test("min, max and pattern report every issue with the exact message", () => {
    const schema = std.string({ min: 3, max: 5, pattern: /^[a-z]+$/ })
    expect(run(schema, "abcd")).toEqual({ value: "abcd" })
    expect(issues(run(schema, "a1"))).toEqual([
      { message: "Must be at least 3 characters", path: [] },
      { message: "Must match /^[a-z]+$/", path: [] },
    ])
    expect(issues(run(schema, "abcdefg"))).toEqual([{ message: "Must be at most 5 characters", path: [] }])
  })

  test("counts characters, not UTF-16 units", () => {
    expect(run(std.string({ max: 1 }), "😀")).toEqual({ value: "😀" })
  })

  test("a pattern is not stateful", () => {
    const schema = std.string({ pattern: /a/ })
    expect(run(schema, "a")).toEqual({ value: "a" })
    expect(run(schema, "a")).toEqual({ value: "a" })
  })

  test("JSON Schema", () => {
    expect(json(std.string())).toEqual({ type: "string" })
    expect(json(std.string({ min: 1, max: 9, pattern: /^a+$/i }))).toEqual({
      type: "string",
      minLength: 1,
      maxLength: 9,
      pattern: "^a+$",
    })
  })

  test("definition errors", () => {
    expect(() => std.string({ min: -1 })).toThrow("std.string min must be a whole number of 0 or more (got -1)")
    expect(() => std.string({ max: 1.5 })).toThrow("std.string max must be a whole number of 0 or more (got 1.5)")
    expect(() => std.string({ pattern: /a/g })).toThrow("std.string pattern must not use the g or y flag")
    expect(() => std.string({ pattern: /a/y })).toThrow("std.string pattern must not use the g or y flag")
  })
})

describe("std.number and std.integer", () => {
  test("number accepts a finite number", () => {
    expect(run(std.number(), 1.5)).toEqual({ value: 1.5 })
    for (const value of ["1", NaN, Infinity, null, true])
      expect(run(std.number(), value)).toEqual({ issues: [{ message: "Expected a number", path: [] }] })
    expect(run(std.number(), undefined)).toEqual(required)
  })

  test("min and max", () => {
    const schema = std.number({ min: 1, max: 3 })
    expect(run(schema, 2)).toEqual({ value: 2 })
    expect(issues(run(schema, 0))).toEqual([{ message: "Must be at least 1", path: [] }])
    expect(issues(run(schema, 4))).toEqual([{ message: "Must be at most 3", path: [] }])
  })

  test("integer accepts a safe integer", () => {
    expect(run(std.integer(), 4)).toEqual({ value: 4 })
    expect(issues(run(std.integer(), 1.5))).toEqual([{ message: "Expected an integer", path: [] }])
    expect(issues(run(std.integer(), 2 ** 60))).toEqual([{ message: "Expected an integer", path: [] }])
    expect(issues(run(std.integer({ min: 1 }), 0))).toEqual([{ message: "Must be at least 1", path: [] }])
    expect(issues(run(std.integer({ max: 1 }), 2))).toEqual([{ message: "Must be at most 1", path: [] }])
  })

  test("coerce reads a non-empty string with Number()", () => {
    expect(run(std.number({ coerce: true }), " 4 ")).toEqual({ value: 4 })
    expect(run(std.number({ coerce: true }), "1.5")).toEqual({ value: 1.5 })
    expect(run(std.integer({ coerce: true }), "7")).toEqual({ value: 7 })
    expect(run(std.integer({ coerce: true }), 7)).toEqual({ value: 7 })
    for (const value of ["4px", "", "  ", "abc", "Infinity"])
      expect(issues(run(std.number({ coerce: true }), value))).toEqual([{ message: "Expected a number", path: [] }])
    expect(issues(run(std.integer({ coerce: true }), "1.5"))).toEqual([{ message: "Expected an integer", path: [] }])
    expect(issues(run(std.number(), "4"))).toEqual([{ message: "Expected a number", path: [] }])
  })

  test("JSON Schema, with the input side of coerce", () => {
    expect(json(std.number())).toEqual({ type: "number" })
    expect(json(std.number({ min: 0, max: 10 }))).toEqual({ type: "number", minimum: 0, maximum: 10 })
    expect(json(std.integer({ min: 1 }))).toEqual({ type: "integer", minimum: 1 })
    const coerced = std.integer({ min: 1, coerce: true })
    expect(json(coerced, "input")).toEqual({ type: ["string", "number"] })
    expect(json(coerced, "output")).toEqual({ type: "integer", minimum: 1 })
  })

  test("definition errors", () => {
    expect(() => std.number({ min: NaN })).toThrow("std.number min must be a finite number (got NaN)")
    expect(() => std.integer({ max: Infinity })).toThrow("std.integer max must be a finite number (got Infinity)")
  })
})

describe("std.boolean", () => {
  test("accepts true and false", () => {
    expect(run(std.boolean(), true)).toEqual({ value: true })
    expect(run(std.boolean(), false)).toEqual({ value: false })
    for (const value of ["true", 1, 0, null])
      expect(run(std.boolean(), value)).toEqual({ issues: [{ message: "Expected a boolean", path: [] }] })
    expect(run(std.boolean(), undefined)).toEqual(required)
  })

  test("coerce reads true, on and 1, and false, off and 0", () => {
    const schema = std.boolean({ coerce: true })
    for (const value of ["true", "on", "1"]) expect(run(schema, value)).toEqual({ value: true })
    for (const value of ["false", "off", "0"]) expect(run(schema, value)).toEqual({ value: false })
    expect(run(schema, true)).toEqual({ value: true })
    for (const value of ["yes", "", "TRUE", 1])
      expect(run(schema, value)).toEqual({ issues: [{ message: "Expected a boolean", path: [] }] })
  })

  test("JSON Schema", () => {
    expect(json(std.boolean())).toEqual({ type: "boolean" })
    expect(json(std.boolean({ coerce: true }), "input")).toEqual({ type: ["string", "boolean"] })
    expect(json(std.boolean({ coerce: true }), "output")).toEqual({ type: "boolean" })
  })
})

describe("std.literal", () => {
  test("accepts exactly the value", () => {
    expect(run(std.literal("a"), "a")).toEqual({ value: "a" })
    expect(run(std.literal(null), null)).toEqual({ value: null })
    expect(run(std.literal(3), 3)).toEqual({ value: 3 })
    expect(run(std.literal(true), true)).toEqual({ value: true })
    expect(issues(run(std.literal("a"), "b"))).toEqual([{ message: 'Expected "a"', path: [] }])
    expect(issues(run(std.literal(3), "3"))).toEqual([{ message: "Expected 3", path: [] }])
    expect(issues(run(std.literal(null), 0))).toEqual([{ message: "Expected null", path: [] }])
    expect(run(std.literal("a"), undefined)).toEqual(required)
  })

  test("JSON Schema and definition error", () => {
    expect(json(std.literal("a"))).toEqual({ const: "a" })
    expect(json(std.literal(null))).toEqual({ const: null })
    expect(() => std.literal(undefined as never)).toThrow("std.literal takes a string, number, boolean or null")
    expect(() => std.literal({} as never)).toThrow("std.literal takes a string, number, boolean or null")
    expect(() => std.literal(NaN)).toThrow("std.literal takes a string, number, boolean or null")
  })
})

describe("std.enum", () => {
  test("accepts one of the values", () => {
    const schema = std.enum(["yes", "no", 3])
    expect(run(schema, "yes")).toEqual({ value: "yes" })
    expect(run(schema, 3)).toEqual({ value: 3 })
    expect(issues(run(schema, "maybe"))).toEqual([{ message: 'Expected one of "yes", "no", 3', path: [] }])
    expect(issues(run(schema, "3"))).toEqual([{ message: 'Expected one of "yes", "no", 3', path: [] }])
    expect(run(schema, undefined)).toEqual(required)
  })

  test("JSON Schema and definition errors", () => {
    expect(json(std.enum(["a", "b"]))).toEqual({ enum: ["a", "b"] })
    expect(() => std.enum([])).toThrow("std.enum needs at least one value")
  })
})

describe("std.array", () => {
  test("every item is validated and every issue is reported with its index", () => {
    const schema = std.array(std.integer({ min: 1 }))
    expect(run(schema, [1, 2])).toEqual({ value: [1, 2] })
    expect(issues(run(schema, [1, 0, "x", 1.5]))).toEqual([
      { message: "Must be at least 1", path: [1] },
      { message: "Expected a number", path: [2] },
      { message: "Expected an integer", path: [3] },
    ])
    expect(issues(run(schema, "a"))).toEqual([{ message: "Expected an array", path: [] }])
    expect(run(schema, undefined)).toEqual(required)
  })

  test("min and max count the items", () => {
    const schema = std.array(std.string(), { min: 1, max: 2 })
    expect(issues(run(schema, []))).toEqual([{ message: "Must have at least 1 items", path: [] }])
    expect(issues(run(schema, ["a", "b", "c"]))).toEqual([{ message: "Must have at most 2 items", path: [] }])
  })

  test("coerce reads a lone value as an array of one", () => {
    const schema = std.array(std.string(), { coerce: true })
    expect(run(schema, "a")).toEqual({ value: ["a"] })
    expect(run(schema, ["a", "b"])).toEqual({ value: ["a", "b"] })
    expect(run(schema, undefined)).toEqual(required)
    expect(issues(run(std.array(std.string()), "a"))).toEqual([{ message: "Expected an array", path: [] }])
    expect(run(std.array(std.integer({ coerce: true }), { coerce: true }), "3")).toEqual({ value: [3] })
  })

  test("JSON Schema", () => {
    expect(json(std.array(std.string(), { min: 1, max: 3 }))).toEqual({
      type: "array",
      items: { type: "string" },
      minItems: 1,
      maxItems: 3,
    })
    expect(json(std.array(std.string(), { coerce: true }), "input")).toEqual({
      anyOf: [{ type: "array", items: { type: "string" } }, { type: "string" }],
    })
    expect(json(std.array(std.string(), { coerce: true }), "output")).toEqual({
      type: "array",
      items: { type: "string" },
    })
  })

  test("definition errors", () => {
    expect(() => std.array(std.string(), { min: -2 })).toThrow(
      "std.array min must be a whole number of 0 or more (got -2)",
    )
    expect(() => std.array({} as never)).toThrow("std.array item is not a Standard Schema")
  })
})

describe("std.optional and std.nullable", () => {
  test("optional accepts undefined or the schema", () => {
    const schema = std.optional(std.string({ min: 2 }))
    expect(run(schema, undefined)).toEqual({ value: undefined })
    expect(run(schema, "ab")).toEqual({ value: "ab" })
    expect(issues(run(schema, "a"))).toEqual([{ message: "Must be at least 2 characters", path: [] }])
    expect(issues(run(schema, null))).toEqual([{ message: "Expected a string", path: [] }])
    expect(json(schema)).toEqual({ type: "string", minLength: 2 })
  })

  test("nullable accepts null or the schema", () => {
    const schema = std.nullable(std.string())
    expect(run(schema, null)).toEqual({ value: null })
    expect(run(schema, "a")).toEqual({ value: "a" })
    expect(run(schema, undefined)).toEqual(required)
    expect(issues(run(schema, 1))).toEqual([{ message: "Expected a string", path: [] }])
    expect(json(schema)).toEqual({ anyOf: [{ type: "string" }, { type: "null" }] })
  })

  test("definition errors", () => {
    expect(() => std.optional({} as never)).toThrow("std.optional takes a Standard Schema")
    expect(() => std.nullable({} as never)).toThrow("std.nullable takes a Standard Schema")
  })
})

describe("std.object", () => {
  test("a member named __proto__ is an own key of the output, never its prototype", () => {
    const schema = std.object({ ["__proto__"]: std.object({ n: std.number() }) })
    const result = run(schema, JSON.parse('{"__proto__":{"n":1}}')) as { value: Record<string, unknown> }
    expect(Object.getPrototypeOf(result.value)).toBe(Object.prototype)
    expect(Object.keys(result.value)).toEqual(["__proto__"])
    expect(result.value["__proto__"]).toEqual({ n: 1 })
  })

  const schema = std.object({
    title: std.string({ min: 1, max: 200 }),
    done: std.optional(std.boolean()),
    note: std.nullable(std.string()),
    tags: std.optional(std.array(std.string())),
  })

  test("accepts the shape and drops unknown keys", () => {
    expect(run(schema, { title: "a", note: null, extra: 1 })).toEqual({ value: { title: "a", note: null } })
    expect(run(schema, { title: "a", done: false, note: "n", tags: ["x"] })).toEqual({
      value: { title: "a", done: false, note: "n", tags: ["x"] },
    })
    const output = (run(schema, { title: "a", note: null, done: undefined }) as { value: object }).value
    expect(Object.keys(output)).toEqual(["title", "note"])
  })

  test("a missing required key is Required at its path; every issue is reported", () => {
    expect(issues(run(schema, {}))).toEqual([
      { message: "Required", path: ["title"] },
      { message: "Required", path: ["note"] },
    ])
    expect(issues(run(schema, { title: "", done: "x", note: 1, tags: ["a", 2] }))).toEqual([
      { message: "Must be at least 1 characters", path: ["title"] },
      { message: "Expected a boolean", path: ["done"] },
      { message: "Expected a string", path: ["note"] },
      { message: "Expected a string", path: ["tags", 1] },
    ])
  })

  test("refuses what is not an object", () => {
    for (const value of [[], null, "a", 1, true])
      expect(run(schema, value)).toEqual({ issues: [{ message: "Expected an object", path: [] }] })
    expect(run(schema, undefined)).toEqual(required)
  })

  test("never reads an inherited key and never mutates its input", () => {
    const inherited = Object.create({ title: "a", note: null })
    expect(issues(run(schema, inherited))).toEqual([
      { message: "Required", path: ["title"] },
      { message: "Required", path: ["note"] },
    ])
    const input = Object.freeze({ title: "a", note: null, extra: 1 })
    expect(run(schema, input)).toEqual({ value: { title: "a", note: null } })
    expect(input).toEqual({ title: "a", note: null, extra: 1 })
  })

  test("nested objects prefix the path of an inner issue", () => {
    const nested = std.object({ user: std.object({ name: std.string(), tags: std.array(std.integer()) }) })
    expect(issues(run(nested, { user: { tags: [1, "a"] } }))).toEqual([
      { message: "Required", path: ["user", "name"] },
      { message: "Expected a number", path: ["user", "tags", 1] },
    ])
    expect(issues(run(nested, {}))).toEqual([{ message: "Required", path: ["user"] }])
  })

  test("JSON Schema: optional leaves required, nullable is anyOf with null", () => {
    expect(json(schema)).toEqual({
      type: "object",
      properties: {
        title: { type: "string", minLength: 1, maxLength: 200 },
        done: { type: "boolean" },
        note: { anyOf: [{ type: "string" }, { type: "null" }] },
        tags: { type: "array", items: { type: "string" } },
      },
      required: ["title", "note"],
    })
    const nested = std.object({ inner: std.object({ n: std.integer(), m: std.optional(std.integer()) }) })
    expect(json(nested)).toEqual({
      type: "object",
      properties: {
        inner: {
          type: "object",
          properties: { n: { type: "integer" }, m: { type: "integer" } },
          required: ["n"],
        },
      },
      required: ["inner"],
    })
  })

  test("JSON Schema of the input side of coerce members", () => {
    const query = std.object({
      page: std.integer({ coerce: true, min: 1 }),
      tag: std.array(std.string(), { coerce: true }),
    })
    expect(json(query, "input")).toEqual({
      type: "object",
      properties: {
        page: { type: ["string", "number"] },
        tag: { anyOf: [{ type: "array", items: { type: "string" } }, { type: "string" }] },
      },
      required: ["page", "tag"],
    })
    expect(json(query, "output").properties).toEqual({
      page: { type: "integer", minimum: 1 },
      tag: { type: "array", items: { type: "string" } },
    })
  })

  test("coerces a query string", () => {
    const query = std.object({
      page: std.optional(std.integer({ coerce: true })),
      all: std.optional(std.boolean({ coerce: true })),
      tag: std.array(std.string(), { coerce: true }),
    })
    expect(run(query, { page: "2", all: "on", tag: "a" })).toEqual({ value: { page: 2, all: true, tag: ["a"] } })
    expect(run(query, { tag: ["a", "b"] })).toEqual({ value: { tag: ["a", "b"] } })
  })

  test("definition errors", () => {
    expect(() => std.object({ title: {} as never })).toThrow('std.object member "title" is not a Standard Schema')
    expect(() => std.object(null as never)).toThrow("std.object takes an object of Standard Schemas")
  })

  test("mixes with another Standard Schema, sync or async", async () => {
    const foreign: StandardSchemaV1<unknown, number> = {
      "~standard": {
        version: 1,
        vendor: "other",
        validate: async (value) =>
          typeof value === "number" ? { value } : { issues: [{ message: "no", path: ["x"] }] },
      },
    }
    const mixed = std.object({ n: foreign })
    expect(await run(mixed, { n: 1 })).toEqual({ value: { n: 1 } })
    expect(await run(mixed, { n: "a" })).toEqual({ issues: [{ message: "no", path: ["n", "x"] }] })
    expect(json(mixed)).toEqual({ type: "object", properties: { n: {} }, required: ["n"] })
  })
})

describe("the schemas", () => {
  test("carry vendor hamur and version 1", () => {
    const standard = std.string()["~standard"]
    expect(standard.version).toBe(1)
    expect(standard.vendor).toBe("hamur")
  })

  test("another JSON Schema target throws", () => {
    const schema = std.object({ a: std.string() })
    expect(() => schema["~standard"].jsonSchema.input({ target: "openapi-3.0" })).toThrow(
      'std: JSON Schema target "openapi-3.0" is not supported; use "draft-2020-12"',
    )
    expect(() => schema["~standard"].jsonSchema.output({ target: "draft-07" })).toThrow(
      'std: JSON Schema target "draft-07" is not supported; use "draft-2020-12"',
    )
  })

  test("std is frozen with the ten builders", () => {
    expect(Object.isFrozen(std)).toBe(true)
    expect(Object.keys(std).sort()).toEqual(
      ["array", "boolean", "enum", "integer", "literal", "nullable", "number", "object", "optional", "string"].sort(),
    )
  })
})

describe("types", () => {
  test("output and input types are inferred", () => {
    const schema = std.object({
      title: std.string(),
      done: std.optional(std.boolean()),
      page: std.integer({ coerce: true }),
      flag: std.boolean({ coerce: true }),
      tags: std.array(std.string(), { coerce: true }),
      kind: std.enum(["a", "b"]),
      one: std.literal("x"),
      note: std.nullable(std.string()),
      inner: std.object({ n: std.number(), m: std.optional(std.number()) }),
    })
    same<
      StandardSchemaV1.InferOutput<typeof schema>,
      {
        title: string
        done?: boolean | undefined
        page: number
        flag: boolean
        tags: string[]
        kind: "a" | "b"
        one: "x"
        note: string | null
        inner: { n: number; m?: number | undefined }
      }
    >(true)
    same<
      StandardSchemaV1.InferInput<typeof schema>,
      {
        title: string
        done?: boolean | undefined
        page: number | string
        flag: boolean | string
        tags: string | string[]
        kind: "a" | "b"
        one: "x"
        note: string | null
        inner: { n: number; m?: number | undefined }
      }
    >(true)
    same<StandardSchemaV1.InferOutput<ReturnType<typeof std.number>>, number>(true)
    same<
      StandardSchemaV1.InferInput<ReturnType<typeof std.optional<ReturnType<typeof std.string>>>>,
      string | undefined
    >(true)
    expect(true).toBe(true)
  })
})

test("a pattern whose flag changes its meaning is not published", () => {
  for (const pattern of [/a/i, /^a$/m, /a.b/s]) expect(json(std.string({ pattern }))).toEqual({ type: "string" })
  for (const pattern of [/^a$/, /^a$/u])
    expect(json(std.string({ pattern }))).toEqual({ type: "string", pattern: "^a$" })
})

describe("a member schema that refers to its own root", () => {
  const vendor = (schema: Record<string, unknown>) =>
    ({
      "~standard": {
        version: 1,
        vendor: "test",
        validate: (value: unknown) => ({ value }),
        jsonSchema: { input: () => structuredClone(schema), output: () => structuredClone(schema) },
      },
    }) as StandardSchemaV1
  const node = (type: string) =>
    vendor({
      $ref: "#/$defs/node",
      $defs: { node: { type: "object", properties: { name: { type }, next: { $ref: "#/$defs/node" } } } },
    })
  const tree = vendor({ type: "object", properties: { children: { type: "array", items: { $ref: "#" } } } })

  const targets = (root: unknown): unknown[] => {
    const found: unknown[] = []
    const walk = (value: unknown): void => {
      if (typeof value !== "object" || value === null) return
      for (const [key, child] of Object.entries(value)) {
        if (key !== "$ref") walk(child)
        else
          found.push(
            (child as string)
              .split("/")
              .slice(1)
              .reduce<any>((at, part) => at?.[part], root),
          )
      }
    }
    walk(root)
    return found
  }

  test("every reference resolves in the outer root: in arrays, nested twice, and with equal definition names", () => {
    const schema = std.object({
      a: node("string"),
      b: node("number"),
      list: std.array(std.array(tree)),
      one: std.nullable(std.optional(node("boolean"))),
      many: std.array(tree, { coerce: true }),
      plain: std.string(),
    })
    for (const side of ["input", "output"] as const) {
      const built = json(schema as unknown as StandardJSONSchemaV1, side) as any
      const resolved = targets(built)
      expect(resolved.length).toBeGreaterThan(0)
      expect(resolved.every((target) => typeof target === "object" && target !== null)).toBe(true)
      expect(built.properties.a).toEqual({ $ref: "#/$defs/a" })
      expect(built.$defs.a.$defs.node.properties.name).toEqual({ type: "string" })
      expect(built.$defs.b.$defs.node.properties.name).toEqual({ type: "number" })
      expect(built.properties.plain).toEqual({ type: "string" })
    }
  })
})
