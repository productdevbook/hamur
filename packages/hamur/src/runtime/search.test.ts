import { expect, test } from "bun:test"
import { fromSearch, readsOf } from "../../../../tests/utils/server-reads.ts"
import { postsSearch, schemaOf } from "../../../../tests/utils/search.ts"
import { redirect } from "../app/redirect.ts"
import type { PageModule } from "../app/routes.ts"
import { parse } from "../shared/serialize.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"

const adapter = {
  render: async (ctx: { route: { search: unknown } }) => ({ body: `<p>${JSON.stringify(ctx.route.search)}</p>` }),
}
const errorPage = () => "error"

const page = (
  name: string,
  path: string,
  module: Partial<PageModule> = {},
  reads?: Parameters<typeof readsOf>[0],
): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name, ...module }),
  ...(reads ? readsOf(reads) : {}),
})

/** A read whose input is `keys` of the page's search. */
const searchRead = (keys: string[], fn: (input: Record<string, unknown>) => unknown = (input) => input) => ({
  fn,
  input: Object.fromEntries(keys.map((key) => [key, fromSearch(key)])),
})

const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as {
    reads?: Record<string, any>
    error?: { status: number; message: string; data?: unknown }
  }

function make(routes: LazyRoute[]) {
  const handler = createAppHandler({ routes, adapter, rootId: "r", errorPage, dev: false } as Parameters<
    typeof createAppHandler
  >[0])
  return {
    document: (path: string) =>
      handler.fetch(new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })),
  }
}

const posts = (reads: Parameters<typeof readsOf>[0]) => page("posts", "/posts", { search: postsSearch }, reads)

test("the document gets the validated search with defaults filled, and a read's input takes its values from it", async () => {
  const seen: unknown[] = []
  const { document } = make([
    posts({ page: searchRead(["page", "tab", "junk"], (input) => (seen.push(input), input.page)) }),
  ])
  const response = await document("/posts?page=3&tab=a&junk=1")
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).toContain('<p>{"page":3,"tab":"a"}</p>')
  expect(payloadOf(html).reads).toEqual({ posts: { page: 3 } })
  expect(seen).toEqual([{ page: 3, tab: "a" }])
  expect(await (await document("/posts")).text()).toContain('<p>{"page":1}</p>')
  expect(seen.slice(1)).toEqual([{ page: 1 }])
})

test("an invalid query on the document is a 400 error page with the exact message and the issues, shown in production", async () => {
  let ran = false
  const { document } = make([posts({ list: () => (ran = true) })])
  const response = await document("/posts?page=abc")
  expect(response.status).toBe(400)
  const html = await response.text()
  expect(payloadOf(html).error).toMatchObject({
    status: 400,
    message: "Invalid search params",
    data: { issues: [{ path: "page", message: "Expected a positive integer" }] },
  })
  expect(ran).toBe(false)
})

test("searchError: strip answers with the stripped query on the document", async () => {
  const stripping = page(
    "posts",
    "/posts",
    { search: postsSearch, meta: { searchError: "strip" } },
    { found: searchRead(["page", "tab"]) },
  )
  const { document } = make([stripping])
  const response = await document("/posts?page=abc&tab=x")
  expect(response.status).toBe(200)
  expect(payloadOf(await response.text()).reads).toEqual({ posts: { found: { page: 1, tab: "x" } } })
})

test("validation runs before route middleware: an invalid query is a 400 even when middleware would redirect", async () => {
  const guarded = page("posts", "/posts", { search: postsSearch, meta: { middleware: [() => redirect("/login")] } })
  const { document } = make([guarded])
  expect((await document("/posts?page=abc")).status).toBe(400)
  expect((await document("/posts?page=2")).status).toBe(302)
})

test("middleware sees the validated search as to.search", async () => {
  const seen: unknown[] = []
  const guarded = page("posts", "/posts", {
    search: postsSearch,
    meta: { middleware: [(to) => void seen.push(to.search)] },
  })
  const { document } = make([guarded])
  await document("/posts?page=7")
  expect(seen).toEqual([{ page: 7 }])
})

test("a nested chain validates parent first and reads of both take the merged search", async () => {
  const parent = page(
    "shop",
    "/shop",
    { search: schemaOf((input) => ({ value: { currency: String(input.currency ?? "usd") } })) },
    { parent: searchRead(["currency", "page"]) },
  )
  const child = page("shop-items", "/shop/items", { search: postsSearch }, { child: searchRead(["currency", "page"]) })
  const { document } = make([{ ...parent, children: [child] }])
  expect(payloadOf(await (await document("/shop/items?page=2&currency=eur")).text()).reads).toEqual({
    shop: { parent: { currency: "eur", page: 2 } },
    "shop-items": { child: { currency: "eur", page: 2 } },
  })
})

test("keys named __proto__ and constructor and repeated keys do not pollute and reach the schema as plain data", async () => {
  const seen: unknown[] = []
  const schema = schemaOf((input) => {
    seen.push(Object.keys(input), input.tag)
    return { value: { tag: input.tag } }
  })
  const { document } = make([page("p", "/p", { search: schema }, { found: searchRead(["tag"]) })])
  const response = await document("/p?__proto__[polluted]=1&__proto__=x&constructor=y&constructor=z&tag=a&tag=b")
  expect(response.status).toBe(200)
  expect(seen[0]).toEqual(["__proto__[polluted]", "__proto__", "constructor", "tag"])
  expect(seen[1]).toEqual(["a", "b"])
  expect(payloadOf(await (await document("/p?tag=a&tag=b")).text()).reads).toEqual({
    p: { found: { tag: ["a", "b"] } },
  })
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  expect(Object.getPrototypeOf({} as Record<string, unknown>)).toBe(Object.prototype)
})

test("a page without search behaves as before: search equals query", async () => {
  const seen: unknown[] = []
  const { document } = make([
    page("plain", "/plain", {}, { ok: searchRead(["a", "b"], (input) => (seen.push(input), true)) }),
  ])
  const response = await document("/plain?a=1&a=2&b=3")
  expect(response.status).toBe(200)
  expect(await response.text()).toContain('<p>{"a":["1","2"],"b":"3"}</p>')
  expect(payloadOf(await (await document("/plain?x=%FF")).text()).reads).toEqual({ plain: { ok: true } })
  expect(seen[0]).toEqual({ a: ["1", "2"], b: "3" })
})

test("a search export that is not a Standard Schema answers 500 and does not leak the message in production", async () => {
  const { document } = make([page("bad", "/bad", { search: {} as never })])
  const original = console.error
  console.error = () => {}
  try {
    const response = await document("/bad")
    expect(response.status).toBe(500)
    expect(payloadOf(await response.text()).error?.message).not.toContain("Standard Schema")
  } finally {
    console.error = original
  }
})
