import { describe, expect, test } from "bun:test"
import { resolveGraphQL, type ResolvedGraphQLConfig } from "../../packages/hamur/src/config/graphql.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { createGraphQL } from "../../packages/hamur/src/server/graphql/http.ts"
import * as introspection from "../../packages/hamur/src/server/graphql/introspection.ts"
import { parse } from "../../packages/hamur/src/server/graphql/parser.ts"
import { defineResolvers } from "../../packages/hamur/src/server/graphql/resolvers.ts"
import { buildSchema, serializeSchema, type CompactSchema } from "../../packages/hamur/src/server/graphql/schema.ts"
import { GRAPHQL_SPEC_EDITION } from "../../packages/hamur/src/server/graphql/spec.ts"
import { validate } from "../../packages/hamur/src/server/graphql/validate.ts"

const edition = await import(`./spec/${GRAPHQL_SPEC_EDITION}/introspection.ts`)
const expectedFile = Bun.file(new URL(`./spec/${GRAPHQL_SPEC_EDITION}/introspection.expected.json`, import.meta.url))

function compactOf(source: string, descriptions: boolean): CompactSchema {
  return JSON.parse(serializeSchema(built(source).compact!, { descriptions })) as CompactSchema
}

function built(source: string) {
  const result = buildSchema([{ file: "schema.graphql", document: parse(source) }])
  if (!result.compact) throw new Error(result.errors.map((error) => error.message).join("\n"))
  return result
}

function unused(): never {
  throw new Error("not called")
}

function serverFor(source: string, options: { on: boolean; descriptions?: boolean; module?: boolean }) {
  const config = resolveGraphQL(
    { maskErrors: false, introspection: options.on },
    { dev: false, maxBodySize: 1048576 },
  ) as ResolvedGraphQLConfig
  const { roots } = built(source).schema!
  const resolvers = Object.fromEntries(
    [roots.query, roots.mutation]
      .filter((root) => root !== undefined)
      .map((root) => [root.name, Object.fromEntries([...root.fields.keys()].map((name) => [name, unused]))]),
  )
  const server = createGraphQL({
    config,
    schema: compactOf(source, options.descriptions ?? options.on),
    resolvers: { resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: defineResolvers(resolvers) }) }] },
    parse,
    validate,
    ...(options.module === false ? {} : { introspection }),
    dev: false,
  })
  return async (query: string, variables?: Record<string, unknown>) => {
    const request = new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query, variables }),
    })
    const response = await server.serve(createEvent(request, {}))
    return JSON.parse(await response.text()) as { data?: any; errors?: any[] }
  }
}

describe(`GraphQL ${GRAPHQL_SPEC_EDITION} introspection (4)`, () => {
  test("the standard introspection query on the fixture schema equals the committed result", async () => {
    const run = serverFor(edition.schema, { on: true })
    const result = await run(edition.query)
    expect(result.errors).toBeUndefined()
    if (process.env.WRITE_INTROSPECTION_EXPECTED)
      await Bun.write(expectedFile, `${JSON.stringify(result.data, null, 2)}\n`)
    expect(result.data).toEqual(await expectedFile.json())
  })

  test("Example 102: __type(name: User) lists fields in source order", async () => {
    const run = serverFor(
      "type Query { user: User } type User { id: String name: String birthday: Date } scalar Date",
      { on: true },
    )
    const result = await run('{ __type(name: "User") { name fields { name type { name } } } }')
    expect(result.data).toEqual({
      __type: {
        name: "User",
        fields: [
          { name: "id", type: { name: "String" } },
          { name: "name", type: { name: "String" } },
          { name: "birthday", type: { name: "Date" } },
        ],
      },
    })
  })
})

const sdl = `
type Query { a: String old: Int @deprecated(reason: "no") b(x: Int, y: Int @deprecated, z: Int = 3): String }
enum E { ONE TWO @deprecated }
input I { p: Int q: Int @deprecated r: [Int!] = [1, 2] s: String = "a\\"b" t: E = ONE }
input One @oneOf { a: Int b: String }
type Mutation { m: Int }
`

