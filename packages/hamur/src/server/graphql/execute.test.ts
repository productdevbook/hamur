import { describe, expect, test } from "bun:test"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import type { ConstValueNode, FieldNode, OperationDefinitionNode } from "./ast.ts"
import { createPlanStore, execute, inputTypesFor, type PlanStore } from "./execute.ts"
import { formatError } from "./errors.ts"
import { parse } from "./parser.ts"
import { literalToJSON } from "./literal.ts"
import { defineScalar, loadResolvers } from "./resolvers.ts"
import { buildSchema, loadSchema, serializeSchema } from "./schema.ts"
import { coerceVariableValues } from "./values.ts"

const built = buildSchema([
  {
    file: "schema.graphql",
    document: parse(`
      type Query {
        user: User
        pet: Pet
        search: [Found]
        echo(n: Int): Int
        loop: Int
      }
      type User { name: String  age: Int  friend: User }
      interface Pet { name: String }
      type Dog implements Pet { name: String }
      type Cat implements Pet { name: String }
      union Found = Dog | Cat
    `),
  },
])
async function setup(resolvers: Record<string, unknown>, schema = built.schema!) {
  const loaded = await loadResolvers(
    {
      resolvers: [
        {
          file: "a.resolver.ts",
          load: async () => ({
            default: {
              Query: {
                user: () => ({ name: "Ada", age: 36, friend: { name: "Bob", age: 40 } }),
                pet: () => null,
                search: () => null,
                echo: (_p: unknown, a: { n?: number }) => a.n,
                loop: () => 1,
              },
              ...resolvers,
            },
          }),
        },
      ],
    },
    schema,
  )
  const plans = createPlanStore()
  const documents = new Map<string, ReturnType<typeof parse>>()
  async function run(
    source: string,
    variables?: Record<string, unknown>,
    signal?: AbortSignal,
    store: PlanStore = plans,
  ) {
    let document = documents.get(source)
    if (!document) documents.set(source, (document = parse(source)))
    const operation = document.definitions.find(
      (definition) => definition.kind === "OperationDefinition",
    ) as OperationDefinitionNode
    const coerced = coerceVariableValues(inputTypesFor(schema, loaded), operation.variableDefinitions, variables)
    return execute({
      schema,
      resolvers: loaded,
      document,
      operation,
      plans: store,
      variables: coerced.values,
      context: { event: {} as never },
      signal,
    })
  }
  return { run, plans, documents }
}

describe("scalar literals", () => {
  test("scalar defaults use the literal parser on each call after loading the compact schema", async () => {
    const { compact } = buildSchema([
      {
        file: "q.graphql",
        document: parse(`
      scalar Day
      input Range { days: [Day!]! = ["2025-02-01"] }
      type Query { years(day: Day = "2024-01-01", range: Range = {}): [Int!]! }
    `),
      },
    ])
    const schema = loadSchema(JSON.parse(serializeSchema(compact!, { descriptions: false })))
    const { run } = await setup(
      {
        Day: defineScalar<Date, string>({
          serialize: (date) => date.toISOString(),
          parseValue: () => {
            throw new Error("Expected a literal")
          },
          parseLiteral: (node) => new Date(String(literalToJSON(node))),
        }),
        Query: {
          years: (_: unknown, { day, range }: { day: Date; range: { days: Date[] } }) =>
            [day, ...range.days].map((date) => {
              const year = date.getUTCFullYear()
              date.setUTCFullYear(2000)
              return year
            }),
        },
      },
      schema,
    )
    for (const source of [
      "{ years }",
      "query($r: Range) { years(range: $r) }",
      '{ years(day: "2024-01-01", range: {}) }',
    ]) {
      for (let i = 0; i < 2; i++) expect((await run(source, { r: {} })).data).toEqual({ years: [2024, 2025] })
    }
    const query = schema.getType("Query")
    expect(query?.kind === "object" && query.fields.get("years")?.args.get("day")?.defaultValue).toBe("2024-01-01")
  })

  for (const custom of [false, true]) {
    test(`nested variables reach the ${custom ? "custom" : "default"} literal parser`, async () => {
      const schema = buildSchema([
        { file: "q.graphql", document: parse("scalar Data type Query { echo(value: Data): Data }") },
      ]).schema!
      const { run } = await setup(
        {
          Data: defineScalar<unknown, unknown>({
            serialize: (value: unknown) => value,
            parseValue: (value) => ({ parsed: value }),
            ...(custom ? { parseLiteral: (node: ConstValueNode) => ({ literal: literalToJSON(node) }) } : {}),
          }),
          Query: { echo: (_: unknown, args: { value: unknown }) => args.value },
        },
        schema,
      )
      const query = "query($n: Int, $text: String) { echo(value: { nested: [{ n: $n }, $text], text: $text }) }"
      const key = custom ? "literal" : "parsed"
      expect((await run(query, { n: 2, text: "ok" })).data).toEqual({
        echo: { [key]: { nested: [{ n: 2 }, "ok"], text: "ok" } },
      })
      expect((await run(query, { n: 3 })).data).toEqual({ echo: { [key]: { nested: [{ n: 3 }, null] } } })
    })
  }
})

