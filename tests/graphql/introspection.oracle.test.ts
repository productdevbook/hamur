import { describe, expect, test } from "bun:test"
import { buildSchema as buildReference, getIntrospectionQuery, graphql, versionInfo } from "graphql"
import { resolveGraphQL, type ResolvedGraphQLConfig } from "../../packages/hamur/src/config/graphql.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { createGraphQL } from "../../packages/hamur/src/server/graphql/http.ts"
import * as introspection from "../../packages/hamur/src/server/graphql/introspection.ts"
import { parse } from "../../packages/hamur/src/server/graphql/parser.ts"
import { defineResolvers } from "../../packages/hamur/src/server/graphql/resolvers.ts"
import { buildSchema, serializeSchema, type CompactSchema } from "../../packages/hamur/src/server/graphql/schema.ts"
import { validate } from "../../packages/hamur/src/server/graphql/validate.ts"
import { GRAPHQL_SPEC_EDITION } from "../../packages/hamur/src/server/graphql/spec.ts"

const edition = await import(`./spec/${GRAPHQL_SPEC_EDITION}/introspection.ts`)

const options = {
  descriptions: true,
  specifiedByUrl: true,
  directiveIsRepeatable: true,
  schemaDescription: true,
  inputValueDeprecation: true,
  oneOf: true,
  experimentalDirectiveDeprecation: true,
} as const
const query = getIntrospectionQuery(options)

function hamurRunner(source: string) {
  const built = buildSchema([{ file: "schema.graphql", document: parse(source) }])
  if (!built.compact) throw new Error(built.errors.map((error) => error.message).join("\n"))
  const config = resolveGraphQL(
    { maskErrors: false, introspection: true },
    { dev: false, maxBodySize: 1048576 },
  ) as ResolvedGraphQLConfig
  const { roots } = built.schema!
  const resolvers = Object.fromEntries(
    [roots.query, roots.mutation]
      .filter((root) => root !== undefined)
      .map((root) => [root.name, Object.fromEntries([...root.fields.keys()].map((name) => [name, () => null]))]),
  )
  const server = createGraphQL({
    config,
    schema: JSON.parse(serializeSchema(built.compact, { descriptions: true })) as CompactSchema,
    resolvers: { resolvers: [{ file: "a.resolver.ts", load: async () => ({ default: defineResolvers(resolvers) }) }] },
    parse,
    validate,
    introspection,
    dev: false,
  })
  return async (document: string = query) => {
    const request = new Request("http://localhost/api/graphql", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: document }),
    })
    const response = await server.serve(createEvent(request, {}))
    return JSON.parse(await response.text()) as { data?: any; errors?: any[] }
  }
}

function normalise(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map(normalise)
    if (items.every((item) => typeof item === "string")) return [...items].sort()
    if (items.every((item) => item && typeof item === "object" && "name" in item && typeof item.name === "string")) {
      return [...items].sort((a: any, b: any) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    }
    return items
  }
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalise(item)]))
  return value
}

const ABSENT = Symbol("absent")

interface Difference {
  path: string
  hamur: unknown
  reference: unknown
}

function isNamed(value: unknown): value is { name: string }[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => item && typeof item === "object" && typeof item.name === "string")
  )
}

function diff(hamur: unknown, reference: unknown, path = ""): Difference[] {
  if (isNamed(hamur) || isNamed(reference)) {
    const l = new Map(((hamur as { name: string }[] | undefined) ?? []).map((item) => [item.name, item]))
    const r = new Map(((reference as { name: string }[] | undefined) ?? []).map((item) => [item.name, item]))
    return [...new Set([...l.keys(), ...r.keys()])].flatMap((name) => {
      const at = `${path}[${name}]`
      if (!r.has(name)) return [{ path: at, hamur: l.get(name), reference: ABSENT }]
      if (!l.has(name)) return [{ path: at, hamur: ABSENT, reference: r.get(name) }]
      return diff(l.get(name), r.get(name), at)
    })
  }
  if (Array.isArray(hamur) && Array.isArray(reference) && hamur.length === reference.length) {
    return hamur.flatMap((item, index) => diff(item, reference[index], `${path}[${index}]`))
  }
  if (
    hamur &&
    reference &&
    typeof hamur === "object" &&
    typeof reference === "object" &&
    !Array.isArray(hamur) &&
    !Array.isArray(reference)
  ) {
    const keys = new Set([...Object.keys(hamur), ...Object.keys(reference)])
    return [...keys].flatMap((key) => diff((hamur as any)[key], (reference as any)[key], `${path}.${key}`))
  }
  return JSON.stringify(hamur) === JSON.stringify(reference) ? [] : [{ path, hamur, reference }]
}

interface Rule {
  name: string
  reason: string
  matches(difference: Difference): boolean
}

const BUILT_IN_SCALARS = /^\.__schema\.types\[(Int|Float|String|Boolean|ID)\]$/

// graphql-js 17 follows a later draft than the September 2026 edition; where it differs, the edition wins.
const specWins: Rule[] = [
  {
    name: "introspection types have no descriptions",
    reason: "4.1: description is an optional field and the edition's introspection schema defines none",
    matches: (d) =>
      /\[__\w+\]/.test(d.path) &&
      d.path.endsWith(".description") &&
      d.hamur === null &&
      typeof d.reference === "string",
  },
  {
    name: "no FRAGMENT_VARIABLE_DEFINITION location",
    reason: "4.1: __DirectiveLocation lists 20 locations in the edition, not FRAGMENT_VARIABLE_DEFINITION",
    matches: (d) =>
      d.path.endsWith(".types[__DirectiveLocation].enumValues[FRAGMENT_VARIABLE_DEFINITION]") && d.hamur === ABSENT,
  },
  {
    name: "defaultValue spacing",
    reason: "4.1: defaultValue is a GraphQL-language encoding of the value; the edition does not fix whitespace",
    matches: (d) =>
      d.path.endsWith(".defaultValue") &&
      typeof d.hamur === "string" &&
      typeof d.reference === "string" &&
      d.hamur.replace(/\s+/g, "") === d.reference.replace(/\s+/g, ""),
  },
]

