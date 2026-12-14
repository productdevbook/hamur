import { diagnostic } from "../shared/diagnostic-link.ts"
import { afterEach, expect, test } from "bun:test"
import type { LazyRoute } from "../app/routes.ts"
import type { RouteRule } from "../config/types.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { setEnvValues } from "../runtime/env.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage, unmountStorage, type StorageDriver } from "./storage/index.ts"
import type { RevalidateOptions } from "./revalidate-endpoint.ts"

const TOKEN = "revalidate-token-0123456789abcdef-xyz"

afterEach(() => unmountStorage("cache:tags"))

type Options = Parameters<typeof createAppHandler>[0]

function app(
  revalidate: false | RevalidateOptions = { token: TOKEN },
  extra: Partial<Options> & { routeRules?: Record<string, RouteRule> } = {},
) {
  mountStorage("cache", memoryDriver())
  const counts = { api: 0, page: 0 }
  const post: LazyRoute = {
    name: "blog-slug",
    path: "/blog/:slug",
    file: "/site/app/pages/blog/[slug].tsx",
    children: [],
    component: async () => ({ default: "post" }),
  }
  const handler = createAppHandler({
    routes: [post],
    adapter: { render: async () => ({ body: `<p>${++counts.page}</p>` }) },
    rootId: "r",
    serverRoutes: rawRoutes([
      { name: "count", path: "/api/count", handler: async () => ({ default: () => ({ n: ++counts.api }) }) as never },
    ]),
    routeRules: { "/api/count": { cache: { maxAge: 60, tags: ["posts"] } }, "/blog/**": { swr: 60 } },
    ...extra,
    server: { ...extra.server, revalidate },
  })
  const origin = "http://localhost"
  const get = (path: string) => handler.fetch(new Request(`${origin}${path}`, { headers: { accept: "text/html" } }))
  const send = (
    body: unknown,
    init: { token?: string | null; method?: string; headers?: Record<string, string>; path?: string } = {},
  ) => {
    const headers: Record<string, string> = { "content-type": "application/json", ...init.headers }
    if (init.token !== null) headers.authorization = `Bearer ${init.token ?? TOKEN}`
    const method = init.method ?? "POST"
    return handler.fetch(
      new Request(`${origin}${init.path ?? "/_hamur/revalidate"}`, {
        method,
        headers,
        ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}),
      }),
    )
  }
  const api = async () => ((await (await get("/api/count")).json()) as { n: number }).n
  const page = async () => (await (await get("/blog/a")).text()).match(/<p>(\d+)<\/p>/)?.[1]
  return { handler, get, send, counts, api, page }
}

test("a POST with the token runs revalidateTag for tags and revalidatePath for each path, and answers 200 { revalidated, now } without a cache", async () => {
  const { send, api, page } = app()
  expect(await api()).toBe(1)
  expect(await api()).toBe(1)
  expect(await page()).toBe("1")
  expect(await page()).toBe("1")

  const before = Date.now()
  const tagged = await send({ tags: ["posts"] })
  expect(tagged.status).toBe(200)
  expect(tagged.headers.get("cache-control")).toBe("no-store")
  expect(tagged.headers.get("content-type")).toBe("application/json; charset=utf-8")
  const body = (await tagged.json()) as { revalidated: boolean; now: number }
  expect(body).toEqual({ revalidated: true, now: body.now })
  expect(body.now).toBeGreaterThanOrEqual(before)
  expect(await api()).toBe(2)
  expect(await page()).toBe("1")

  expect((await send({ paths: ["/api/count"] })).status).toBe(200)
  expect(await api()).toBe(3)
  expect((await send({ paths: [{ path: "/api", type: "layout" }] })).status).toBe(200)
  expect(await api()).toBe(4)
  expect((await send({ paths: [{ path: "/blog/[slug]", type: "page" }] })).status).toBe(200)
  expect(await page()).toBe("2")
  expect((await send({ paths: ["/blog/a"] })).status).toBe(200)
  expect(await page()).toBe("3")
  expect((await send({})).status).toBe(200)
  expect(await api()).toBe(4)
  expect(await page()).toBe("3")
})

