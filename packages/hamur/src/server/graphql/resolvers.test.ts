import { describe, expect, test } from "bun:test"
import { defineHandler, nameServerFunction } from "../../runtime/function.ts"
import type { ConstValueNode } from "./ast.ts"
import { parse, parseValue } from "./parser.ts"
import {
  loadResolvers,
  defineGraphQLContext,
  defineResolvers,
  defineScalar,
  type GraphQLResolverModules,
} from "./resolvers.ts"
import { buildSchema } from "./schema.ts"

const built = buildSchema([
  {
    file: "schema.graphql",
    document: parse(`
      scalar Stamp
      enum Color { RED }
      input Box { w: Int }
      interface Pet { name: String }
      type Dog implements Pet { name: String }
      type Query { pet: Pet  now: Stamp  other: Int }
      type Mutation { save: Boolean }
    `),
  },
])
const schema = built.schema!

function modules(...files: Array<[string, unknown]>): GraphQLResolverModules {
  return { resolvers: files.map(([file, value]) => ({ file, load: async () => ({ default: value }) })) }
}

const roots = { Query: { pet: () => null, now: () => null, other: () => 1 }, Mutation: { save: () => true } }

describe("loadResolvers", () => {
  test("merges the files and the root fields resolve", async () => {
    const loaded = await loadResolvers(
      modules(
        [
          "a.resolver.ts",
          defineResolvers({ Query: { pet: () => null, now: () => null }, Pet: { __resolveType: () => "Dog" } }),
        ],
        [
          "b.resolver.ts",
          defineResolvers({
            Query: { other: () => 1 },
            Mutation: { save: () => true },
            Stamp: defineScalar({ serialize: (v: number) => v, parseValue: (v) => Number(v) }),
          }),
        ],
      ),
      schema,
    )
    expect([...loaded.fields.keys()].sort()).toEqual(["Mutation.save", "Query.now", "Query.other", "Query.pet"])
    expect([...loaded.abstract.keys()]).toEqual(["Pet"])
    expect([...loaded.scalars.keys()]).toEqual(["Stamp"])
  })

  test("a field defined in two files names both files", async () => {
    await expect(
      loadResolvers(
        modules(
          ["a.resolver.ts", { Query: { pet: () => null, now: () => null, other: () => 1 } }],
          ["b.resolver.ts", { Query: { other: () => 2 }, Mutation: { save: () => true } }],
        ),
        schema,
      ),
    ).rejects.toThrow("Query.other is defined in both a.resolver.ts and b.resolver.ts")
  })

  test("__resolveType and a scalar defined twice are errors", async () => {
    const scalar = defineScalar({ serialize: (v: number) => v, parseValue: (v) => Number(v) })
    await expect(
      loadResolvers(
        modules(
          ["a.resolver.ts", { ...roots, Pet: { __resolveType: () => "Dog" }, Stamp: scalar }],
          ["b.resolver.ts", { Pet: { __resolveType: () => "Dog" }, Stamp: scalar }],
        ),
        schema,
      ),
    ).rejects.toThrow(
      /Pet\.__resolveType is defined in both a\.resolver\.ts and b\.resolver\.ts[\s\S]*Stamp is defined in both/,
    )
  })

  test("a key that names no type or field is an error naming the file", async () => {
    await expect(loadResolvers(modules(["a.resolver.ts", { ...roots, Nope: {} }]), schema)).rejects.toThrow(
      'a.resolver.ts: "Nope" is not a type of the schema',
    )
    await expect(
      loadResolvers(
        modules(["a.resolver.ts", { Query: { ...roots.Query, nope: () => 1 }, Mutation: roots.Mutation }]),
        schema,
      ),
    ).rejects.toThrow('a.resolver.ts: "Query.nope" is not a field of the schema')
  })

  test("a root field without a resolver is an error", async () => {
    await expect(loadResolvers(modules(["a.resolver.ts", { Query: { pet: () => null } }]), schema)).rejects.toThrow(
      /The root field Query\.now has no resolver[\s\S]*Query\.other[\s\S]*Mutation\.save/,
    )
  })

  test("wrong kinds are errors", async () => {
    const problems = async (value: unknown) => {
      try {
        await loadResolvers(modules(["a.resolver.ts", value]), schema)
      } catch (error) {
        return (error as Error).message
      }
      return ""
    }
    expect(await problems({ ...roots, Color: {} })).toContain('"Color" is an enum')
    expect(await problems({ ...roots, Box: {} })).toContain('"Box" is an input object')
    expect(await problems({ ...roots, Int: {} })).toContain('"Int" is a built-in scalar')
    expect(await problems({ ...roots, Stamp: {} })).toContain('"Stamp" is a scalar; define it with defineScalar()')
    expect(await problems({ ...roots, Pet: { name: () => "x" } })).toContain(
      '"Pet" is an interface; only __resolveType is allowed, not "name"',
    )
    expect(await problems({ ...roots, Dog: { __resolveType: () => "Dog" } })).toContain(
      '"Dog" is an object type and has no __resolveType',
    )
    expect(await problems({ ...roots, Dog: { name: "x" } })).toContain('"Dog.name" is not a function')
    expect(await problems("nope")).toContain("the default export is not an object")
  })

  test("a handler that a page names in entries is no resolver", async () => {
    const list = defineHandler({ handler: () => [] })
    const entries = { name: "listParams", path: "/posts/:id" }
    nameServerFunction(list, { id: "0123456789abcdef", label: "posts.ts#listParams", url: "", entries })
    await expect(
      loadResolvers(modules(["a.resolver.ts", { ...roots, Query: { ...roots.Query, other: list } }]), schema),
    ).rejects.toThrow(
      'a.resolver.ts: "Query.other" is listParams, the entries of /posts/:id, which only the build calls; write a second handler for it',
    )
  })

  test("the context module must default-export a function", async () => {
    const factory = defineGraphQLContext(() => ({ a: 1 }))
    const loaded = await loadResolvers(
      { ...modules(["a.resolver.ts", roots]), context: async () => ({ default: factory }) },
      schema,
    )
    expect(loaded.context).toBe(factory)
    await expect(
      loadResolvers({ ...modules(["a.resolver.ts", roots]), context: async () => ({ default: {} }) }, schema),
    ).rejects.toThrow("defineGraphQLContext()")
  })
})

describe("defineScalar", () => {
  test("parseLiteral defaults to parseValue of the literal's JSON value", () => {
    const scalar = defineScalar({ serialize: (v: number) => v, parseValue: (v) => Number(v) * 2 })
    const value = parseValue("4") as ConstValueNode
    expect(scalar.parseLiteral(value)).toBe(8)
  })
})