describe("plans", () => {
  test("a second run of the same document does not collect fields again", async () => {
    const { run, plans } = await setup({})
    const source = "{ user { name friend { name } } }"
    const first = await run(source)
    const collected = plans.collections
    expect(collected).toBe(3)
    const second = await run(source)
    expect(plans.collections).toBe(collected)
    expect(second).toEqual(first)
    expect(first.data).toEqual({ user: { name: "Ada", friend: { name: "Bob" } } })
  })

  test("a selection under @skip(if: $var) is collected per request and answers each variable value", async () => {
    const { run, plans } = await setup({})
    const source = "query($hide: Boolean!) { user { name age @skip(if: $hide) } }"
    expect((await run(source, { hide: true })).data).toEqual({ user: { name: "Ada" } })
    expect((await run(source, { hide: false })).data).toEqual({ user: { name: "Ada", age: 36 } })
    expect((await run(source, { hide: true })).data).toEqual({ user: { name: "Ada" } })
    expect(plans.collections).toBeGreaterThan(3)
  })

  test("selections without a variable condition stay planned next to a dynamic one", async () => {
    const { run, plans } = await setup({})
    const source = "query($hide: Boolean!) { user { name friend { name } age @include(if: $hide) } }"
    await run(source, { hide: true })
    const after = plans.collections
    await run(source, { hide: false })
    expect(plans.collections - after).toBe(1)
  })

  test("the field groups kept for one field do not grow with every combination of conditions", async () => {
    const { run, plans, documents } = await setup({})
    const source = `query($a: Boolean!, $b: Boolean!, $c: Boolean!, $d: Boolean!) {
      user { name }
      user @include(if: $a) { age }
      user @include(if: $b) { b: name }
      user @include(if: $c) { c: name }
      user @include(if: $d) { d: name }
    }`
    let last
    for (let bits = 0; bits < 16; bits++)
      last = await run(source, { a: !!(bits & 1), b: !!(bits & 2), c: !!(bits & 4), d: !!(bits & 8) })
    expect(last!.data).toEqual({ user: { name: "Ada", age: 36, b: "Ada", c: "Ada", d: "Ada" } })
    const operation = documents.get(source)!.definitions[0] as OperationDefinitionNode
    expect(plans.groups.get(operation.selectionSet.selections[0] as FieldNode)).toHaveLength(8)
  })

  test("an input field or variable named like a member of Object.prototype is absent until it is given", async () => {
    const schema = buildSchema([
      {
        file: "q.graphql",
        document: parse("input I { constructor: String toString: Int } type Query { keys(i: I): String }"),
      },
    ]).schema!
    const { run } = await setup(
      { Query: { keys: (_: unknown, { i }: { i: object }) => JSON.stringify(Object.keys(i)) } },
      schema,
    )
    const fromVariable = await run("query($i: I) { keys(i: $i) }", { i: {} })
    const fromLiteral = await run("query($constructor: String) { keys(i: { constructor: $constructor }) }")
    expect([fromVariable.data, fromLiteral.data]).toEqual([{ keys: "[]" }, { keys: "[]" }])
  })

  test("list literals and nested defaults are fresh for each call", async () => {
    const schema = buildSchema([
      {
        file: "q.graphql",
        document: parse(`
      input Options { ids: [Int!]! = [4, 5] }
      type Query { reverse(ids: [Int!]!, options: Options = {}): [Int!]! }
    `),
      },
    ]).schema!
    const { run } = await setup(
      {
        Query: {
          reverse: (_: unknown, { ids, options }: { ids: number[]; options: { ids: number[] } }) => [
            ...ids.reverse(),
            ...options.ids.reverse(),
          ],
        },
      },
      schema,
    )
    for (const source of [
      "{ reverse(ids: [1, 2]) }",
      "{ reverse(ids: [1, 2], options: {}) }",
      "query($o: Options) { reverse(ids: [1, 2], options: $o) }",
    ]) {
      for (let i = 0; i < 2; i++) {
        expect((await run(source, { o: {} })).data).toEqual({ reverse: [2, 1, 5, 4] })
      }
    }
  })

  test("primitive literal arguments share a frozen record", async () => {
    const seen: unknown[] = []
    const { run } = await setup({
      Query: {
        user: () => null,
        pet: () => null,
        search: () => null,
        echo: (_: unknown, args: unknown) => seen.push(args),
        loop: () => 1,
      },
    })
    await run("{ echo(n: 2) }")
    await run("{ echo(n: 2) }")
    expect(seen).toHaveLength(2)
    expect(seen[0]).toBe(seen[1])
    expect(Object.isFrozen(seen[0])).toBe(true)
  })

  test("arguments that read a variable are coerced per request", async () => {
    const { run } = await setup({})
    const source = "query($n: Int) { echo(n: $n) }"
    expect((await run(source, { n: 1 })).data).toEqual({ echo: 1 })
    expect((await run(source, { n: 2 })).data).toEqual({ echo: 2 })
    expect((await run(source)).data).toEqual({ echo: null })
  })

  test("the resolver sees info with the coordinate, path, return type, operation and variables", async () => {
    const seen: unknown[] = []
    const { run } = await setup({
      User: {
        friend: (_p: unknown, _a: unknown, _c: unknown, info: Record<string, unknown>) => {
          seen.push({ ...info, path: info.path })
          return null
        },
      },
    })
    await run("query Q($x: Int) { me: user { friend { name } } }", { x: 1 })
    expect(seen).toEqual([
      {
        fieldName: "friend",
        coordinate: "User.friend",
        path: ["me", "friend"],
        parentType: "User",
        returnType: "User",
        operation: { kind: "query", name: "Q" },
        variables: { x: 1 },
        directives: [],
        signal: expect.any(AbortSignal),
      },
    ])
  })
})

