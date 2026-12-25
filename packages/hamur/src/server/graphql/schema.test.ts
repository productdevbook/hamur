import { describe, expect, test } from "bun:test"
import { parse, parseValue } from "./parser.ts"
import {
  buildSchema,
  formatSchemaError,
  inputTypesOf,
  loadSchema,
  serializeSchema,
  stripDescriptions,
  type CompactSchema,
} from "./schema.ts"
import { coerceLiteral, typeRefFromString, typeRefToString } from "./values.ts"

function build(files: Record<string, string>) {
  return buildSchema(
    Object.keys(files)
      .sort()
      .map((file) => ({ file, document: parse(files[file]!) })),
  )
}

function compactOf(sdl: string): CompactSchema {
  const result = build({ "a.graphql": sdl })
  expect(result.errors.map(formatSchemaError)).toEqual([])
  return result.compact!
}

const BLOG = `
"""A blog post."""
type Post implements Node { id: ID! title: String! author: User! publishedAt: DateTime }
interface Node { id: ID! }
type User implements Node { id: ID! name: String! "Old." legacy: String @deprecated(reason: "Gone.") }
union Entity = Post | User
scalar DateTime @specifiedBy(url: "https://scalars.graphql.org/andimarek/date-time")
enum Sort { NEW @deprecated OLD }
input RenamePostInput { id: ID! title: String! sort: Sort = NEW tags: [String!] = ["a"] }
directive @cost(units: Int = 1) on FIELD_DEFINITION
directive @unique repeatable on INPUT_FIELD_DEFINITION
type Query {
  post(id: ID!): Post @cost(units: 5)
  posts(first: Int = 10, after: String = null): [Post!]! @cost
}
type Mutation { renamePost(input: RenamePostInput!): Post! }
`

test("a directive that may stand once is refused on an extension of the schema too", () => {
  const errors = build({
    "a.graphql": "directive @tag on SCHEMA schema @tag { query: Query } type Query { a: Int }",
    "b.graphql": "extend schema @tag",
  }).errors.map(formatSchemaError)
  expect(errors).toEqual(['server/graphql/b.graphql:1:15 The directive "@tag" can only be used once at this location.'])
})

describe("buildSchema: the compact schema", () => {
  test("shape, order and omitted keys", () => {
    const compact = compactOf(BLOG)
    expect(compact.v).toBe(1)
    expect(compact.roots).toEqual({ query: "Query", mutation: "Mutation" })
    expect(compact.types.map((type) => `${type.k}:${type.n}`)).toEqual([
      "O:Post",
      "I:Node",
      "O:User",
      "U:Entity",
      "S:DateTime",
      "E:Sort",
      "N:RenamePostInput",
      "O:Query",
      "O:Mutation",
    ])
    expect(compact.types[0]).toEqual({
      k: "O",
      n: "Post",
      d: "A blog post.",
      i: ["Node"],
      f: [
        { n: "id", t: "ID!" },
        { n: "title", t: "String!" },
        { n: "author", t: "User!" },
        { n: "publishedAt", t: "DateTime" },
      ],
    })
    expect(compact.types[4]).toEqual({ k: "S", n: "DateTime", u: "https://scalars.graphql.org/andimarek/date-time" })
    expect(compact.types[5]).toEqual({ k: "E", n: "Sort", v: [{ n: "NEW", r: "No longer supported" }, { n: "OLD" }] })
    expect(compact.directives).toEqual([
      { n: "cost", l: ["FIELD_DEFINITION"], a: [{ n: "units", t: "Int", dv: 1 }] },
      { n: "unique", l: ["INPUT_FIELD_DEFINITION"], p: true },
    ])
  })

  test("deprecation, coerced defaults and applied directives", () => {
    const compact = compactOf(BLOG)
    const user = compact.types.find((type) => type.n === "User")
    expect(user?.k === "O" && user.f[2]).toEqual({ n: "legacy", t: "String", d: "Old.", r: "Gone." })
    const input = compact.types.find((type) => type.n === "RenamePostInput")
    expect(input?.k === "N" && input.f.slice(2)).toEqual([
      { n: "sort", t: "Sort", dv: "NEW" },
      { n: "tags", t: "[String!]", dv: ["a"], dl: expect.objectContaining({ kind: "ListValue" }) },
    ])
    const query = compact.types.find((type) => type.n === "Query")
    expect(query?.k === "O" && query.f).toEqual([
      { n: "post", t: "Post", a: [{ n: "id", t: "ID!" }], x: [{ n: "cost", a: { units: 5 } }] },
      {
        n: "posts",
        t: "[Post!]!",
        a: [
          { n: "first", t: "Int", dv: 10 },
          { n: "after", t: "String", dv: null },
        ],
        x: [{ n: "cost", a: { units: 1 } }],
      },
    ])
  })

  test("built-in scalars and directives are not written", () => {
    const compact = compactOf("type Query { a: Int }")
    expect(compact.types.map((type) => type.n)).toEqual(["Query"])
    expect(compact.directives).toEqual([])
  })

  test("@oneOf is written as o", () => {
    const compact = compactOf("input A @oneOf { a: Int b: String } type Query { f(a: A): Int }")
    expect(compact.types[0]).toEqual({
      k: "N",
      n: "A",
      o: true,
      f: [
        { n: "a", t: "Int" },
        { n: "b", t: "String" },
      ],
    })
  })

  test("descriptions are dropped for introspection off, and only there", () => {
    const compact = compactOf(
      '"top" schema { query: Query } "T" type Query { "f" f("a" a: Int = 1): Int } "E" enum E { "v" A } "I" input I { "x" x: Int } "S" scalar S "U" union U = Query "D" directive @d("a" a: Int) on OBJECT',
    )
    const withDescriptions = serializeSchema(compact, { descriptions: true })
    const without = serializeSchema(compact, { descriptions: false })
    expect(JSON.parse(withDescriptions)).toEqual(compact)
    expect(without).not.toContain('"d":"')
    expect(JSON.parse(without)).toEqual(stripDescriptions(compact))
    expect(JSON.parse(without).types[0].f[0]).toEqual({ n: "f", t: "Int", a: [{ n: "a", t: "Int", dv: 1 }] })
  })

  test("a default value that looks like a description key is kept", () => {
    const compact = compactOf(
      'input I { x: Int } directive @d(o: I = {x: 1}) on OBJECT type Query { a: Int @deprecated(reason: "d") }',
    )
    expect(JSON.parse(serializeSchema(compact, { descriptions: false })).directives[0].a[0].dv).toEqual({ x: 1 })
  })
})

