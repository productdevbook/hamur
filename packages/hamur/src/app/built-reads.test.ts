import { expect, test } from "bun:test"
import type { ReadRecord } from "../shared/page-reads.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import { ownReads, searchAt, type BuiltPage } from "./built-reads.ts"
import type { DataResult } from "./data.ts"
import type { LayoutLoader, LazyRoute, PageModule } from "./routes.ts"

const LIST: ReadRecord = { h: "list", i: { page: { "~s": "page" } } }
const POST: ReadRecord = { h: "post", i: { id: { "~p": "id" } } }

const schema = (validate: (query: Record<string, unknown>) => StandardSchemaV1.Result<unknown>): StandardSchemaV1 => ({
  "~standard": { version: 1, vendor: "test", validate: (value) => validate(value as Record<string, unknown>) },
})

function pageAt(
  url: string,
  options: {
    reads?: Record<string, ReadRecord>
    query?: string
    search?: PageModule["search"]
    failing?: boolean
  } = {},
): BuiltPage {
  const route: LazyRoute = {
    name: "posts-id",
    path: "/posts/:id",
    children: [],
    component: async () => ({ default: "post" }),
    reads: options.reads ?? { list: LIST, post: POST },
  }
  const layout: LayoutLoader = Object.assign(async () => ({ default: "layout" }), {
    reads: { lang: { h: "lang", i: { lang: { "~s": "lang" } } } },
  })
  return {
    url: new URL(url, "http://localhost"),
    query: options.query ?? "",
    match: { chain: [route], params: { id: "1" }, path: "/posts/1" },
    layout: "default",
    layouts: { default: layout },
    modulesOf: async () => {
      if (options.failing) throw new Error("offline")
      return [{ default: "post", ...(options.search ? { search: options.search } : {}) }]
    },
  }
}

const written = (): Record<string, Record<string, unknown>> => ({
  "layout:default": { lang: "en" },
  "posts-id": { list: "first page", post: "one" },
})
const file = (): DataResult => ({ type: "data", data: {}, reads: written() })
const kept = async (page: BuiltPage) => {
  const own = await ownReads(file(), page)
  return own.type === "data" ? own.reads : undefined
}

test("a value whose input the query of the URL changes is left out of the file, the others stay", async () => {
  expect(await kept(pageAt("/posts/1?page=2"))).toEqual({
    "layout:default": { lang: "en" },
    "posts-id": { post: "one" },
  })
  expect(await kept(pageAt("/posts/1?lang=de"))).toEqual({
    "layout:default": {},
    "posts-id": { list: "first page", post: "one" },
  })
})

test("a query no read takes, and the query the file was rendered for, change nothing", async () => {
  expect(await kept(pageAt("/posts/1?utm=x"))).toEqual(written())
  const page = pageAt("/posts/1?page=2", { query: "page=2" })
  const given = file()
  expect(await ownReads(given, page)).toBe(given)
  expect(await kept(pageAt("/posts/1?utm=x&page=2", { query: "page=2" }))).toEqual(written())
})

test("a schema that gives the same value for both queries keeps the value", async () => {
  const search = schema(({ page }) => ({ value: { page: Number(page ?? 1) } }))
  expect(await kept(pageAt("/posts/1?page=1", { search }))).toHaveProperty(["posts-id", "list"])
  expect(await kept(pageAt("/posts/1?page=2", { search }))).not.toHaveProperty(["posts-id", "list"])
})

test("a value of a function of app/ is left out only when its own input changes, like a handler's", async () => {
  const reads = { list: { code: true, i: LIST.i! } as ReadRecord, post: { code: true } as ReadRecord }
  expect((await kept(pageAt("/posts/1?page=2", { reads })))!["posts-id"]).toEqual({ post: "one" })
})

test("the values of the page go together where the page's code did not load", async () => {
  expect(await kept(pageAt("/posts/1?page=2", { failing: true }))).not.toHaveProperty("posts-id")
})

test("the search of a page at another query is what its schemas give, and empty when they refuse it", async () => {
  const page = pageAt("/posts/1?page=2", {
    search: schema(({ page }) =>
      page === undefined ? { issues: [{ message: "page is missing" }] } : { value: { page: Number(page) } },
    ),
  })
  expect(await searchAt(page.url, "page=3", page.match, page.modulesOf)).toEqual({ page: 3 })
  expect(await searchAt(page.url, "", page.match, page.modulesOf)).toEqual({})
})
