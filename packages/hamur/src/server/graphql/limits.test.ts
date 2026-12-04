import { describe, expect, test } from "bun:test"
import { aliasCount, checkCost, checkStaticLimits, operationCost, operationDepth } from "./limits.ts"
import { parse } from "./parser.ts"
import { buildSchema } from "./schema.ts"
import type { OperationDefinitionNode } from "./ast.ts"

const built = buildSchema([
  {
    file: "schema.graphql",
    document: parse(`
      type Query {
        posts(first: Int, last: Int, limit: Int): [Post!]!
        post: Post
        search(term: String): [Post!]!
      }
      type Post {
        title: String!
        author: User!
        comments(first: Int): [Comment!]!
      }
      type User { name: String! }
      type Comment { text: String author: User }
    `),
  },
])
const schema = built.schema!

function operationOf(source: string) {
  const document = parse(source)
  return {
    document,
    operation: document.definitions.find((d) => d.kind === "OperationDefinition") as OperationDefinitionNode,
  }
}

function cost(
  source: string,
  options: { listSize?: number; cost?: Record<string, number>; variables?: Record<string, unknown> } = {},
) {
  const { document, operation } = operationOf(source)
  return operationCost(schema, document, operation, { listSize: 10, ...options })
}

describe("depth", () => {
  test("a root field is depth 1 and fragments are expanded", () => {
    const { document, operation } = operationOf(`
      { post { ...F } }
      fragment F on Post { author { name } }
    `)
    expect(operationDepth(document, operation)).toBe(3)
  })

  test("fields inside __schema and __type are not counted", () => {
    const { document, operation } = operationOf(
      `{ __schema { types { fields { type { ofType { name } } } } } __type(name: "Post") { name } post { title } }`,
    )
    expect(operationDepth(document, operation)).toBe(2)
  })

  test("a depth over the limit is one error with DEPTH_LIMIT, false turns the check off", () => {
    const { document, operation } = operationOf("{ post { author { name } } }")
    const errors = checkStaticLimits(document, operation, { depth: 2, aliases: false })
    expect(errors.map((error) => [error.extensions.code, error.message])).toEqual([
      ["DEPTH_LIMIT", "Operation depth of 3 exceeds the limit of 2."],
    ])
    expect(checkStaticLimits(document, operation, { depth: 3, aliases: false })).toEqual([])
    expect(checkStaticLimits(document, operation, { depth: false, aliases: false })).toEqual([])
  })
})

describe("aliases", () => {
  test("aliased fields are counted with fragments expanded, introspection left out", () => {
    const { document, operation } = operationOf(`
      { a: post { ...F } b: post { ...F } i: __schema { queryType { name } } }
      fragment F on Post { t: title u: title }
    `)
    expect(aliasCount(document, operation)).toBe(6)
  })

  test("an alias count over the limit is one error with ALIAS_LIMIT", () => {
    const { document, operation } = operationOf("{ a: post { title } b: post { title } }")
    const errors = checkStaticLimits(document, operation, { depth: false, aliases: 1 })
    expect(errors.map((error) => error.extensions.code)).toEqual(["ALIAS_LIMIT"])
  })

  test("depth and aliases failing together are two errors, one each", () => {
    const { document, operation } = operationOf("{ a: post { author { name } } }")
    const errors = checkStaticLimits(document, operation, { depth: 1, aliases: 0 })
    expect(errors.map((error) => error.extensions.code)).toEqual(["DEPTH_LIMIT", "ALIAS_LIMIT"])
  })
})

describe("cost", () => {
  test("posts(first: 20) { title author { name } } costs 1 + 20 × 1 = 21", () => {
    expect(cost("{ posts(first: 20) { title author { name } } }")).toBe(21)
  })

  test("a list without first, last or limit multiplies by listSize", () => {
    expect(cost("{ posts { author { name } } }")).toBe(11)
    expect(cost("{ posts { author { name } } }", { listSize: 3 })).toBe(4)
  })

  test("last and limit work like first, and the first one present wins", () => {
    expect(cost("{ posts(last: 5) { author { name } } }")).toBe(6)
    expect(cost("{ posts(limit: 7) { author { name } } }")).toBe(8)
    expect(cost("{ posts(limit: 7, first: 2) { author { name } } }")).toBe(3)
  })

  test("a variable is read after coercion and only an Int counts", () => {
    expect(cost("query($n: Int) { posts(first: $n) { author { name } } }", { variables: { n: 4 } })).toBe(5)
    expect(cost("query($n: Int) { posts(first: $n) { author { name } } }", { variables: { n: null } })).toBe(11)
    expect(cost("query($n: Int) { posts(first: $n) { author { name } } }", { variables: { n: 1.5 } })).toBe(11)
  })

  test("nested lists multiply", () => {
    expect(cost("{ posts(first: 2) { comments(first: 3) { author { name } } } }")).toBe(9)
  })

  test("scalar fields cost 0 and a single object costs 1", () => {
    expect(cost("{ post { title } }")).toBe(1)
  })

  test("cost overrides by schema coordinate, then by return type", () => {
    expect(cost('{ search(term: "a") { author { name } } }', { cost: { "Query.search": 50 } })).toBe(60)
    expect(cost("{ posts(first: 20) { author { name } } }", { cost: { User: 3 } })).toBe(61)
    expect(cost("{ posts(first: 20) { author { name } } }", { cost: { User: 3, "Post.author": 2 } })).toBe(41)
  })

  test("fragments are expanded and the branches of an abstract type are summed", () => {
    expect(
      cost(`
        { posts(first: 2) { ...A ... on Post { author { name } } } }
        fragment A on Post { author { name } }
      `),
    ).toBe(5)
  })

  test("introspection fields cost 0", () => {
    expect(
      cost('{ __schema { types { name fields { name } } } __type(name: "Post") { name } post { __typename title } }'),
    ).toBe(1)
  })

  test("a cost over the limit is one error with COST_LIMIT, false turns the check off", () => {
    const { document, operation } = operationOf("{ posts(first: 20) { author { name } } }")
    const error = checkCost(schema, document, operation, { cost: 20, listSize: 10 })
    expect(error?.extensions.code).toBe("COST_LIMIT")
    expect(error?.message).toBe("Operation cost of 21 exceeds the limit of 20.")
    expect(checkCost(schema, document, operation, { cost: 21, listSize: 10 })).toBeUndefined()
    expect(checkCost(schema, document, operation, { cost: false, listSize: 10 })).toBeUndefined()
  })

  test("a document of fragments that spread each other many times is computed once per fragment", () => {
    const fragments = Array.from(
      { length: 40 },
      (_, i) => `fragment F${i} on Post { author { name } ...F${i + 1} ...F${i + 1} }`,
    )
    const source = `{ post { ...F0 } } ${fragments.join("\n")} fragment F40 on Post { title }`
    const { document, operation } = operationOf(source)
    expect(operationCost(schema, document, operation, { listSize: 10 })).toBe(2 ** 40)
    expect(operationDepth(document, operation)).toBe(3)
    expect(aliasCount(document, operation)).toBe(0)
  })
})
