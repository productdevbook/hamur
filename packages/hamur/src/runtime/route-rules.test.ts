import { afterEach, expect, test } from "bun:test"
import type { RenderContext } from "../adapter/types.ts"
import type { RouteRuleTable } from "../shared/route-rules.ts"
import { invalidateRouteCache } from "../server/cache.ts"
import type { HeadInput } from "../app/head.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler } from "./handler.ts"
import { env } from "../shared/env-ref.ts"
import { setEnvValues } from "./env.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const routes = [
  page("index", "/"),
  page("about", "/about"),
  page("admin", "/admin"),
  page("blog-slug", "/blog/:slug"),
  page("news", "/news"),
]

const servers: Array<{ stop(force?: boolean): unknown }> = []
afterEach(() => {
  for (const server of servers.splice(0)) server.stop(true)
})

function setup(routeRules: RouteRuleTable, options: { ssr?: boolean; baseURL?: string; head?: HeadInput } = {}) {
  const renders: RenderContext[] = []
  let count = 0
  const handler = createAppHandler({
    routes,
    adapter: { render: async (ctx) => (renders.push(ctx), { body: `<p>${ctx.route.name} ${++count}</p>` }) },
    rootId: "r",
    errorPage: "E",
    routeRules,
    ...options,
  })
  const get = (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  return { get, renders }
}

test("ssr: false serves the SPA shell for matching routes only", async () => {
  const { get, renders } = setup({ "/admin/**": { ssr: false } })
  const admin = await (await get("/admin")).text()
  expect(admin).toContain('<div id="r"></div>')
  expect(admin).toContain('"serverRendered":false')
  expect(await (await get("/about")).text()).toContain("<p>about")
  expect(renders.map((ctx) => ctx.route.name)).toEqual(["about"])
})

test("ssr: true in a rule renders a route when ssr is off globally; meta.ssr: false still wins", async () => {
  const { get } = setup({ "/about": { ssr: true } }, { ssr: false })
  expect(await (await get("/about")).text()).toContain("<p>about")
  expect(await (await get("/")).text()).toContain('<div id="r"></div>')
})

test("headers and noindex are added to the response, also to errors under the pattern", async () => {
  const { get } = setup({
    "/**": { headers: { "x-frame-options": "DENY" } },
    "/about": { noindex: true, headers: { "cache-control": "public, max-age=60" } },
  })
  const about = await get("/about")
  expect(about.headers.get("x-frame-options")).toBe("DENY")
  expect(about.headers.get("x-robots-tag")).toBe("noindex")
  expect(about.headers.get("cache-control")).toBe("public, max-age=60")
  const missing = await get("/missing")
  expect(missing.status).toBe(404)
  expect(missing.headers.get("x-frame-options")).toBe("DENY")
  expect(missing.headers.get("x-robots-tag")).toBeNull()
})

test("a page under a noindex rule or an x-robots-tag noindex header is rendered without hreflang links and og:locale:alternate", async () => {
  const { get } = setup(
    {
      "/about": { noindex: true },
      "/news": { headers: { "X-Robots-Tag": "none" } },
      "/admin": { headers: { "x-robots-tag": "index, follow" } },
    },
    {
      head: {
        meta: [
          { property: "og:locale", content: "en_US" },
          { property: "og:locale:alternate", content: "fr_FR" },
        ],
        link: [
          { rel: "canonical", href: "https://example.com/p" },
          { rel: "alternate", hreflang: "fr", href: "https://example.com/fr/p" },
          { rel: "alternate", type: "application/rss+xml", href: "/feed.xml" },
        ],
      },
    },
  )
  for (const path of ["/about", "/news"]) {
    const html = await (await get(path)).text()
    expect(html, path).toContain('<link rel="canonical" href="https://example.com/p"')
    expect(html, path).toContain('<meta property="og:locale" content="en_US"')
    expect(html, path).toContain('href="/feed.xml"')
    expect(html, path).not.toContain("hreflang")
    expect(html, path).not.toContain("og:locale:alternate")
  }
  for (const path of ["/", "/admin"]) {
    const html = await (await get(path)).text()
    expect(html, path).toContain('hreflang="fr"')
    expect(html, path).toContain('property="og:locale:alternate"')
  }
})

test("redirect answers 307 by default, takes a status, and substitutes ** keeping the query", async () => {
  const { get, renders } = setup({
    "/legacy": { redirect: "/about" },
    "/moved": { redirect: { to: "/news", status: 301 } },
    "/blog-old/**": { redirect: "/blog/**" },
  })
  const legacy = await get("/legacy")
  expect([legacy.status, legacy.headers.get("location")]).toEqual([307, "/about"])
  const moved = await get("/moved")
  expect([moved.status, moved.headers.get("location")]).toEqual([301, "/news"])
  const deep = await get("/blog-old/hello?x=1")
  expect([deep.status, deep.headers.get("location")]).toEqual([307, "/blog/hello?x=1"])
  expect(renders).toHaveLength(0)
})

test("proxy forwards method, body, headers and query to the target and substitutes **", async () => {
  const upstream = Bun.serve({
    port: 0,
    fetch: async (request) =>
      Response.json(
        { url: request.url, method: request.method, body: await request.text(), token: request.headers.get("x-token") },
        { headers: { "x-up": "1" } },
      ),
  })
  servers.push(upstream)
  const { get } = setup({ "/proxied/**": { proxy: `http://localhost:${upstream.port}/v1/**` } })
  const response = await get("/proxied/a/b?q=2", { method: "POST", body: "hi", headers: { "x-token": "t" } })
  expect(response.status).toBe(200)
  expect(response.headers.get("x-up")).toBe("1")
  expect(await response.json()).toEqual({
    url: `http://localhost:${upstream.port}/v1/a/b?q=2`,
    method: "POST",
    body: "hi",
    token: "t",
  })
})

test("proxy sends the target's host and drops accept-encoding and hop-by-hop request headers, the Connection-listed ones too", async () => {
  const seen: Array<Record<string, string>> = []
  const upstream = Bun.serve({
    port: 0,
    fetch: (request) => (seen.push(Object.fromEntries(request.headers)), new Response("ok")),
  })
  servers.push(upstream)
  const { get } = setup({ "/p/**": { proxy: `http://127.0.0.1:${upstream.port}/**` } })
  const response = await get("/p/x", {
    headers: {
      host: "front.test",
      connection: "keep-alive, x-custom-hop",
      "keep-alive": "timeout=5",
      te: "trailers",
      "x-custom-hop": "1",
      "proxy-authorization": "Basic x",
      "accept-encoding": "br",
      "x-kept": "yes",
    },
  })
  expect(response.status).toBe(200)
  expect(seen[0]!.host).toBe(`127.0.0.1:${upstream.port}`)
  expect(seen[0]!["x-kept"]).toBe("yes")
  for (const name of ["keep-alive", "te", "x-custom-hop", "proxy-authorization"]) expect(seen[0]![name]).toBeUndefined()
  expect(seen[0]!.connection ?? "").not.toContain("x-custom-hop")
  expect(seen[0]!["accept-encoding"] ?? "").not.toBe("br")
})

test("a proxy rule with ** right after the host answers 500 and the request never reaches the host it names", async () => {
  const hits: string[] = []
  const named = Bun.serve({ port: 0, fetch: (request) => (hits.push(request.url), new Response("named")) })
  const other = Bun.serve({
    port: 0,
    fetch: (request) => (
      hits.push(request.url),
      Response.json({ cookie: request.headers.get("cookie"), auth: request.headers.get("authorization") })
    ),
  })
  servers.push(named, other)
  const { get } = setup({
    "/p/**": { proxy: `http://127.0.0.1:${named.port}**` },
    "/q/**": { proxy: `//127.0.0.1:${named.port}**` },
  })
  const original = console.error
  console.error = () => {}
  try {
    for (const path of [`/p/@127.0.0.1:${other.port}/x`, "/p/.evil.example/x", `/q/@127.0.0.1:${other.port}/x`]) {
      const response = await get(path, { headers: { cookie: "hamur-session=VICTIM", authorization: "Bearer VICTIM" } })
      expect(response.status).toBe(500)
      expect(await response.text()).not.toContain("VICTIM")
    }
  } finally {
    console.error = original
  }
  expect(hits).toEqual([])
})

test("proxy passes an upstream redirect through with its Location and every Set-Cookie, without following it", async () => {
  const hits: string[] = []
  const upstream = Bun.serve({
    port: 0,
    fetch: (request) => {
      hits.push(new URL(request.url).pathname)
      if (new URL(request.url).pathname === "/v1/home") return new Response("home")
      const headers = new Headers({ location: "/v1/home" })
      headers.append("set-cookie", "a=1; Path=/")
      headers.append("set-cookie", "b=2; Path=/; HttpOnly")
      return new Response(null, { status: 302, headers })
    },
  })
  servers.push(upstream)
  const { get } = setup({ "/p/**": { proxy: `http://127.0.0.1:${upstream.port}/**` } })
  const response = await get("/p/login")
  expect(response.status).toBe(302)
  expect(response.headers.get("location")).toBe("/v1/home")
  expect(response.headers.getSetCookie()).toEqual(["a=1; Path=/", "b=2; Path=/; HttpOnly"])
  expect(hits).toEqual(["/login"])
})

test("proxy streams a 2 MiB POST body to the upstream intact", async () => {
  const body = new Uint8Array(2 * 1024 * 1024).map((_, index) => (index * 31) % 251)
  const upstream = Bun.serve({
    port: 0,
    fetch: async (request) => new Response(await sha256Hex(await request.arrayBuffer())),
  })
  servers.push(upstream)
  const { get } = setup({ "/p/**": { proxy: `http://127.0.0.1:${upstream.port}/**` } })
  const response = await get("/p/upload", { method: "POST", body })
  expect(await response.text()).toBe(await sha256Hex(body.buffer))
})

test("proxy drops hop-by-hop response headers, the Connection-listed ones too, and keeps the rest", async () => {
  const upstream = Bun.serve({
    port: 0,
    fetch: () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("chunk"))
            controller.close()
          },
        }),
        { headers: { connection: "x-up-hop", "x-up-hop": "1", "keep-alive": "timeout=5", "x-up": "kept" } },
      ),
  })
  servers.push(upstream)
  const { get } = setup({ "/p/**": { proxy: `http://127.0.0.1:${upstream.port}/**` } })
  const response = await get("/p/stream")
  expect(await response.text()).toBe("chunk")
  expect(response.headers.get("x-up")).toBe("kept")
  for (const name of ["transfer-encoding", "connection", "keep-alive", "x-up-hop"])
    expect(response.headers.get(name)).toBeNull()
})

