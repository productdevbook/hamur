import { afterEach, expect, test } from "bun:test"
import { postsSearch, schemaOf } from "../../../../tests/utils/search.ts"
import type { ResolvedRoute } from "../adapter/types.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { createRouterApi } from "./router-api.ts"
import { resolveSearch } from "./routes.ts"
import { defaultSearchCodec, defineSearchCodec, setSearchCodec } from "./search-codec.ts"
import { encodeSearch, retainTarget, searchTarget, trimSearch, trimSearchSync } from "./search-query.ts"

afterEach(() => setSearchCodec(undefined))

function typedSchema(properties: Record<string, unknown>): StandardSchemaV1 {
  return {
    "~standard": {
      version: 1,
      vendor: "test",
      validate: (input: unknown) => ({ value: input }),
      jsonSchema: { input: () => ({ type: "object", properties }), output: () => ({}) },
    },
  } as never
}

const filters = typedSchema({
  tags: { type: "array" },
  range: { type: "object" },
  page: { type: "number" },
  open: { type: "boolean" },
  q: { type: "string" },
})

function routeOf(fullPath: string, extra: Partial<ResolvedRoute> = {}): ResolvedRoute {
  const search = fullPath.includes("?") ? fullPath.slice(fullPath.indexOf("?") + 1) : ""
  return {
    name: "list",
    path: "/list",
    fullPath,
    params: {},
    query: Object.fromEntries(new URLSearchParams(search)),
    search: {},
    hash: "",
    meta: {},
    matched: [],
    ...extra,
  }
}

test("an array and an object round-trip through the default codec when the schema types them", () => {
  const codec = defaultSearchCodec([filters])
  const value = { tags: ["a", "b"], range: { min: 1 }, page: 2, open: false, q: "2" }
  const text = codec.stringify(value)
  expect(new URLSearchParams(text).get("tags")).toBe('["a","b"]')
  expect(new URLSearchParams(text).get("range")).toBe('{"min":1}')
  expect(codec.parse(text)).toEqual(value)
})

test("a string-typed key and a schema without jsonSchema leave every value a string", () => {
  const text = new URLSearchParams({ page: "2", open: "true", range: '{"min":1}', tags: '["a"]' }).toString()
  expect(defaultSearchCodec([postsSearch]).parse(text)).toEqual({
    page: "2",
    open: "true",
    range: '{"min":1}',
    tags: '["a"]',
  })
  expect(defaultSearchCodec([filters]).parse("q=2")).toEqual({ q: "2" })
  expect(defaultSearchCodec().parse("page=2&tags=a&tags=b")).toEqual({ page: "2", tags: ["a", "b"] })
})

test("a typed value that is not JSON stays as it is, and a lone array item is wrapped", () => {
  const codec = defaultSearchCodec([filters])
  expect(codec.parse("page=abc&tags=a")).toEqual({ page: "abc", tags: ["a"] })
  expect(codec.parse("tags=a&tags=b")).toEqual({ tags: ["a", "b"] })
})

test("without schemas an object is JSON and an array of strings is repeated keys", () => {
  expect(defaultSearchCodec().stringify({ tags: ["a", "b"], range: { min: 1 }, gone: undefined })).toBe(
    "tags=a&tags=b&range=%7B%22min%22%3A1%7D",
  )
})

test("resolveSearch parses typed keys before the schema validates", async () => {
  const seen: unknown[] = []
  const spy = schemaOf((input) => (seen.push(input), { value: { ...input } }))
  Object.assign(spy["~standard"], {
    jsonSchema: (filters as never as { "~standard": { jsonSchema: unknown } })["~standard"].jsonSchema,
  })
  const route = routeOf("/list?tags=%5B%22a%22%2C%22b%22%5D&range=%7B%22min%22%3A1%7D&page=2")
  const resolved = await resolveSearch(route, [{ search: spy as never }])
  expect(resolved.search).toEqual({ tags: ["a", "b"], range: { min: 1 }, page: 2 })
  expect(resolved.query.page).toBe("2")
})