// Differences that were bugs in Hamur and are fixed; each is asserted to stay absent below.
const fixed: Rule[] = [
  {
    name: "unreferenced built-in scalars are listed",
    reason: "3.5.1: a built-in scalar that no field, argument or input field uses must not be in __Schema.types",
    matches: (d) => BUILT_IN_SCALARS.test(d.path) && d.reference === ABSENT,
  },
  {
    name: "@deprecated(reason:) has type String instead of String!",
    reason: '3.13.3: directive @deprecated(reason: String! = "No longer supported")',
    matches: (d) => d.path.startsWith(".__schema.directives[deprecated].args[reason].type"),
  },
]

const cases: Record<string, string> = {
  "the September 2026 fixture schema": edition.schema,
  "oneOf input": `
type Query { find(by: Lookup!): String }
input Lookup @oneOf { id: ID name: String }
`,
  "deprecated arguments and input fields": `
type Query { f(a: Int, b: Int @deprecated(reason: "Use a."), c: String = "x" @deprecated): Int }
input In { x: Int y: Int @deprecated(reason: "Use x.") z: [Int!] = [1] @deprecated }
type Mutation { g(i: In): Int }
`,
  "deprecated directives and DIRECTIVE_DEFINITION": `
directive @old @deprecated(reason: "Use @new.") on FIELD_DEFINITION | DIRECTIVE_DEFINITION
directive @new(x: Int) @deprecated on DIRECTIVE_DEFINITION
directive @plain on FIELD_DEFINITION
extend directive @plain @deprecated(reason: "Gone.")
type Query { f: Int @old @plain }
`,
  "a custom scalar with specifiedBy": `
scalar Url @specifiedBy(url: "https://url.spec.whatwg.org/")
scalar Other
type Query { u: Url o: Other }
`,
  "interfaces implementing interfaces": `
interface A { id: ID! }
interface B implements A { id: ID! name: String }
interface C implements B & A { id: ID! name: String extra: Int }
type T implements C & B & A { id: ID! name: String extra: Int }
type Query { c: C list: [A!] }
`,
}

async function differences(sdl: string): Promise<Difference[]> {
  const reference = await graphql({ schema: buildReference(sdl), source: query })
  const ours = await hamurRunner(sdl)()
  expect(reference.errors).toBeUndefined()
  expect(ours.errors).toBeUndefined()
  return diff(normalise(ours.data), normalise(reference.data))
}

const describe_ = (d: Difference) =>
  `${d.path}: hamur=${d.hamur === ABSENT ? "absent" : JSON.stringify(d.hamur)} graphql-js=${d.reference === ABSENT ? "absent" : JSON.stringify(d.reference)}`

describe(`GraphQL ${GRAPHQL_SPEC_EDITION} introspection against graphql-js ${versionInfo.major}.${versionInfo.minor}.${versionInfo.patch}`, () => {
  const used = new Set<string>()

  for (const [name, sdl] of Object.entries(cases)) {
    test(`${name}: no difference besides the listed spec exceptions`, async () => {
      const found = await differences(sdl)
      const unexplained = found.filter((difference) => {
        const rule = specWins.find((candidate) => candidate.matches(difference))
        if (rule) used.add(rule.name)
        return !rule
      })
      expect(unexplained.map(describe_)).toEqual([])
    })
  }

  test("__type answers like graphql-js for a referenced and an unreferenced built-in scalar and a user type", async () => {
    const sdl = `
type Query { a(x: Int): User }
type User { id: ID! name: String }
`
    const run = hamurRunner(sdl)
    for (const name of ["Int", "Float", "String", "User", "Missing"]) {
      const document = `{ __type(name: "${name}") { kind name description fields { name type { kind name ofType { kind name } } } } }`
      const reference = await graphql({ schema: buildReference(sdl), source: document })
      const ours = await run(document)
      expect(ours.errors).toBeUndefined()
      expect(diff(normalise(ours.data), normalise(reference.data)).map(describe_)).toEqual([])
    }
    expect((await run('{ __type(name: "Float") { name } }')).data).toEqual({ __type: null })
  })

  test("an unreferenced built-in scalar is an unknown variable type, as in graphql-js", async () => {
    const sdl = "type Query { a(x: Int): Int }"
    const document = "query($v: Float) { a(x: 1) }"
    const reference = await graphql({ schema: buildReference(sdl), source: document })
    const ours = await hamurRunner(sdl)(document)
    expect(reference.errors?.some((error) => error.message === 'Unknown type "Float".')).toBe(true)
    expect(ours.errors?.some((error: { message: string }) => error.message === 'Unknown type "Float".')).toBe(true)
  })

  test("every spec exception still applies to at least one case", async () => {
    for (const sdl of Object.values(cases)) {
      for (const difference of await differences(sdl)) {
        for (const rule of specWins) if (rule.matches(difference)) used.add(rule.name)
      }
    }
    expect(specWins.filter((rule) => !used.has(rule.name)).map((rule) => rule.name)).toEqual([])
  })

  for (const bug of fixed) {
    test(`fixed: ${bug.name} (${bug.reason})`, async () => {
      const found: string[] = []
      for (const [name, sdl] of Object.entries(cases)) {
        for (const difference of await differences(sdl))
          if (bug.matches(difference)) found.push(`${name}: ${describe_(difference)}`)
      }
      expect(found).toEqual([])
    })
  }
})