describe("buildSchema: merging files", () => {
  test("extensions come after the definition fields, in path order", () => {
    const result = build({
      "z.graphql": "extend type Query { z: Int }",
      "a.graphql": "extend type Query { a: Int }",
      "m.graphql": "type Query { m: Int }",
    })
    expect(result.errors).toEqual([])
    const query = result.schema!.roots.query
    expect([...query.fields.keys()]).toEqual(["m", "a", "z"])
  })

  test("an error carries the file of the definition that has it", () => {
    const result = build({
      "server/graphql/a.graphql": "type Query { a: Int }",
      "server/graphql/b.graphql": "type Post {\n  author: User\n}",
    })
    expect(result.errors.map(formatSchemaError)).toEqual(['server/graphql/b.graphql:2:11 Unknown type "User".'])
  })

  test("a subscription root builds, by its default name or from the schema definition", () => {
    const implicit = build({ "server/graphql/x.graphql": "type Query { a: Int }\n\ntype Subscription { s: Int }" })
    expect(implicit.errors).toEqual([])
    expect(implicit.compact!.roots).toEqual({ query: "Query", subscription: "Subscription" })
    expect(implicit.schema!.roots.subscription?.name).toBe("Subscription")

    const explicit = build({
      "a.graphql": "schema { query: Q subscription: Events }\ntype Q { a: Int }\ntype Events { e: Int }",
    })
    expect(explicit.errors).toEqual([])
    expect(explicit.compact!.roots).toEqual({ query: "Q", subscription: "Events" })
  })

  test("a subscription root follows the 3.3.1 root rules", () => {
    const result = build({ "a.graphql": "schema { query: Q subscription: Q }\ntype Q { a: Int }" })
    expect(result.errors.map(formatSchemaError)).toEqual([
      'a.graphql:1:19 The query and subscription root types must be different types, but both are "Q".',
    ])
  })

  test("every error is reported, not only the first", () => {
    const result = build({
      "a.graphql": "type Query { a: Foo b: Bar } type A type B",
    })
    expect(result.errors).toHaveLength(4)
  })

  test("errors in a schema with no files", () => {
    expect(buildSchema([]).errors.map(formatSchemaError)).toEqual([
      "schema.graphql:1:1 Query root type must be provided.",
    ])
  })
})