test("no token, a wrong one or another scheme answers 401 { error } with WWW-Authenticate: Bearer and revalidates nothing", async () => {
  const { send, api } = app()
  expect(await api()).toBe(1)
  const refusals = [
    await send({ tags: ["posts"] }, { token: null }),
    await send({ tags: ["posts"] }, { token: `${TOKEN}x` }),
    await send({ tags: ["posts"] }, { token: TOKEN.slice(0, -1) }),
    await send({ tags: ["posts"] }, { token: "" }),
    await send({ tags: ["posts"] }, { token: null, headers: { authorization: `Basic ${TOKEN}` } }),
  ]
  for (const refused of refusals) {
    expect(refused.status).toBe(401)
    expect(refused.headers.get("www-authenticate")).toBe("Bearer")
    expect(refused.headers.get("cache-control")).toBe("no-store")
    const text = await refused.text()
    expect(JSON.parse(text)).toEqual({ error: "Unauthorized" })
    expect(text).not.toContain(TOKEN)
  }
  expect(await api()).toBe(1)
})

test("another method answers 405 with Allow: POST", async () => {
  const { send } = app()
  for (const method of ["GET", "PUT", "DELETE"]) {
    const answer = await send(undefined, { method })
    expect(answer.status).toBe(405)
    expect(answer.headers.get("allow")).toBe("POST")
  }
})

test("a body that is not { tags?, paths? } answers 400 with the expected shape", async () => {
  const { send, api } = app()
  expect(await api()).toBe(1)
  const shape = 'Expected { tags?: string[], paths?: Array<string | { path: string, type?: "page" | "layout" }> }'
  for (const body of [
    "",
    "{",
    "[]",
    "null",
    { tags: "posts" },
    { tags: [1] },
    { paths: "/x" },
    { paths: [1] },
    { paths: [{ type: "page" }] },
    { paths: [{ path: "/x", kind: "page" }] },
    { tags: [], mode: "stale" },
  ]) {
    const answer = await send(body)
    expect(answer.status).toBe(400)
    expect(((await answer.json()) as { message: string }).message).toBe(shape)
  }
  expect(await api()).toBe(1)
})

test("a tag or path the functions refuse answers 400 with their TypeError text, before anything is revalidated", async () => {
  const { send, api } = app()
  expect(await api()).toBe(1)
  const refusals: Array<[unknown, string]> = [
    [{ tags: ["a,b"] }, 'cache tag "a,b" must be 1 to 256 printable ASCII characters without spaces or commas'],
    [{ tags: ["posts"], paths: ["blog"] }, 'revalidatePath takes an app path that starts with "/" (got "blog")'],
    [{ tags: ["posts"], paths: ["/blog/[slug]"] }, 'revalidatePath("/blog/[slug]") names a pattern; pass "page"'],
    [
      { tags: ["posts"], paths: [{ path: "/blog/[id]", type: "page" }] },
      'revalidatePath("/blog/[id]", "page"): no page has that pattern',
    ],
    [
      { tags: ["posts"], paths: [{ path: "/blog/[slug]", type: "layout" }] },
      'revalidatePath("/blog/[slug]", "layout") takes a path prefix such as "/blog"',
    ],
    [
      { tags: ["posts"], paths: [{ path: "/blog", type: "route" }] },
      'revalidatePath type must be "page" or "layout" (got "route")',
    ],
  ]
  for (const [body, message] of refusals) {
    const answer = await send(body)
    expect(answer.status).toBe(400)
    expect(((await answer.json()) as { message: string }).message).toBe(message)
  }
  expect(await api()).toBe(1)
})

test("more than 1000 tags and paths together answer 400 before any counter moves; 1000 pass", async () => {
  const { send, api } = app()
  expect(await api()).toBe(1)
  const tags = Array.from({ length: 600 }, (_, index) => `t${index}`)
  const paths = Array.from({ length: 401 }, (_, index) => `/p/${index}`)
  const refused = await send({ tags: ["posts", ...tags], paths })
  expect(refused.status).toBe(400)
  expect(((await refused.json()) as { message: string }).message).toBe(
    "Expected at most 1000 tags and paths in one request (got 1002)",
  )
  expect(await api()).toBe(1)
  const allowed = await send({ tags: ["posts", ...tags], paths: paths.slice(0, 399) })
  expect(allowed.status).toBe(200)
  expect(await api()).toBe(2)
})

test("a body over server.maxBodySize answers 413", async () => {
  const { send, api } = app({ token: TOKEN }, { server: { maxBodySize: 64 } })
  expect(await api()).toBe(1)
  const answer = await send({ tags: Array.from({ length: 20 }, () => "posts") })
  expect(answer.status).toBe(413)
  expect(((await answer.json()) as { message: string }).message).toBe("Request body is too large")
  expect(await api()).toBe(1)
  expect((await send({ tags: ["posts"] })).status).toBe(200)
})