describe("introspection answers", () => {
  const run = () => serverFor(sdl, { on: true })

  test("includeDeprecated defaults to false on fields, arguments, enum values and input fields", async () => {
    const result = await run()(`{
      Q: __type(name: "Query") { fields { name } all: fields(includeDeprecated: true) { name } }
      b: __type(name: "Query") { fields { name args { name } all: args(includeDeprecated: true) { name isDeprecated deprecationReason } } }
      E: __type(name: "E") { enumValues { name } all: enumValues(includeDeprecated: true) { name isDeprecated deprecationReason } }
      I: __type(name: "I") { inputFields { name } all: inputFields(includeDeprecated: true) { name isDeprecated deprecationReason } }
    }`)
    expect(result.errors).toBeUndefined()
    expect(result.data.Q).toEqual({
      fields: [{ name: "a" }, { name: "b" }],
      all: [{ name: "a" }, { name: "old" }, { name: "b" }],
    })
    expect(result.data.b.fields[1].args).toEqual([{ name: "x" }, { name: "z" }])
    expect(result.data.b.fields[1].all).toEqual([
      { name: "x", isDeprecated: false, deprecationReason: null },
      { name: "y", isDeprecated: true, deprecationReason: "No longer supported" },
      { name: "z", isDeprecated: false, deprecationReason: null },
    ])
    expect(result.data.E).toEqual({
      enumValues: [{ name: "ONE" }],
      all: [
        { name: "ONE", isDeprecated: false, deprecationReason: null },
        { name: "TWO", isDeprecated: true, deprecationReason: "No longer supported" },
      ],
    })
    expect(result.data.I.inputFields.map((f: { name: string }) => f.name)).toEqual(["p", "r", "s", "t"])
    expect(result.data.I.all.map((f: { name: string }) => f.name)).toEqual(["p", "q", "r", "s", "t"])
  })

  test("defaultValue is the GraphQL-language text of the default", async () => {
    const result = await run()('{ __type(name: "I") { inputFields { name defaultValue } } }')
    expect(result.data.__type.inputFields).toEqual([
      { name: "p", defaultValue: null },
      { name: "r", defaultValue: "[1, 2]" },
      { name: "s", defaultValue: '"a\\"b"' },
      { name: "t", defaultValue: "ONE" },
    ])
  })

  test("isOneOf is true for a OneOf input, false for another input, null elsewhere", async () => {
    const result = await run()(
      '{ a: __type(name: "One") { isOneOf } b: __type(name: "I") { isOneOf } c: __type(name: "Query") { isOneOf } d: __type(name: "E") { isOneOf } }',
    )
    expect(result.data).toEqual({
      a: { isOneOf: true },
      b: { isOneOf: false },
      c: { isOneOf: null },
      d: { isOneOf: null },
    })
  })

  test("specifiedByURL is set for a custom scalar and null for the others", async () => {
    const source =
      'scalar Date @specifiedBy(url: "https://example.com/date") scalar Plain type Query { d: Date n: Int }'
    const result = await serverFor(source, { on: true })(
      '{ a: __type(name: "Date") { specifiedByURL } b: __type(name: "Plain") { specifiedByURL } c: __type(name: "Int") { specifiedByURL } }',
    )
    expect(result.data).toEqual({
      a: { specifiedByURL: "https://example.com/date" },
      b: { specifiedByURL: null },
      c: { specifiedByURL: null },
    })
  })

  test("an unknown type is null; kinds and wrappers", async () => {
    const result = await run()(
      '{ none: __type(name: "Nope") { name } __schema { mutationType { name } subscriptionType { name } } t: __type(name: "Query") { fields(includeDeprecated: true) { name type { kind name ofType { kind name } } } } }',
    )
    expect(result.data.none).toBeNull()
    expect(result.data.__schema).toEqual({ mutationType: { name: "Mutation" }, subscriptionType: null })
    expect(result.data.t.fields[0].type).toEqual({ kind: "SCALAR", name: "String", ofType: null })
  })

  test("the meta-fields are not in the fields of the query root, and the introspection types are listed", async () => {
    const result = await run()('{ __type(name: "Query") { fields { name } } __schema { types { name } } }')
    expect(result.data.__type.fields.map((f: { name: string }) => f.name)).toEqual(["a", "b"])
    const names = result.data.__schema.types.map((t: { name: string }) => t.name)
    for (const name of [
      "Query",
      "Int",
      "__Schema",
      "__Type",
      "__TypeKind",
      "__Field",
      "__InputValue",
      "__EnumValue",
      "__Directive",
      "__DirectiveLocation",
    ]) {
      expect(names).toContain(name)
    }
  })

  test("a type can be introspected through fragments and variables", async () => {
    const result = await run()(
      "query ($n: String!, $d: Boolean!) { __type(name: $n) { ...F } } fragment F on __Type { name fields(includeDeprecated: $d) { name } }",
      { n: "Query", d: true },
    )
    expect(result.data.__type.fields.map((f: { name: string }) => f.name)).toEqual(["a", "old", "b"])
  })

  test("__typename works inside introspection", async () => {
    const result = await run()("{ __typename __schema { __typename queryType { __typename kind } } }")
    expect(result.data).toEqual({
      __typename: "Query",
      __schema: { __typename: "__Schema", queryType: { __typename: "__Type", kind: "OBJECT" } },
    })
  })

  test("a field that does not exist on an introspection type is a validation error", async () => {
    const result = await run()("{ __schema { nope } }")
    expect(result.errors?.[0].message).toBe('Cannot query field "nope" on type "__Schema".')
  })
})