test("the typed trim writes JSON for an array key and drops a default", () => {
  const withDefault = typedSchema({ tags: { type: "array" }, page: { type: "number" } })
  Object.assign(withDefault["~standard"], {
    validate: (input: Record<string, unknown>) => ({ value: { page: input.page ?? 1, tags: input.tags ?? [] } }),
  })
  expect(trimSearchSync([withDefault], { tags: ["a"], page: 1 })).toBe("tags=%5B%22a%22%5D")
})

test("a custom codec reads the search for the server, trims and writes Link targets through stringify", async () => {
  const calls: string[] = []
  setSearchCodec(
    defineSearchCodec({
      parse: (search) => (
        calls.push(`parse:${search}`),
        search
          ? (JSON.parse(decodeURIComponent(new URLSearchParams(search).get("q") ?? "{}")) as Record<string, unknown>)
          : {}
      ),
      stringify: (value) => (Object.keys(value).length ? `q=${encodeURIComponent(JSON.stringify(value))}` : ""),
    }),
  )
  const seen: unknown[] = []
  const spy = schemaOf(
    (input) => (
      seen.push(input),
      { value: { page: Number(input.page ?? 1), ...(input.tab ? { tab: input.tab } : {}) } }
    ),
  )
  const q = encodeURIComponent(JSON.stringify({ page: 4, tab: "a" }))
  const resolved = await resolveSearch(routeOf(`/list?q=${q}`), [{ search: spy as never }])
  expect(seen).toEqual([{ page: 4, tab: "a" }])
  expect(resolved.search).toEqual({ page: 4, tab: "a" })

  expect((await resolveSearch(routeOf(`/list?q=${q}`), [])).search).toEqual({ page: 4, tab: "a" })

  const trimmed = `q=${encodeURIComponent(JSON.stringify({ tab: "a" }))}`
  expect(trimSearchSync([spy], { page: 1, tab: "a" })).toBe(trimmed)
  expect(await trimSearch([spy], { page: 1, tab: "a" })).toBe(trimmed)

  const target = searchTarget("/list", routeOf(`/list?q=${q}`, { search: { page: 4, tab: "a" } }), ((prev: {
    page: number
  }) => ({ ...prev, page: 5 })) as never)
  expect(target).toBe(`/list?q=${encodeURIComponent(JSON.stringify({ page: 5, tab: "a" }))}`)
})

test("searchRetain carries the key of the page on screen to a link that does not set it", () => {
  const route = routeOf("/list?view=grid&x=1", {
    matched: [{ name: "list", path: "/list", meta: {}, searchRetain: ["view", "absent"] }],
  })
  expect(retainTarget("/list/a", route)).toBe("/list/a?view=grid")
  expect(retainTarget("/list/a?x=2#top", route)).toBe("/list/a?x=2&view=grid#top")
  expect(retainTarget({ name: "list-id", params: { id: "a" } } as never, route)).toEqual({
    name: "list-id",
    params: { id: "a" },
    query: { view: "grid" },
  })
  expect(searchTarget("/list/a", route)).toBe("/list/a?view=grid")
})

test("a target that sets the retained key wins; other targets are never rewritten", () => {
  const route = routeOf("/list?view=grid", {
    matched: [{ name: "list", path: "/list", meta: {}, searchRetain: ["view"] }],
  })
  expect(retainTarget("/list/a?view=table", route)).toBe("/list/a?view=table")
  expect(retainTarget({ name: "list-id", query: { view: "table" } } as never, route)).toEqual({
    name: "list-id",
    query: { view: "table" },
  })
  expect(retainTarget("https://example.com/a", route)).toBe("https://example.com/a")
  expect(retainTarget("//example.com/a", route)).toBe("//example.com/a")
  expect(retainTarget("#top", route)).toBe("#top")
  expect(retainTarget("/list/a", routeOf("/list", { matched: route.matched }))).toBe("/list/a")
  expect(retainTarget("/list/a", routeOf("/list?view=grid"))).toBe("/list/a")
})