test("proxy answers 502 when the upstream is unreachable: JSON to an API client, the error page to a browser, both with the rule's CORS headers", async () => {
  const closed = Bun.serve({ port: 0, fetch: () => new Response("") })
  const port = closed.port
  closed.stop(true)
  const logged = console.error
  console.error = () => {}
  try {
    const { get } = setup({ "/p/**": { proxy: `http://127.0.0.1:${port}/**`, cors: true } })
    const api = await get("/p/x", { headers: { accept: "application/json", origin: "https://app.test" } })
    expect(api.status).toBe(502)
    expect(api.headers.get("content-type")).toContain("application/json")
    expect(await api.json()).toMatchObject({ status: 502 })
    expect(api.headers.get("access-control-allow-origin")).toBe("*")
    const page = await get("/p/x", { headers: { accept: "text/html", origin: "https://app.test" } })
    expect(page.status).toBe(502)
    expect(page.headers.get("content-type")).toContain("text/html")
    expect(page.headers.get("access-control-allow-origin")).toBe("*")
  } finally {
    console.error = logged
  }
})

test("a proxied answer keeps the upstream's Vary names beside the cors rule's Origin", async () => {
  const upstream = Bun.serve({
    port: 0,
    fetch: () => new Response("up", { headers: { vary: "Accept-Language", "access-control-allow-origin": "*" } }),
  })
  servers.push(upstream)
  const { get } = setup({
    "/p/**": { proxy: `http://127.0.0.1:${upstream.port}/**`, cors: { origin: ["https://app.test"] } },
  })
  const { headers } = await get("/p/x", { headers: { origin: "https://app.test" } })
  expect([headers.get("vary"), headers.get("access-control-allow-origin")]).toEqual([
    "Origin, Accept-Language",
    "https://app.test",
  ])
})

