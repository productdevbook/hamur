import { describe, expect, test } from "bun:test"
import { resolveGraphQL, type ResolvedGraphQLConfig } from "../../config/graphql.ts"
import { createEvent } from "../event.ts"
import { createGraphQL } from "./http.ts"
import * as introspection from "./introspection.ts"
import { parse } from "./parser.ts"
import { defineResolvers } from "./resolvers.ts"
import { buildSchema, serializeSchema, type CompactSchema } from "./schema.ts"
import { validate } from "./validate.ts"

function serverFor(source: string) {
  const built = buildSchema([{ file: "schema.graphql", document: parse(source) }])
  if (!built.compact) throw new Error(built.errors.map((error) => error.message).join("\n"))
  const config = resolveGraphQL(
    { maskErrors: false, introspection: true },
    { dev: false, maxBodySize: 1048576 },
  ) as ResolvedGraphQLConfig
  const query = Object.fromEntries([...built.schema!.roots.query.fields.keys()].map((name) => [name, () => null]))
  const server = createGraphQL({
    config,
    schema: JSON.parse(serializeSchema(built.compact, { descriptions: true })) as CompactSchema,
    resolvers: {
      resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: defineResolvers({ Query: query }) }) }],
    },
    parse,
    validate,
    introspection,
    dev: false,
  })
  return async (document: string) => {
    const request = new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: document }),
    })
    return JSON.parse(await (await server.serve(createEvent(request, {}))).text()) as { data?: any; errors?: any[] }
  }
}

const typeNames = async (run: ReturnType<typeof serverFor>) => {
  const result = await run("{ __schema { types { name } } }")
  return (result.data.__schema.types as Array<{ name: string }>)
    .map((type) => type.name)
    .filter((name) => !name.startsWith("__"))
}

test("__schema { description } is the description of the schema definition", async () => {
  const described = serverFor('"The shop" schema { query: Query } type Query { a: Int }')
  const plain = serverFor("type Query { a: Int }")
  const query = "{ __schema { description } }"
  expect((await described(query)).data.__schema.description).toBe("The shop")
  expect((await plain(query)).data.__schema.description).toBeNull()
})

describe("built-in scalars in __schema.types (3.5)", () => {
  test("only the built-in scalars that a field, argument or input field uses are listed", async () => {
    expect((await typeNames(serverFor("type Query { a: String }"))).sort()).toEqual(["Boolean", "Query", "String"])
  })

  test("a built-in scalar is listed through a field type, an argument, an input field and a list or non-null wrapper", async () => {
    const run = serverFor(`
      type Query { a(x: [Int!]): Float! b(i: In): String }
      input In { id: ID }
    `)
    expect((await typeNames(run)).sort()).toEqual(["Boolean", "Float", "ID", "In", "Int", "Query", "String"])
  })

  test("an unreferenced built-in scalar is not in the schema: __type is null and a variable of that type is unknown (5.8.2)", async () => {
    const run = serverFor("type Query { a: String }")
    expect(
      (
        await run(
          '{ __type(name: "Float") { kind name } __int: __type(name: "Int") { name } __str: __type(name: "String") { name } }',
        )
      ).data,
    ).toEqual({
      __type: null,
      __int: null,
      __str: { name: "String" },
    })
    const invalid = await run("query($v: Float) { a }")
    expect(invalid.errors?.map((error) => error.message)).toContain('Unknown type "Float".')
  })
})

describe("built-in directive arguments (3.13)", () => {
  test("@deprecated(reason:) is String! and the others keep their types", async () => {
    const run = serverFor("type Query { a: String }")
    const result = await run(
      "{ __schema { directives { name args { name type { kind name ofType { kind name } } } } } }",
    )
    const shape = Object.fromEntries(
      result.data.__schema.directives.map((d: any) => [
        d.name,
        d.args.map((a: any) => `${a.name}: ${a.type.kind === "NON_NULL" ? `${a.type.ofType.name}!` : a.type.name}`),
      ]),
    )
    expect(shape).toEqual({
      skip: ["if: Boolean!"],
      include: ["if: Boolean!"],
      deprecated: ["reason: String!"],
      specifiedBy: ["url: String!"],
      oneOf: [],
    })
  })
})