test("number, boolean and string array items revive from the flat form a Link writes", () => {
  const items = typedSchema({
    ids: { type: "array", items: { type: "number" } },
    flags: { type: "array", items: { type: "boolean" } },
    tags: { type: "array", items: { type: "string" } },
  })
  const codec = defaultSearchCodec([items])
  const flat = (value: Record<string, unknown>) => encodeSearch(value)
  expect(codec.parse(flat({ ids: [1, 2] }))).toEqual({ ids: [1, 2] })
  expect(codec.parse(flat({ ids: [5] }))).toEqual({ ids: [5] })
  expect(codec.parse(flat({ flags: [true, false] }))).toEqual({ flags: [true, false] })
  expect(codec.parse(codec.stringify({ ids: [1, 2], flags: [true] }))).toEqual({ ids: [1, 2], flags: [true] })
  expect(codec.parse("ids=%5B1%2C2%5D")).toEqual({ ids: [1, 2] })
  expect(codec.parse(flat({ tags: ["[1]"] }))).toEqual({ tags: ["[1]"] })
  expect(codec.parse(flat({ tags: ["1", "2"] }))).toEqual({ tags: ["1", "2"] })
  expect(codec.parse(codec.stringify({ tags: ["a", "b"] }))).toEqual({ tags: ["a", "b"] })
})

test("an updater keeps the retained keys it does not set and lets one it sets win", () => {
  const route = routeOf("/list?view=grid&page=1", {
    search: { view: "grid", page: 1 },
    matched: [{ name: "list", path: "/list", meta: {}, searchRetain: ["view"] }],
  })
  const written = (to: string) => new URLSearchParams(to.split("?")[1])
  expect(written(searchTarget("/list", route, (() => ({ page: 2 })) as never) as string).toString()).toBe(
    "view=grid&page=2",
  )
  expect(
    written(searchTarget("/list", route, (() => ({ page: 2, view: "table" })) as never) as string).toString(),
  ).toBe("page=2&view=table")
})

test("navigate({ query }) keeps the retained keys the updater does not set", async () => {
  const route = routeOf("/list?view=grid&page=1", {
    search: { view: "grid", page: 1 },
    matched: [{ name: "list", path: "/list", meta: {}, searchRetain: ["view"] }],
  })
  const sent: unknown[] = []
  const router = createRouterApi({
    navigator: { currentRoute: route, navigate: async (to: unknown) => void sent.push(to) } as never,
    baseURL: "/",
  })
  await router.navigate({ query: () => ({ page: 2 }) })
  expect(sent).toEqual(["/list?view=grid&page=2"])
})

test("retention under a custom codec keeps the flat params of the target that the codec does not read", () => {
  const encode = (value: Record<string, unknown>) =>
    Object.keys(value).length ? `q=${encodeURIComponent(JSON.stringify(value))}` : ""
  setSearchCodec(
    defineSearchCodec({
      parse: (search) => JSON.parse(decodeURIComponent(new URLSearchParams(search).get("q") ?? "{}")),
      stringify: encode,
    }),
  )
  const route = routeOf(`/list?${encode({ view: "grid" })}`, {
    matched: [{ name: "list", path: "/list", meta: {}, searchRetain: ["view"] }],
  })
  const to = retainTarget("/list/a?utm_source=x#top", route) as string
  const params = new URLSearchParams(to.slice(to.indexOf("?") + 1, to.indexOf("#")))
  expect(params.get("utm_source")).toBe("x")
  expect(JSON.parse(params.get("q")!)).toEqual({ view: "grid" })
  expect(to.endsWith("#top")).toBe(true)
})

test("a custom parse that throws is an invalid search for resolveSearch and an empty one for links", async () => {
  setSearchCodec(
    defineSearchCodec({
      parse: () => {
        throw new Error("bad q")
      },
      stringify: () => "",
    }),
  )
  const route = routeOf("/list?q=garbage", {
    matched: [{ name: "list", path: "/list", meta: {}, searchRetain: ["view"] }],
  })
  const failure = await resolveSearch(route, [{}]).catch((error) => error)
  expect(failure).toMatchObject({
    status: 400,
    message: "Invalid search params",
    data: { issues: [{ path: "", message: "bad q" }] },
  })
  expect(await resolveSearch(route, [{ search: postsSearch }]).catch((error) => error)).toMatchObject({ status: 400 })
  expect(retainTarget("/list/a", route)).toBe("/list/a")
  expect(retainTarget("/list/a?q=x", route)).toBe("/list/a?q=x")
  expect(searchTarget("/list", route, (() => ({ page: 2 })) as never)).toBe("/list")
})