test("proxy does not turn a client abort during the upstream call into 502", async () => {
  let reached!: () => void
  const arrived = new Promise<void>((resolve) => (reached = resolve))
  const upstream = Bun.serve({ port: 0, fetch: () => (reached(), new Promise<Response>(() => {})) })
  servers.push(upstream)
  const logged = console.error
  console.error = () => {}
  try {
    const { get } = setup({ "/p/**": { proxy: `http://127.0.0.1:${upstream.port}/**` } })
    const controller = new AbortController()
    const answer = get("/p/slow", { signal: controller.signal, headers: { accept: "application/json" } })
    await arrived
    controller.abort()
    const response = await answer
    expect(response.status).not.toBe(502)
  } finally {
    console.error = logged
  }
})

async function sha256Hex(data: ArrayBuffer): Promise<string> {
  return Buffer.from(await crypto.subtle.digest("SHA-256", data)).toString("hex")
}

test("cors: true answers a preflight and adds the allow header to pages, redirects and errors", async () => {
  const { get, renders } = setup({ "/blog/**": { cors: true }, "/blog/old": { redirect: "/about" } })
  const preflight = await get("/blog/x", {
    method: "OPTIONS",
    headers: { origin: "https://a.test", "access-control-request-method": "PUT" },
  })
  expect(preflight.status).toBe(204)
  expect(preflight.headers.get("access-control-allow-origin")).toBe("*")
  expect(preflight.headers.get("access-control-allow-methods")).toBe("GET, HEAD, PUT, PATCH, POST, DELETE")
  expect(renders).toHaveLength(0)
  const page = await get("/blog/x", { headers: { origin: "https://a.test" } })
  expect([page.status, page.headers.get("access-control-allow-origin")]).toEqual([200, "*"])
  const redirect = await get("/blog/old", { headers: { origin: "https://a.test" } })
  expect([
    redirect.status,
    redirect.headers.get("location"),
    redirect.headers.get("access-control-allow-origin"),
  ]).toEqual([307, "/about", "*"])
  const missing = await get("/blog/a/b", { headers: { origin: "https://a.test" } })
  expect([missing.status, missing.headers.get("access-control-allow-origin")]).toEqual([404, "*"])
  expect(
    (await get("/about", { headers: { origin: "https://a.test" } })).headers.get("access-control-allow-origin"),
  ).toBeNull()
})