describe("abstract types", () => {
  test("a missing __resolveType and no __typename is a field error", async () => {
    const { run } = await setup({
      Query: { pet: () => ({ name: "x" }), user: () => null, search: () => null, echo: () => 1, loop: () => 1 },
    })
    const result = await run("{ pet { name } }")
    expect(result.data).toEqual({ pet: null })
    expect(result.errors).toHaveLength(1)
    expect(result.errors![0]!.message).toContain(
      'Abstract type "Pet" must resolve to an Object type at runtime for field Query.pet',
    )
    expect(result.errors![0]!.unexpected).toBe(true)
    expect((result.errors![0]!.cause as DiagnosticError).code).toBe("HAMUR_E2381")
  })

  test("a __resolveType that names a type outside the abstract type is a field error", async () => {
    const { run } = await setup({
      Query: { pet: () => ({ name: "x" }), user: () => null, search: () => null, echo: () => 1, loop: () => 1 },
      Pet: { __resolveType: () => "User" },
    })
    const result = await run("{ pet { name } }")
    expect(result.errors![0]!.message).toContain('Runtime Object type "User" is not a possible type for "Pet"')
    expect((result.errors![0]!.cause as DiagnosticError).code).toBe("HAMUR_E2380")
    const unknown = await setup({
      Query: { pet: () => ({ name: "x" }), user: () => null, search: () => null, echo: () => 1, loop: () => 1 },
      Pet: { __resolveType: () => "Nothing" },
    })
    expect((await unknown.run("{ pet { name } }")).errors![0]!.message).toContain('"Nothing"')
  })

  test("an async __resolveType works for unions", async () => {
    const { run } = await setup({
      Query: { search: () => [{ n: 1 }, { n: 2 }], pet: () => null, user: () => null, echo: () => 1, loop: () => 1 },
      Found: { __resolveType: async (value: { n: number }) => (value.n === 1 ? "Dog" : "Cat") },
      Dog: { name: () => "dog" },
      Cat: { name: () => "cat" },
    })
    expect((await run("{ search { __typename ... on Dog { name } ... on Cat { name } } }")).data).toEqual({
      search: [
        { __typename: "Dog", name: "dog" },
        { __typename: "Cat", name: "cat" },
      ],
    })
  })
})

