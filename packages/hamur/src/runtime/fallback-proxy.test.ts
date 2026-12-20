import { afterAll, beforeAll, expect, test } from "bun:test"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { createError } from "../app/error.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler } from "./handler.ts"

interface Seen {
  method: string
  path: string
  host: string | null
  hop: string | null
  custom: string | null
  body: string
}

const seen: Seen[] = []
let upstream: ReturnType<typeof Bun.serve>
let origin = ""

beforeAll(() => {
  upstream = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url)
      seen.push({
        method: request.method,
        path: `${url.pathname}${url.search}`,
        host: request.headers.get("host"),
        hop: request.headers.get("x-hop"),
        custom: request.headers.get("x-custom"),
        body: await request.text(),
      })
      if (url.pathname === "/old/moved")
        return new Response(null, { status: 302, headers: { location: "/old/elsewhere" } })
      return new Response(`legacy ${url.pathname}${url.search}`, { headers: { "x-upstream": "yes" } })
    },
  })
  origin = `http://127.0.0.1:${upstream.port}`
})

afterAll(() => upstream.stop(true))

const adapter = {
  render: async (ctx: { tree: { components: Array<{ component: unknown; props?: object }> } }) => {
    const [first] = ctx.tree.components
    return { body: (first!.component as (props?: object) => string)(first!.props) }
  },
}
const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: () => `<h1>${name}</h1>` }),
})
const serverRoutes = () =>
  rawRoutes([
    { name: "only", path: "/api/only", method: "GET", handler: async () => ({ default: () => "only" }) },
    {
      name: "missing",
      path: "/api/missing",
      method: "GET",
      handler: async () => ({
        default: () => {
          throw createError({ status: 404, message: "Nope" })
        },
      }),
    },
  ])
const handlerWith = (routes: LazyRoute[], fallbackProxy = `${origin}/`) =>
  createAppHandler({
    routes,
    adapter: adapter as never,
    rootId: "r",
    serverRoutes: serverRoutes(),
    server: { fallbackProxy },
  })
const html = { accept: "text/html" }
const last = () => seen.at(-1)

test("an unmatched request is proxied with its path and query; host and hop-by-hop headers are dropped, others kept", async () => {
  const handler = handlerWith([page("about", "/about")])
  const response = await handler.fetch(
    new Request("http://app.test/old/x?a=1", {
      headers: { ...html, "x-custom": "kept", connection: "x-hop", "x-hop": "dropped" },
    }),
  )
  expect([response.status, response.headers.get("x-upstream"), await response.text()]).toEqual([
    200,
    "yes",
    "legacy /old/x?a=1",
  ])
  expect(last()).toEqual({
    method: "GET",
    path: "/old/x?a=1",
    host: `127.0.0.1:${upstream.port}`,
    hop: null,
    custom: "kept",
    body: "",
  })
})

test("every method is proxied with its body, a JSON client too, and a redirect is passed on, not followed", async () => {
  const handler = handlerWith([page("about", "/about")])
  const posted = await handler.fetch(
    new Request("http://app.test/old/form", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://app.test" },
      body: '{"a":1}',
    }),
  )
  expect(await posted.text()).toBe("legacy /old/form")
  expect(last()).toMatchObject({ method: "POST", path: "/old/form", body: '{"a":1}' })
  const json = await handler.fetch(new Request("http://app.test/old/api", { headers: { accept: "application/json" } }))
  expect(await json.text()).toBe("legacy /old/api")
  const moved = await handler.fetch(new Request("http://app.test/old/moved", { headers: html }))
  expect([moved.status, moved.headers.get("location")]).toEqual([302, "/old/elsewhere"])
})

test("a concrete page renders locally; a catch-all page loses to the proxy", async () => {
  for (const catchAll of ["/**:slug", "/**:slug?"]) {
    const handler = handlerWith([page("about", "/about"), page("catch", catchAll)])
    const before = seen.length
    const about = await handler.fetch(new Request("http://app.test/about", { headers: html }))
    expect([about.status, await about.text()]).toEqual([200, expect.stringContaining("<h1>about</h1>")])
    expect(seen.length).toBe(before)
    const legacy = await handler.fetch(new Request("http://app.test/old/x", { headers: html }))
    expect(await legacy.text()).toBe("legacy /old/x")
  }
})

