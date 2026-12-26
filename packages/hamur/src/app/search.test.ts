import { expect, test } from "bun:test"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { postsSearch, schemaOf, type Query } from "../../../../tests/utils/search.ts"
import { isHamurError } from "./error.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { boundaryCatch, toResolvedRoute, resolveSearch, type LazyRoute, type PageModule } from "./routes.ts"

async function resolve(path: string, modules: PageModule[], boundary = false) {
  const url = new URL(`http://localhost${path}`)
  const chain: LazyRoute[] = modules.map((_, index) => ({
    name: `r${index}`,
    path: "/p",
    children: [],
    component: async () => ({}),
  }))
  const match = { chain, params: {}, path: url.pathname }
  if (boundary) chain.at(-1)!.notFound = async () => ({ default: "missing" })
  return resolveSearch(toResolvedRoute(url, match, modules), modules, boundaryCatch(chain))
}

const page = (module: Partial<PageModule>): PageModule => ({ default: "x", ...module })

async function failure(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error as Error & { status?: number; data?: unknown }
  }
  throw new Error("expected a rejection")
}

test("a chain without a search schema has search equal to query, the same object", async () => {
  const route = await resolve("/p?a=1&a=2&b=3", [page({}), page({ meta: { layout: "x" } })])
  expect(route.search).toBe(route.query)
  expect(route.search).toEqual({ a: ["1", "2"], b: "3" })
})

test("the schema's output is route.search with defaults filled and coercion applied; query keeps the strings", async () => {
  const route = await resolve("/p?page=3&tab=a&other=1", [page({ search: postsSearch })])
  expect(route.search).toEqual({ page: 3, tab: "a" })
  expect(route.query).toEqual({ page: "3", tab: "a", other: "1" })
  expect((await resolve("/p", [page({ search: postsSearch })])).search).toEqual({ page: 1 })
})

test("an invalid query throws a 400 HamurError with the exact message and the issues as path and message", async () => {
  const error = await failure(resolve("/p?page=abc", [page({ search: postsSearch })]))
  expect(isHamurError(error)).toBe(true)
  expect(error.status).toBe(400)
  expect(error.message).toBe("Invalid search params")
  expect(error.data).toEqual({ issues: [{ path: "page", message: "Expected a positive integer" }] })
})

test("an issue path of several segments is joined with dots, a missing path is the empty string", async () => {
  const schema = schemaOf(() => ({ issues: [{ message: "a", path: ["filter", 0, "id"] }, { message: "b" }] }))
  const error = await failure(resolve("/p", [page({ search: schema })]))
  expect(error.data).toEqual({
    issues: [
      { path: "filter.0.id", message: "a" },
      { path: "", message: "b" },
    ],
  })
})

test("searchError: strip drops the top-level keys the issues name and validates again", async () => {
  const route = await resolve("/p?page=abc&tab=x", [page({ search: postsSearch, meta: { searchError: "strip" } })])
  expect(route.search).toEqual({ page: 1, tab: "x" })
})

test("searchError: strip fails as error when the second validation still fails", async () => {
  const required = schemaOf((input) =>
    "id" in input ? { value: { id: input.id } } : { issues: [{ message: "id is required", path: ["id"] }] },
  )
  const error = await failure(
    resolve("/p?id=1", [
      page({ search: schemaOf(() => ({ issues: [{ message: "no", path: ["id"] }] })), meta: { searchError: "strip" } }),
    ]),
  )
  expect(error.status).toBe(400)
  expect(error.message).toBe("Invalid search params")
  const stripped = await failure(resolve("/p?x=1", [page({ search: required, meta: { searchError: "strip" } })]))
  expect(stripped.data).toEqual({ issues: [{ path: "id", message: "id is required" }] })
})

test("the innermost searchError of the chain wins", async () => {
  const outer = page({ search: postsSearch, meta: { searchError: "error" } })
  const inner = page({ meta: { searchError: "strip" } })
  expect((await resolve("/p?page=abc", [outer, inner])).search).toEqual({ page: 1 })
  expect(
    (
      await failure(
        resolve("/p?page=abc", [
          page({ search: postsSearch, meta: { searchError: "strip" } }),
          page({ meta: { searchError: "error" } }),
        ]),
      )
    ).status,
  ).toBe(400)
})

test("the chain's schemas run parent first and their outputs are merged, the child's over the parent's", async () => {
  const seen: string[] = []
  const parent = schemaOf((input) => (seen.push("parent"), { value: { page: Number(input.page ?? 1), who: "parent" } }))
  const child = schemaOf((input) => (seen.push("child"), { value: { tab: String(input.tab ?? "all"), who: "child" } }))
  const route = await resolve("/p?page=2", [page({ search: parent }), page({}), page({ search: child })])
  expect(seen).toEqual(["parent", "child"])
  expect(route.search).toEqual({ page: 2, tab: "all", who: "child" })
})