test("cors options: a listed origin is reflected with credentials, another gets no allow header", async () => {
  const { get } = setup({ "/news": { cors: { origin: ["https://app.test"], credentials: true, maxAge: 60 } } })
  const allowed = await get("/news", {
    method: "OPTIONS",
    headers: { origin: "https://app.test", "access-control-request-method": "POST" },
  })
  expect(allowed.status).toBe(204)
  expect(allowed.headers.get("access-control-allow-origin")).toBe("https://app.test")
  expect(allowed.headers.get("access-control-allow-credentials")).toBe("true")
  expect(allowed.headers.get("access-control-max-age")).toBe("60")
  const page = await get("/news", { headers: { origin: "https://evil.test" } })
  expect(page.status).toBe(200)
  expect(page.headers.get("access-control-allow-origin")).toBeNull()
  expect(page.headers.get("vary")).toBe("Origin")
})

test("cors rule: a RegExp origin, exposeHeaders and preflight.status, merged from a less specific rule", async () => {
  const { get } = setup({
    "/blog/**": { cors: { origin: [/^https:\/\/([a-z0-9-]+\.)?example\.com$/], exposeHeaders: ["X-Total"] } },
    "/blog/x": { cors: { preflight: { status: 200 } } },
  })
  const preflight = (path: string, origin: string) =>
    get(path, { method: "OPTIONS", headers: { origin, "access-control-request-method": "PUT" } })
  const allowed = await preflight("/blog/x", "https://a.example.com")
  expect([allowed.status, allowed.headers.get("access-control-allow-origin")]).toEqual([200, "https://a.example.com"])
  expect([
    (await preflight("/blog/y", "https://a.example.com")).status,
    (await preflight("/blog/x", "https://evilexample.com")).headers.get("access-control-allow-origin"),
  ]).toEqual([204, null])
  const page = await get("/blog/y", { headers: { origin: "https://example.com" } })
  expect([
    page.status,
    page.headers.get("access-control-allow-origin"),
    page.headers.get("access-control-expose-headers"),
  ]).toEqual([200, "https://example.com", "X-Total"])
  const refused = await get("/blog/y", { headers: { origin: "https://example.com.evil" } })
  expect([
    refused.headers.get("access-control-allow-origin"),
    refused.headers.get("access-control-expose-headers"),
  ]).toEqual([null, null])
})