test("an alias of a layout's catch-all child loses to the proxy, a static alias and the layout's own address do not", async () => {
  const child = { ...page("docs-path", "/docs/:lang/**:path?"), aliases: ["/:lang/**:path?", "/help/me"] }
  const handler = handlerWith([{ ...page("docs", "/docs/:lang"), children: [child] }])
  const before = seen.length
  for (const path of ["/docs/fr", "/help/me"])
    expect((await handler.fetch(new Request(`http://app.test${path}`, { headers: html }))).status).toBe(200)
  expect(seen.length).toBe(before)
  const legacy = await handler.fetch(new Request("http://app.test/fr", { headers: html }))
  expect(await legacy.text()).toBe("legacy /fr")
})

test("a 405 and a handler's own 404 are never proxied", async () => {
  const handler = handlerWith([page("about", "/about")])
  const before = seen.length
  const wrongMethod = await handler.fetch(new Request("http://app.test/api/only", { method: "DELETE" }))
  expect([wrongMethod.status, wrongMethod.headers.get("allow")]).toEqual([405, "GET, HEAD"])
  const missing = await handler.fetch(
    new Request("http://app.test/api/missing", { headers: { accept: "application/json" } }),
  )
  expect(missing.status).toBe(404)
  expect(await missing.json()).toMatchObject({ status: 404 })
  expect(seen.length).toBe(before)
})

test("a path below fallbackProxy's own path is kept after it", async () => {
  const handler = handlerWith([], `${origin}/base/`)
  expect(await (await handler.fetch(new Request("http://app.test/x?q=1", { headers: html }))).text()).toBe(
    "legacy /base/x?q=1",
  )
})

test("an unreachable upstream answers 502", async () => {
  const closed = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("") })
  const url = `http://127.0.0.1:${closed.port}`
  await closed.stop(true)
  const response = await handlerWith([], url).fetch(
    new Request("http://app.test/old/x", { headers: { accept: "application/json" } }),
  )
  expect(response.status).toBe(502)
})

test("beside fallthrough the proxy is tried first; without fallbackProxy the request falls through", async () => {
  const proxied = await handlerWith([page("about", "/about")]).fetch(
    new Request("http://app.test/old/x", { headers: html }),
    { fallthrough: true },
  )
  expect(await proxied.text()).toBe("legacy /old/x")
  const plain = createAppHandler({ routes: [page("about", "/about")], adapter: adapter as never, rootId: "r" })
  expect(
    await plain.fetch(new Request("http://app.test/old/x", { headers: html }), { fallthrough: true }),
  ).toBeUndefined()
})

test("a browser GET that a server route hands to a same-shape catch-all page renders it, never forwards", async () => {
  const handler = createAppHandler({
    routes: [page("docs", "/docs/**:slug"), page("forms", "/forms/**:slug")],
    adapter: adapter as never,
    rootId: "r",
    serverRoutes: rawRoutes([
      { name: "docsApi", path: "/docs/**:path", method: "GET", handler: async () => ({ default: () => "api" }) },
      { name: "formsApi", path: "/forms/**:path", method: "POST", handler: async () => ({ default: () => "posted" }) },
    ]),
    server: { fallbackProxy: origin },
  })
  const before = seen.length
  const docs = await handler.fetch(new Request("http://app.test/docs/a/b", { headers: html }))
  expect([docs.status, await docs.text()]).toEqual([200, expect.stringContaining("<h1>docs</h1>")])
  const forms = await handler.fetch(new Request("http://app.test/forms/a", { headers: html }))
  expect([forms.status, await forms.text()]).toEqual([200, expect.stringContaining("<h1>forms</h1>")])
  expect(await (await handler.fetch(new Request("http://app.test/docs/a/b"))).text()).toBe("api")
  expect(seen.length).toBe(before)
})

test("a rewrite's target is answered here, a catch-all page included", async () => {
  const handler = createAppHandler({
    routes: [page("content", "/content/**:slug")],
    adapter: adapter as never,
    rootId: "r",
    routeRules: { "/docs/**": { rewrite: "/content/**" } },
    server: { fallbackProxy: origin },
  })
  const before = seen.length
  const rewritten = await handler.fetch(new Request("http://app.test/docs/a", { headers: html }))
  expect([rewritten.status, await rewritten.text()]).toEqual([200, expect.stringContaining("<h1>content</h1>")])
  expect(seen.length).toBe(before)
})