test("a failed counter write answers 500 and is reported as a cache error", async () => {
  const { handler, send } = app()
  const fail = async (): Promise<never> => {
    throw new Error("tag index down")
  }
  const broken: StorageDriver = {
    getItem: fail,
    setItem: fail,
    hasItem: fail,
    removeItem: fail,
    getKeys: fail,
    clear: fail,
    increment: fail,
  }
  mountStorage("cache:tags", broken)
  const seen: Array<[string, string]> = []
  handler.hooks.hook("error", (error, _event, context) => void seen.push([(error as Error).message, context.phase]))
  const answer = await send({ tags: ["posts"] })
  expect(answer.status).toBe(500)
  expect(await answer.text()).not.toContain("tag index down")
  expect(seen.some(([message, phase]) => phase === "cache" && message.includes("tag index down"))).toBe(true)
})

test("the endpoint is exempt from the origin check, sits below app.baseURL, takes path, and keeps no-store over a rule's headers", async () => {
  const crossSite = { "content-type": "text/plain", origin: "https://evil.example", "sec-fetch-site": "cross-site" }
  const plain = app()
  expect((await plain.send({ tags: ["posts"] }, { headers: crossSite })).status).toBe(200)

  const based = app(
    { token: TOKEN },
    { baseURL: "/docs/", routeRules: { "/**": { headers: { "cache-control": "public, max-age=600" } } } },
  )
  const answer = await based.send({ tags: ["posts"] }, { path: "/docs/_hamur/revalidate" })
  expect(answer.status).toBe(200)
  expect(answer.headers.get("cache-control")).toBe("no-store")
  expect((await based.send({ tags: ["posts"] }, { path: "/_hamur/revalidate" })).status).not.toBe(200)

  const moved = app({ token: TOKEN, path: "/hooks/revalidate" })
  expect((await moved.send({ tags: ["posts"] }, { path: "/hooks/revalidate" })).status).toBe(200)
  expect((await moved.send({ tags: ["posts"] }, { path: "/_hamur/revalidate" })).status).toBe(404)

  const off = app(false)
  expect((await off.send({ tags: ["posts"] })).status).toBe(404)
})

test('the token comes from server.revalidate.token as env("NAME") or from HAMUR_REVALIDATE_TOKEN', async () => {
  setEnvValues({ REVALIDATE_TOKEN: TOKEN })
  const configured = app({ token: { "~env": "REVALIDATE_TOKEN" } })
  expect((await configured.send({ tags: ["posts"] })).status).toBe(200)
  expect((await configured.send({ tags: ["posts"] }, { token: "x".repeat(40) })).status).toBe(401)

  const worker = app({}, { runtime: { name: "cloudflare" }, lifetime: "request", startup: "request" })
  const env = { HAMUR_REVALIDATE_TOKEN: TOKEN }
  const request = (token: string) =>
    worker.handler.fetch(
      new Request("http://localhost/_hamur/revalidate", {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: "{}",
      }),
      { env },
    )
  expect((await request(TOKEN)).status).toBe(200)
  expect((await request("y".repeat(40))).status).toBe(401)
})

test("a missing or short token stops the start, and every request then answers 500", async () => {
  const short = app({ token: "short-token" })
  await expect(short.handler.ready()).rejects.toThrow(
    diagnostic("HAMUR_E2444", "server.revalidate token must be at least 32 characters (got 11)"),
  )
  expect((await short.get("/blog/a")).status).toBe(500)
  expect((await short.send({ tags: ["posts"] }, { token: "short-token" })).status).toBe(500)

  setEnvValues({})
  const unset = app({ token: { "~env": "REVALIDATE_TOKEN" } })
  await expect(unset.handler.ready()).rejects.toThrow(
    'server.revalidate.token reads env "REVALIDATE_TOKEN", which is not set',
  )

  const noEnv = app({}, { runtime: { name: "cloudflare" }, lifetime: "request", startup: "request" })
  await expect(noEnv.handler.ready({})).rejects.toThrow(
    diagnostic("HAMUR_E2443", "server.revalidate needs HAMUR_REVALIDATE_TOKEN or server.revalidate.token"),
  )

  const shortEnv = app({}, { runtime: { name: "cloudflare" }, lifetime: "request", startup: "request" })
  await expect(shortEnv.handler.ready({ HAMUR_REVALIDATE_TOKEN: "abc" })).rejects.toThrow(
    diagnostic("HAMUR_E2444", "server.revalidate token must be at least 32 characters (got 3)"),
  )
})