test("swr caches the rendered page; a route without the rule renders each time", async () => {
  const { get, renders } = setup({ "/blog/**": { swr: 60 } })
  const first = await (await get("/blog/a")).text()
  const second = await (await get("/blog/a")).text()
  expect(second).toBe(first)
  expect((await (await get("/blog/b")).text()).includes("<p>blog-slug")).toBe(true)
  await get("/about")
  await get("/about")
  expect(renders.map((ctx) => ctx.url.pathname)).toEqual(["/blog/a", "/blog/b", "/about", "/about"])
})

test("cache takes the full options; varies splits the entries; cache: false turns a broader rule off", async () => {
  const { get, renders } = setup({
    "/**": { cache: { maxAge: 60, varies: ["accept-language"] } },
    "/news": { cache: false },
  })
  await get("/about", { headers: { "accept-language": "en" } })
  await get("/about", { headers: { "accept-language": "en" } })
  await get("/about", { headers: { "accept-language": "tr" } })
  await get("/news")
  await get("/news")
  expect(renders.map((ctx) => ctx.url.pathname)).toEqual(["/about", "/about", "/news", "/news"])
})

test("rules match the path below baseURL", async () => {
  const { get } = setup({ "/about": { noindex: true } }, { baseURL: "/app/" })
  expect((await get("/app/about")).headers.get("x-robots-tag")).toBe("noindex")
  expect((await get("/about")).headers.get("x-robots-tag")).toBeNull()
})

test("a wildcard redirect with ** right after the host is refused instead of extending the host", async () => {
  const { get } = setup({
    "/go/**": { redirect: "https://docs.example.com**" },
    "/fine/**": { redirect: "https://docs.example.com/**" },
  })
  expect((await get("/fine/a")).headers.get("location")).toBe("https://docs.example.com/a")
  expect((await get("/go/@evil.com")).status).toBe(500)
})

test("a rule written with decoded characters applies to the percent-encoded request path", async () => {
  const handler = createAppHandler({
    routes: [{ name: "blog-slug", path: "/blog/:slug", children: [], component: async () => ({ default: "x" }) }],
    adapter: { render: async () => ({ body: "page" }) },
    rootId: "r",
    routeRules: { "/blog/çalı": { headers: { "x-rule": "yes" } }, "/blog/a b": { redirect: "/" } },
  })
  const tagged = await handler.fetch(new Request("http://localhost/blog/çalı"))
  expect(tagged.status).toBe(200)
  expect(tagged.headers.get("x-rule")).toBe("yes")
  const moved = await handler.fetch(new Request("http://localhost/blog/a b"))
  expect(moved.status).toBe(307)
  expect(moved.headers.get("location")).toBe("/")
})