describe("loadSchema", () => {
  const schema = build({ "a.graphql": BLOG }).schema!

  test("adds the built-in scalars and directives", () => {
    expect(["Int", "String", "Boolean", "ID"].every((name) => schema.getType(name)?.kind === "scalar")).toBe(true)
    expect(schema.getType("Float")).toBeUndefined()
    expect([...schema.directives.keys()]).toEqual([
      "skip",
      "include",
      "deprecated",
      "specifiedBy",
      "oneOf",
      "cost",
      "unique",
    ])
    const deprecated = schema.directives.get("deprecated")!
    expect(deprecated.args.get("reason")).toMatchObject({ hasDefault: true, defaultValue: "No longer supported" })
    expect(deprecated.locations).toEqual([
      "FIELD_DEFINITION",
      "ARGUMENT_DEFINITION",
      "INPUT_FIELD_DEFINITION",
      "ENUM_VALUE",
      "DIRECTIVE_DEFINITION",
    ])
  })

  test("built-in directive arguments have the types of the specification", () => {
    const types = Object.fromEntries(
      ["skip", "include", "deprecated", "specifiedBy", "oneOf"].map((name) => [
        name,
        [...schema.directives.get(name)!.args.values()].map((arg) => `${arg.name}: ${typeRefToString(arg.type)}`),
      ]),
    )
    expect(types).toEqual({
      skip: ["if: Boolean!"],
      include: ["if: Boolean!"],
      deprecated: ["reason: String!"],
      specifiedBy: ["url: String!"],
      oneOf: [],
    })
  })

  test("@deprecated(reason: null) is rejected and a missing reason takes the default", () => {
    const errors = build({ "a.graphql": "type Query { a: Int @deprecated(reason: null) }" }).errors.map(
      formatSchemaError,
    )
    expect(errors).toEqual([expect.stringContaining('Argument "@deprecated(reason:)" has an invalid value')])
    const compact = compactOf("type Query { a: Int @deprecated }")
    expect(compact.types.find((type) => type.n === "Query")).toMatchObject({
      f: [{ n: "a", r: "No longer supported" }],
    })
  })

  test("possible types of abstract types", () => {
    const node = schema.getType("Node")
    const entity = schema.getType("Entity")
    if (node?.kind !== "interface" || entity?.kind !== "union") throw new Error("fixture")
    expect(schema.possibleTypes(node).map((type) => type.name)).toEqual(["Post", "User"])
    expect(schema.possibleTypes(entity).map((type) => type.name)).toEqual(["Post", "User"])
    const post = schema.getType("Post")
    if (post?.kind !== "object") throw new Error("fixture")
    expect(schema.isSubType(node, post)).toBe(true)
    expect(schema.isSubType(entity, post)).toBe(true)
    expect(schema.isSubType(entity, schema.roots.query)).toBe(false)
  })

  test("fields keep type references, arguments and defaults", () => {
    const posts = schema.roots.query.fields.get("posts")!
    expect(posts.type).toEqual(typeRefFromString("[Post!]!"))
    expect(posts.args.get("first")).toMatchObject({ hasDefault: true, defaultValue: 10 })
    expect(posts.args.get("after")).toMatchObject({ hasDefault: true, defaultValue: null })
    expect(posts.directives).toEqual([{ name: "cost", args: { units: 1 } }])
  })

  test("round trips through JSON", () => {
    const compact = build({ "a.graphql": BLOG }).compact!
    const loaded = loadSchema(JSON.parse(serializeSchema(compact, { descriptions: true })))
    expect([...loaded.types.keys()]).toEqual([...schema.types.keys()])
    expect(loaded.getType("Post")).toEqual(schema.getType("Post")!)
  })

  test("rejects an unknown version or a bad root", () => {
    const compact = build({ "a.graphql": BLOG }).compact!
    expect(() => loadSchema({ ...compact, v: 2 as 1 })).toThrow("Unsupported compact GraphQL schema version 2")
    expect(() => loadSchema({ ...compact, roots: { query: "Node" } })).toThrow('root "Node" is not an object type')
  })

  test("input defaults feed coercion", () => {
    const types = inputTypesOf(schema)
    const value = coerceLiteral(types, parseValue('{id: "1", title: "t"}'), typeRefFromString("RenamePostInput"))
    expect(value).toEqual({ id: "1", title: "t", sort: "NEW", tags: ["a"] })
  })
})