describe("errors", () => {
  test("a resolver returning a non-promise is completed without a microtask", async () => {
    const { run } = await setup({})
    let settled = false
    const pending = run("{ user { name } }").then(() => (settled = true))
    expect(settled).toBe(false)
    await pending
  })

  test("once the signal aborts no further resolver is called", async () => {
    const controller = new AbortController()
    const called: string[] = []
    const { run } = await setup({
      Query: {
        user: () => {
          called.push("user")
          controller.abort()
          return { name: "Ada" }
        },
        pet: () => null,
        search: () => null,
        echo: () => 1,
        loop: () => 1,
      },
      User: {
        name: () => {
          called.push("name")
          return "Ada"
        },
      },
    })
    const result = await run("{ user { name } }", undefined, controller.signal)
    expect(called).toEqual(["user"])
    expect(result.data).toEqual({ user: { name: null } })
    expect(result.errors![0]!.message).toBe("The request was aborted.")
    expect(formatError(result.errors![0]!, { maskErrors: true }).message).toBe("The request was aborted.")
  })

  test("unexpected errors are marked and carry coordinate and cause", async () => {
    const boom = new Error("db down")
    const { run } = await setup({
      Query: {
        user: () => {
          throw boom
        },
        pet: () => null,
        search: () => null,
        echo: () => 1,
        loop: () => 1,
      },
    })
    const result = await run("{ user { name } }")
    const [error] = result.errors!
    expect(error!.unexpected).toBe(true)
    expect(error!.coordinate).toBe("Query.user")
    expect(error!.cause).toBe(boom)
    expect(formatError(error!, { maskErrors: true })).toEqual({
      message: "Internal server error",
      locations: [{ line: 1, column: 3 }],
      path: ["user"],
      extensions: { code: "INTERNAL_SERVER_ERROR" },
    })
    expect(formatError(error!, { maskErrors: false }).message).toBe("db down")
    expect(formatError(error!, { maskErrors: false }).extensions?.stack).toContain("db down")
  })
})

describe("resolvers that return what the schema cannot hold", () => {
  const serve = async (sdl: string, query: string, fields: Record<string, () => unknown>) => {
    const { schema } = buildSchema([{ file: "q.graphql", document: parse(sdl) }])
    const loaded = await loadResolvers(
      { resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: { Query: fields } }) }] },
      schema!,
    )
    const document = parse(query)
    const operation = document.definitions[0] as OperationDefinitionNode
    return execute({
      schema: schema!,
      resolvers: loaded,
      document,
      operation,
      plans: createPlanStore(),
      variables: {},
      context: { event: {} as never },
    })
  }

  for (const [name, query, path, data] of [
    ["root fields", "{ slow fast }", ["fast"], null],
    ["nested fields", "{ child { slow fast } }", ["child", "fast"], { child: null }],
    ["list items", "{ items }", ["items", 1], { items: null }],
    ["a throwing iterator", "{ broken }", ["broken"], { broken: null }],
  ] as const) {
    test(`a synchronous error in ${name} observes earlier pending work`, async () => {
      const unhandled: unknown[] = []
      const listener = (reason: unknown) => void unhandled.push(reason)
      const slow = Promise.withResolvers<number>()
      const later = Promise.withResolvers<number>()
      let started = 0
      const lazy = {
        then() {
          started++
        },
      }
      const first = new Error("first")
      const fail = () => {
        throw first
      }
      process.on("unhandledRejection", listener)
      try {
        const result = await serve(
          "type Query { slow: Int! fast: Int! child: Child items: [Int!] broken: [Int!] } type Child { slow: Int! fast: Int! }",
          query,
          {
            slow: () => slow.promise,
            fast: fail,
            child: () => ({
              slow: slow.promise,
              get fast() {
                return fail()
              },
            }),
            items: () => [slow.promise, null, later.promise, lazy],
            broken: function* () {
              yield slow.promise
              throw first
            },
          },
        )
        slow.reject(new Error("later"))
        if (name === "list items") later.reject(new Error("last"))
        await Bun.sleep(10)
        expect(unhandled).toEqual([])
        expect(started).toBe(0)
        expect(result.data).toEqual(data)
        expect(result.errors).toHaveLength(1)
        expect(result.errors![0]!.path).toEqual([...path])
        if (name !== "list items") expect(result.errors![0]!.cause).toBe(first)
      } finally {
        process.off("unhandledRejection", listener)
      }
    })
  }

  test("a list field that returns a string is HAMUR_E2384", async () => {
    const result = await serve("type Query { names: [String] }", "{ names }", { names: () => "abc" })
    expect(result.errors![0]!.cause).toEqual(
      new DiagnosticError("HAMUR_E2384", "Expected Iterable, but did not find one for field Query.names."),
    )
  })

  test("an enum field that returns a value the enum lacks is HAMUR_E2379", async () => {
    const result = await serve("type Query { color: Color } enum Color { RED }", "{ color }", { color: () => "BLUE" })
    expect(result.errors![0]!.cause).toEqual(
      new DiagnosticError("HAMUR_E2379", 'Enum "Color" cannot represent value: "BLUE"'),
    )
  })
})