test("a failing parent schema stops the chain before the child runs", async () => {
  let ran = false
  const child = schemaOf(() => ((ran = true), { value: {} }))
  const error = await failure(resolve("/p?page=0", [page({ search: postsSearch }), page({ search: child })]))
  expect(error.status).toBe(400)
  expect(ran).toBe(false)
})

test("an async validate is awaited", async () => {
  const route = await resolve("/p?page=4", [
    page({ search: schemaOf(async (input) => ({ value: { page: Number(input.page) } })) }),
  ])
  expect(route.search).toEqual({ page: 4 })
})

test("repeated keys reach the schema as an array and a single key as a string", async () => {
  const seen: unknown[] = []
  const schema = schemaOf(
    (input) => (seen.push(input.tag, input.one), { value: { tags: ([] as string[]).concat(input.tag ?? []) } }),
  )
  const route = await resolve("/p?tag=a&tag=b&tag=c&one=1", [page({ search: schema })])
  expect(seen).toEqual([["a", "b", "c"], "1"])
  expect(route.search).toEqual({ tags: ["a", "b", "c"] })
  const array = await failure(resolve("/p?tab=a&tab=b", [page({ search: postsSearch })]))
  expect(array.data).toEqual({ issues: [{ path: "tab", message: "Expected a string" }] })
})

test("__proto__ and constructor in the query and in the output are plain data and pollute nothing", async () => {
  const passthrough = schemaOf((input) => {
    const value: Record<string, unknown> = {}
    for (const key of Object.keys(input))
      Object.defineProperty(value, key, { value: input[key], enumerable: true, writable: true, configurable: true })
    return { value }
  })
  const route = await resolve("/p?__proto__=1&constructor=2&toString=3&polluted=yes", [page({ search: passthrough })])
  expect(Object.keys(route.search)).toEqual(["__proto__", "constructor", "toString", "polluted"])
  expect(Object.getOwnPropertyDescriptor(route.search, "__proto__")?.value).toBe("1")
  expect(Object.getPrototypeOf(route.search)).toBe(Object.prototype)
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  expect(({} as Record<string, unknown>).constructor).toBe(Object)

  const merged = await resolve("/p?__proto__=1", [
    page({ search: passthrough }),
    page({
      search: schemaOf(() => ({
        value: JSON.parse('{"__proto__":{"polluted":true},"constructor":"c"}') as Record<string, unknown>,
      })),
    }),
  ])
  expect(Object.getPrototypeOf(merged.search)).toBe(Object.prototype)
  expect(Object.getOwnPropertyDescriptor(merged.search, "__proto__")?.value).toEqual({ polluted: true })
  expect(merged.search.polluted).toBeUndefined()
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
})

test("strip keeps __proto__ and constructor keys as plain data when it rebuilds the input", async () => {
  const seen: Query[] = []
  const schema = schemaOf((input) => {
    seen.push(input)
    return "bad" in input ? { issues: [{ message: "bad", path: ["bad"] }] } : { value: { ...input } }
  })
  const route = await resolve("/p?bad=1&__proto__=x&constructor=y", [
    page({ search: schema, meta: { searchError: "strip" } }),
  ])
  expect(Object.keys(seen[1]!)).toEqual(["__proto__", "constructor"])
  expect(Object.getPrototypeOf(seen[1])).toBe(Object.prototype)
  expect(Object.keys(route.search)).toEqual(["__proto__", "constructor"])
  expect(({} as Record<string, unknown>).x).toBeUndefined()
})

test("an export search that is not a Standard Schema is a plain error naming the page", async () => {
  const module = page({ search: {} as StandardSchemaV1 })
  const error = await failure(resolve("/p", [module]))
  expect(isHamurError(error)).toBe(false)
  expect(error.message).toBe(
    diagnostic(
      "HAMUR_E3061",
      "The page module has the export search, which is not a Standard Schema: ~standard.validate must be a function",
    ),
  )
})

test("a schema whose output is not an object is a plain error", async () => {
  const error = await failure(
    resolve("/p", [page({ search: schemaOf(() => ({ value: 3 })) as unknown as StandardSchemaV1 })]),
  )
  expect(error.message).toBe(diagnostic("HAMUR_E3062", "The search schema of the page module must output an object"))
})

test("a validator that throws propagates as it is", async () => {
  const error = await failure(
    resolve("/p", [
      page({
        search: schemaOf(() => {
          throw new TypeError("boom")
        }),
      }),
    ]),
  )
  expect(error.message).toBe("boom")
})

test("a child refusing its params still gives parent reads their validated search", async () => {
  const child = page({
    meta: { validate: () => false },
    search: schemaOf(() => {
      throw new Error("child ran")
    }),
  })
  expect((await resolve("/p?page=2", [page({ search: postsSearch }), child], true)).search).toEqual({ page: 2 })
})