test("a condition that picks ssr under a broader swr keeps one cached page per choice", async () => {
  const { get, renders } = setup({
    "/**": { swr: 60 },
    "/news": [{ when: { has: [{ type: "header", key: "x-beta" }] }, ssr: false }],
  })
  const path = "/news?c538=ssr"
  const shell = await (await get(path, { headers: { "x-beta": "1" } })).text()
  expect(shell).toContain('<div id="r"></div>')
  expect(await (await get(path)).text()).toContain("<p>news")
  expect(await (await get(path)).text()).toContain("<p>news")
  expect(await (await get(path, { headers: { "x-beta": "1" } })).text()).toBe(shell)
  expect(renders.map((ctx) => ctx.url.pathname)).toEqual(["/news"])
})

test("invalidateRouteCache clears the variants a conditional swr cached", async () => {
  const { get, renders } = setup({ "/about": [{ when: { has: [{ type: "cookie", key: "beta" }] }, swr: 60 }] })
  const path = "/about?c538=invalidate"
  const beta = { headers: { cookie: "beta=1" } }
  await get(path, beta)
  await get(path, beta)
  expect(renders).toHaveLength(1)
  await invalidateRouteCache(`http://localhost${path}`)
  await get(path, beta)
  expect(renders).toHaveLength(2)
})

test("a POST method key with cors answers the preflight that asks for POST", async () => {
  const { get } = setup({ "POST /blog/**": { cors: true } })
  const preflight = await get("/blog/x", {
    method: "OPTIONS",
    headers: { origin: "https://a.test", "access-control-request-method": "POST" },
  })
  expect([preflight.status, preflight.headers.get("access-control-allow-origin")]).toEqual([204, "*"])
  const other = await get("/blog/x", {
    method: "OPTIONS",
    headers: { origin: "https://a.test", "access-control-request-method": "PUT" },
  })
  expect(other.headers.get("access-control-allow-origin")).toBeNull()
})

test("a redirect or proxy target that starts with env() reads the value app/env.ts read at start, per request", async () => {
  const hits: string[] = []
  const upstream = Bun.serve({ port: 0, fetch: (request) => (hits.push(request.url), new Response("docs")) })
  servers.push(upstream)
  const { get } = setup({
    "/docs/**": { proxy: `${env("DOCS_URL")}/docs/**` },
    "/install": { redirect: { to: `${env("DOCS_URL")}/install.sh`, status: 302 } },
  })
  try {
    setEnvValues({ DOCS_URL: `http://127.0.0.1:${upstream.port}/` })
    expect(await (await get("/docs/a/b?x=1")).text()).toBe("docs")
    expect(hits).toEqual([`http://127.0.0.1:${upstream.port}/docs/a/b?x=1`])
    const install = await get("/install")
    expect([install.status, install.headers.get("location")]).toEqual([
      302,
      `http://127.0.0.1:${upstream.port}/install.sh`,
    ])
    setEnvValues({ DOCS_URL: "https://other.example.com" })
    expect((await get("/install")).headers.get("location")).toBe("https://other.example.com/install.sh")
  } finally {
    setEnvValues({})
  }
})

test("an env() target whose value is not an absolute http(s) URL answers 500 with HAMUR_E2482 and never shows the value", async () => {
  const logged: string[] = []
  const handler = createAppHandler({
    routes,
    adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
    rootId: "r",
    errorPage: "E",
    routeRules: { "/install": { redirect: `${env("DOCS_URL")}/install.sh` } },
    writeLine: (_level, line) => logged.push(line),
  })
  try {
    setEnvValues({ DOCS_URL: "file:///etc/secret-value" })
    const response = await handler.fetch(new Request("http://localhost/install"))
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain("secret-value")
    expect(logged.join("")).toContain(
      JSON.stringify(
        'Route rule "/install" redirect reads env "DOCS_URL", whose value is not an http or https URL',
      ).slice(1, -1),
    )
    expect(logged.join("")).not.toContain("secret-value")
  } finally {
    setEnvValues({})
  }
})