describe("descriptions", () => {
  test("built-in scalars and directives carry descriptions only with introspection on", async () => {
    const result = await serverFor("type Query { a: Int }", { on: true })(
      '{ i: __type(name: "Int") { description } __schema { directives { name description args { name description } } } }',
    )
    expect(result.data.i.description).toContain("`Int` scalar")
    const skip = result.data.__schema.directives.find((d: { name: string }) => d.name === "skip")
    expect(skip.description).toContain("skip this field")
    expect(skip.args).toEqual([{ name: "if", description: "Skipped when true." }])
    expect(result.data.__schema.directives.map((d: { name: string }) => d.name)).toEqual([
      "skip",
      "include",
      "deprecated",
      "specifiedBy",
      "oneOf",
    ])
  })

  test("the compact schema of an off build has no descriptions", () => {
    const off = JSON.stringify(compactOf('"""Doc""" type Query { "f" a: Int }', false))
    expect(off).not.toContain("Doc")
    expect(JSON.stringify(compactOf('"""Doc""" type Query { a: Int }', true))).toContain("Doc")
  })
})

describe("introspection off", () => {
  const source = "type Query { a: String }"

  test("__schema and __type fail validation with INTROSPECTION_DISABLED and __typename works", async () => {
    const run = serverFor(source, { on: false, module: false })
    const result = await run('{ __schema { types { name } } t: __type(name: "Query") { name } }')
    expect(result.errors?.map((error) => error.extensions.code)).toEqual([
      "INTROSPECTION_DISABLED",
      "INTROSPECTION_DISABLED",
    ])
    expect(result.data).toBeUndefined()
  })

  test("the module passed with config.introspection false is not used", async () => {
    const run = serverFor(source, { on: false, descriptions: false })
    const result = await run("{ __schema { queryType { name } } }")
    expect(result.errors?.[0].extensions.code).toBe("INTROSPECTION_DISABLED")
  })

  test("__typename answers", async () => {
    const run = serverFor("type Query { a: String }", { on: false, module: false })
    const result = await run("{ __typename }")
    expect(result.data).toEqual({ __typename: "Query" })
  })
})
