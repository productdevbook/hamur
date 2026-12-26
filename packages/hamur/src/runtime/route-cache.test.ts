import { afterAll, describe, expect, setSystemTime, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { RouteRule } from "../config/types.ts"
import type { LazyRoute } from "../app/routes.ts"
import type { Manifest } from "../build/context.ts"
import { AsyncLocalStorage } from "node:async_hooks"
import { defineMiddleware } from "../app/server-function.ts"
import { parse, stringify } from "../shared/serialize.ts"
import { defineHandler } from "./function.ts"
import {
  applyCacheInvalidation,
  bypassCache,
  cacheLife,
  cacheTag,
  defineCachedFunction,
  cachedHandler,
  invalidateRouteCache,
  leaveCache,
  markPlatformKept,
  noStore,
  revalidatePath,
  revalidateTag,
  type CacheSeed,
} from "../server/cache.ts"
import { getCookie, setCookie } from "../server/cookie.ts"
import type { HamurEvent } from "../server/event.ts"
import { allowedPaths, requireFileAccess } from "../server/file-access.ts"
import { useDraftMode } from "../server/draft-mode.ts"
import { createFetch } from "../server/fetch.ts"
import { eventHandler, runHandler } from "../server/handler.ts"
import { markStreamBody } from "../server/telemetry/trace.ts"
import { html } from "../server/html.ts"
import { createEventStream } from "../server/stream.ts"
import { fsDriver } from "../server/storage/drivers/fs.ts"
import { memoryDriver } from "../server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage } from "../server/storage/index.ts"
import { createAppHandler } from "./handler.ts"
import { useEvent, type RequestStore } from "../server/context.ts"
import { collectCacheTags, markPrerender } from "../shared/prerender.ts"
import { rawRoutes, socket } from "../../../../tests/utils/route.ts"
import { readsOf } from "../../../../tests/utils/server-reads.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
/** What the read `value` of the page gave. */
const valueOf = (payload: { reads?: unknown }): unknown =>
  Object.values((payload.reads ?? {}) as Record<string, { value?: unknown }>)[0]?.value

const dirs: string[] = []
afterAll(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))))

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const routes = [page("about", "/about"), page("blog-slug", "/blog/:slug")]

let runs = 0

function setup(
  routeRules: Record<string, RouteRule>,
  respond: (count: number) => Response | object,
  options: {
    cdnCacheHeader?: string
    cdnTagHeader?: string
    runtime?: { name: string }
    isrSeeds?: (path: string) => Promise<CacheSeed | undefined>
    writeLine?: (level: string, line: string) => void
    platformKept?: boolean
    serverMiddleware?: Parameters<typeof createAppHandler>[0]["serverMiddleware"]
  } = {},
) {
  const { platformKept, ...values } = options
  const calls = { count: 0 }
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "<p>x</p>" }) },
    rootId: "r",
    serverRoutes: rawRoutes([
      { name: "count", path: "/api/count", handler: async () => ({ default: () => respond(++calls.count) }) as never },
    ]),
    routeRules,
    ...values,
  })
  const get = (path: string, init?: RequestInit) => {
    const request = new Request(path.startsWith("http") ? path : `http://localhost${path}`, init)
    return handler.fetch(platformKept ? markPlatformKept(request) : request)
  }
  return { get, calls }
}

test("a blocking stale page refresh waits for the response, even with warm tag keys", async () => {
  mountStorage("cache", memoryDriver())
  const order: string[] = []
  const waits: Promise<unknown>[] = []
  let renders = 0
  const handler = createAppHandler({
    routes,
    adapter: {
      render: async () => {
        if (++renders > 1) {
          order.push("render")
          Bun.sleepSync(15)
        }
        return { body: `<p>render ${renders}</p>` }
      },
    },
    rootId: "r",
    routeRules: { "/about": { swr: 1 } },
  })
  const get = () =>
    handler.fetch(new Request("http://localhost/about", { headers: { accept: "text/html" } }), {
      waitUntil: (promise) => void waits.push(promise),
    })
  try {
    expect(await (await get()).text()).toContain("render 1")
    await Promise.all(waits)
    setSystemTime(new Date(Date.now() + 5000))
    handler.hooks.hook("beforeResponse", async () => {
      await Bun.sleep(5)
      order.push("before")
    })
    handler.hooks.hook("afterResponse", () => void order.push("after"))
    expect(await (await get()).text()).toContain("render 1")
    order.push("received")
    await Promise.all(waits)
    expect(order).toEqual(["before", "after", "received", "render"])
    expect(await (await get()).text()).toContain("render 2")
  } finally {
    setSystemTime()
  }
})

test("an expired caller starts the reserved refresh without waiting for an unread stale stream", async () => {
  mountStorage("cache", memoryDriver())
  const tag = "reserved:stream"
  let fills = 0
  const cached = cachedHandler(() => ({ n: ++fills }), { maxAge: 60, tags: [tag] })
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes([{ name: "item", path: "/api/item", handler: async () => ({ default: cached }) }]),
  })
  const waits: Promise<unknown>[] = []
  const get = () =>
    handler.fetch(new Request("http://localhost/api/item"), { waitUntil: (promise) => void waits.push(promise) })
  expect(await (await get()).json()).toEqual({ n: 1 })
  await revalidateTag(tag, { mode: "stale" })
  handler.hooks.hook("beforeResponse", (_event, response) => void markStreamBody(response))
  const slow = await get()
  try {
    expect(await (await get()).json()).toEqual({ n: 1 })
    await Bun.sleep(5)
    expect(fills).toBe(1)
    await revalidateTag(tag, { mode: "expire" })
    const fresh = await Promise.all([get(), get()])
    for (const response of fresh) expect(await response.json()).toEqual({ n: 2 })
    expect(slow.bodyUsed).toBe(false)
  } finally {
    await slow.body?.cancel()
    await Promise.all(waits)
  }
  expect(await (await get()).json()).toEqual({ n: 2 })
  expect(fills).toBe(2)
})

test("a handler can expire and await its own reserved refresh before returning", async () => {
  mountStorage("cache", memoryDriver())
  const tag = "reserved:direct"
  let fills = 0
  const cached = cachedHandler(() => ({ n: ++fills }), { maxAge: 60, tags: [tag] })
  const twice = eventHandler(async (event) => {
    const read = async () => (await runHandler(cached, event)).json()
    const first = await read()
    await revalidateTag(tag, { mode: "stale" })
    const stale = await read()
    await revalidateTag(tag, { mode: "expire" })
    return [first, stale, await read()]
  })
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes([{ name: "twice", path: "/api/twice", handler: async () => ({ default: twice }) }]),
  })
  const waits: Promise<unknown>[] = []
  const response = await handler.fetch(new Request("http://localhost/api/twice"), {
    waitUntil: (promise) => void waits.push(promise),
  })
  expect(await response.json()).toEqual([{ n: 1 }, { n: 1 }, { n: 2 }])
  await Promise.all(waits)
  expect(fills).toBe(2)
})

test("a GET server route under swr runs once; a cookie and cache: false run each time", async () => {
  const { get, calls } = setup({ "/api/count": { swr: 60 } }, (n) => ({ n }))
  expect(await (await get("/api/count?once")).json()).toEqual({ n: 1 })
  expect(await (await get("/api/count?once")).json()).toEqual({ n: 1 })
  expect(calls.count).toBe(1)
  expect((await get("/api/count?once", { method: "HEAD" })).status).toBe(200)
  expect((await get("/api/count?once", { method: "HEAD" })).status).toBe(200)
  expect(calls.count).toBe(2)

  const cookie = setup(
    { "/api/count": { swr: 60 } },
    (n) => new Response(String(n), { headers: { "set-cookie": "a=b" } }),
  )
  expect(await (await cookie.get("/api/count?cookie")).text()).toBe("1")
  expect(await (await cookie.get("/api/count?cookie")).text()).toBe("2")

  const off = setup({ "/api/count": { cache: false } }, (n) => ({ n }))
  await off.get("/api/count")
  await off.get("/api/count")
  expect(off.calls.count).toBe(2)
})

test("a caching rule adds a CDN Cache-Control, fresh or cached; own cache-control and cookies keep their headers", async () => {
  const run = async (rules: Record<string, RouteRule>, respond: (n: number) => Response | object = (n) => ({ n })) => {
    const { get } = setup(rules, respond)
    const path = `/api/count?run=${++runs}`
    const fresh = await get(path)
    const cached = await get(path)
    expect(cached.headers.get("cache-control")).toBe(fresh.headers.get("cache-control"))
    return fresh.headers
  }
  expect((await run({ "/api/count": { swr: 60 } })).get("cache-control")).toBe(
    "public, s-maxage=60, stale-while-revalidate=31536000",
  )
  expect((await run({ "/api/count": { cache: { maxAge: 10, swr: false } } })).get("cache-control")).toBe(
    "public, s-maxage=10",
  )
  expect((await run({ "/api/count": { cache: { maxAge: 10, staleMaxAge: 30 } } })).get("cache-control")).toBe(
    "public, s-maxage=10, stale-while-revalidate=30",
  )
  expect((await run({ "/api/count": { cache: { maxAge: 10, varies: ["accept-language"] } } })).get("vary")).toContain(
    "accept-language",
  )
  const priv = await run(
    { "/api/count": { swr: 60 } },
    () => new Response("x", { headers: { "cache-control": "private" } }),
  )
  expect(priv.get("cache-control")).toBe("private")
  const cookie = await run({ "/api/count": { swr: 60 } }, () => new Response("x", { headers: { "set-cookie": "a=b" } }))
  expect(cookie.get("cache-control")).toBeNull()
  expect(
    (await run({ "/api/count": { swr: 60, headers: { "cache-control": "max-age=1" } } })).get("cache-control"),
  ).toBe("max-age=1")
  expect((await run({})).get("cache-control")).toBeNull()
})

test("a cookie middleware sets for a visitor leaves with a stored page or route answer, which is then private for that visitor alone", async () => {
  const shared = "public, s-maxage=60, stale-while-revalidate=31536000"
  const visitor = eventHandler((event) => {
    if (getCookie(event, "sid")) setCookie(event, "sid", "rolled")
  })
  const own = "public, max-age=60"
  for (const [path, respond, stored] of [
    ["/about?visitor", undefined, shared],
    ["/api/count?visitor", undefined, shared],
    ["/api/count?visitor-own", () => new Response("x", { headers: { "cache-control": own } }), own],
  ] as const) {
    const { get } = setup({ "/**": { swr: 60 } }, respond ?? ((n) => ({ n })), {
      cdnCacheHeader: "netlify-cdn-cache-control",
      serverMiddleware: [{ name: "visitor", handler: async () => ({ default: visitor }) }],
    })
    const names = ["set-cookie", "cache-control", "netlify-cdn-cache-control"]
    const read = async (init?: RequestInit) => {
      const { headers } = await get(path, init)
      return names.map((name) => headers.get(name))
    }
    const cdn = stored === shared ? shared : null
    for (let i = 0; i < 2; i++) {
      expect(await read({ headers: { cookie: "sid=1" } })).toEqual(["sid=rolled; Path=/", "private, no-store", null])
      expect(await read()).toEqual([null, stored, cdn])
    }
  }
})

test("pages carry the CDN Cache-Control; cdnCacheHeader repeats it", async () => {
  const { get } = setup({ "/about": { swr: 5 }, "/blog/**": { swr: 7 } }, () => ({}), {
    cdnCacheHeader: "netlify-cdn-cache-control",
  })
  const value = "public, s-maxage=5, stale-while-revalidate=31536000"
  for (const path of ["/about", "/about"]) {
    const response = await get(path)
    expect([response.headers.get("cache-control"), response.headers.get("netlify-cdn-cache-control")]).toEqual([
      value,
      value,
    ])
  }
  expect((await get("/blog/x")).headers.get("cache-control")).toBe(
    "public, s-maxage=7, stale-while-revalidate=31536000",
  )
})

test("a rule's cache.maxResolveTime ends a fill that does not settle with a 504; the next request runs again", async () => {
  const { get, calls } = setup(
    { "/api/count": { cache: { maxAge: 60, maxResolveTime: 0.05 } } },
    () => new Promise<never>(() => {}) as never,
  )
  const answers = await Promise.all([get("/api/count?slow"), get("/api/count?slow")])
  expect(answers.map((answer) => answer.status)).toEqual([504, 504])
  expect(calls.count).toBe(1)
  expect((await get("/api/count?slow")).status).toBe(504)
  expect(calls.count).toBe(2)
})

test("a Range request is neither read from nor written to a rule cache and gets no CDN header", async () => {
  const { get, calls } = setup({ "/api/count": { swr: 60 }, "/about": { cache: { maxAge: 60 } } }, (n) => ({ n }))
  expect(await (await get("/api/count?range")).json()).toEqual({ n: 1 })
  const partial = await get("/api/count?range", { headers: { range: "bytes=0-3" } })
  expect(await partial.json()).toEqual({ n: 2 })
  expect(partial.headers.get("cache-control")).toBeNull()
  expect(await (await get("/api/count?range")).json()).toEqual({ n: 1 })
  expect(calls.count).toBe(2)
  const ranged = await get("/about?range", { headers: { range: "bytes=0-3" } })
  expect(ranged.status).toBe(200)
  expect(ranged.headers.get("cache-control")).toBeNull()
  expect((await get("/about?range")).headers.get("cache-control")).toContain("s-maxage=60")
})

test("a request with authorization is neither read from nor written to the cache and gets no CDN header, unless varies lists authorization", async () => {
  const user = (name: string) => ({ headers: { authorization: name } })
  const plain = setup({ "/api/count": { swr: 60 } }, (n) => ({ n }))
  await plain.get("/api/count?auth-plain")
  const a = await plain.get("/api/count?auth-plain", user("a"))
  const b = await plain.get("/api/count?auth-plain", user("b"))
  expect([await a.json(), await b.json()]).toEqual([{ n: 2 }, { n: 3 }])
  expect([a.headers.get("cache-control"), b.headers.get("cache-control")]).toEqual([null, null])
  expect(await (await plain.get("/api/count?auth-plain")).json()).toEqual({ n: 1 })

  const keyed = setup({ "/api/count": { cache: { maxAge: 60, varies: ["Authorization"] } } }, (n) => ({ n }))
  const first = await keyed.get("/api/count?auth-keyed", user("a"))
  expect(await (await keyed.get("/api/count?auth-keyed", user("a"))).json()).toEqual({ n: 1 })
  expect(await (await keyed.get("/api/count?auth-keyed", user("b"))).json()).toEqual({ n: 2 })
  expect(first.headers.get("cache-control")).toBeNull()

  const pages = setup({ "/about": { swr: 5 }, "/blog/**": { swr: 7 } }, () => ({}))
  for (const path of ["/about", "/blog/auth"]) {
    expect((await pages.get(path, user("a"))).headers.get("cache-control")).toBeNull()
  }
})

function sessionApp(
  routeRules: Record<string, RouteRule>,
  extra: Partial<Parameters<typeof createAppHandler>[0]> = {},
) {
  const renders = { count: 0, reads: 0 }
  const visitor = (name: string, path: string, file?: string): LazyRoute => ({
    name,
    path,
    ...(file ? { file } : {}),
    children: [],
    component: async () => ({ default: name }),
    ...readsOf({
      value: (_input, { event }) => {
        renders.reads++
        return getCookie(event, "session") ?? event.request.headers.get("authorization") ?? "logged out"
      },
    }),
  })
  const handler = createAppHandler({
    routes: [
      visitor("dashboard", "/dashboard"),
      visitor("blog-slug", "/blog/:slug", "app/pages/blog/[slug].tsx"),
      visitor("blogger", "/blogger"),
      page("about", "/about"),
    ],
    adapter: {
      render: async ({ payload }) => {
        renders.count++
        return { body: `<p>${String(valueOf(payload) ?? "")}</p>` }
      },
    },
    rootId: "r",
    routeRules,
    ...extra,
  })
  const get = (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  return { handler, get, renders }
}

test("a page that signs a cookie on a cache miss runs again for the next visitor", async () => {
  let visits = 0
  const { get } = sessionApp(
    { "/about": { swr: 60 } },
    {
      routes: [
        {
          ...page("about", "/about"),
          ...readsOf({
            value: (_input, { event }) => {
              setCookie(event, "visit", String(++visits), { signed: "a".repeat(32) })
              return visits
            },
          }),
        },
      ],
    },
  )
  for (const visit of [1, 2]) {
    const response = await get("/about?signed")
    expect(response.headers.get("set-cookie")).toContain(`visit=${visit}.`)
    await response.text()
  }
})

test("a page under a caching rule renders on a cache fork: the session never reaches it; authorization runs uncached on the real event", async () => {
  const { get, renders } = sessionApp({ "/dashboard": { swr: 60 } })
  const first = await (await get("/dashboard?fork", { headers: { cookie: "session=alice" } })).text()
  const next = await (await get("/dashboard?fork")).text()
  expect(first).toContain("<p>logged out</p>")
  expect(next).toContain("<p>logged out</p>")
  expect(renders.count).toBe(1)
  expect(await (await get("/dashboard?fork", { headers: { authorization: "Bearer bob" } })).text()).toContain(
    "<p>Bearer bob</p>",
  )
})

test("an event stream under a caching rule answers its first frame at once and gets no cache-control", async () => {
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "events",
        path: "/api/events",
        handler: async () =>
          ({
            default: (event: never) => {
              const stream = createEventStream(event)
              stream.push("hello")
              return stream.send()
            },
          }) as never,
      },
    ]),
    routeRules: { "/api/**": { swr: 60 } },
  })
  const controller = new AbortController()
  const response = await Promise.race([
    handler.fetch(new Request("http://localhost/api/events", { signal: controller.signal })),
    Bun.sleep(200).then(() => undefined),
  ])
  expect(response).toBeDefined()
  expect(response!.headers.get("cache-control")).toBe("no-cache")
  const reader = response!.body!.getReader()
  const frame = await Promise.race([reader.read(), Bun.sleep(200).then(() => undefined)])
  expect(new TextDecoder().decode(frame?.value)).toContain("data: hello")
  await reader.cancel()
  controller.abort()
})

test("a WebSocket route and upgrade requests skip the route-rule caches", async () => {
  let upgrades = 0
  let renders = 0
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: String(++renders) }) },
    rootId: "r",
    serverRoutes: rawRoutes([
      { name: "ws", path: "/api/ws", websocket: true, handler: async () => ({ default: socket() }) as never },
    ]),
    routeRules: { "/api/**": { swr: 60 }, "/about": { swr: 60 } },
  })
  const upgrade = () => (++upgrades, true)
  const upgrading = () =>
    new Request("http://localhost/api/ws", { headers: { upgrade: "websocket", connection: "Upgrade" } })
  await handler.fetch(upgrading(), { upgrade })
  await handler.fetch(upgrading(), { upgrade })
  expect(upgrades).toBe(2)

  await handler.fetch(new Request("http://localhost/about?ws"))
  await handler.fetch(new Request("http://localhost/about?ws", { headers: { upgrade: "WebSocket" } }))
  expect(renders).toBe(2)
})

test("page keys hold the build id: a stored page is a miss under another manifest and a hit under the same one", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-route-cache-"))
  dirs.push(dir)
  mountStorage("route-cache-build", fsDriver({ base: dir }))
  const manifest = (entry: string): Manifest => ({ entry, css: [], routes: {} })
  const rules = { "/about": { cache: { maxAge: 60, base: "route-cache-build" } } }
  const a = sessionApp(rules, { manifest: manifest("/_hamur/a.js") })
  const b = sessionApp(rules, { manifest: manifest("/_hamur/b.js") })
  const again = sessionApp(rules, { manifest: manifest("/_hamur/a.js") })
  expect(await (await a.get("/about")).text()).toContain("/_hamur/a.js")
  expect(await (await b.get("/about")).text()).toContain("/_hamur/b.js")
  expect(b.renders.count).toBe(1)
  expect(await (await again.get("/about")).text()).toContain("/_hamur/a.js")
  expect(again.renders.count).toBe(0)
})

test("a rule's cache.base list writes every tier and answers from a later tier when an earlier one lost the entry", async () => {
  const mem = memoryDriver()
  const redis = memoryDriver()
  mountStorage("route-cache-mem", mem)
  mountStorage("route-cache-redis", redis)
  const { get, calls } = setup(
    { "/api/count": { cache: { maxAge: 60, base: ["route-cache-mem", "route-cache-redis"] } } },
    (n) => ({ n }),
  )
  expect(await (await get("/api/count?tiers")).json()).toEqual({ n: 1 })
  expect([mem.size, redis.size]).toEqual([1, 1])
  await useStorage("route-cache-mem").clear("")
  expect(await (await get("/api/count?tiers")).json()).toEqual({ n: 1 })
  expect(calls.count).toBe(1)
})

test("invalidateRouteCache drops one page and keeps the others", async () => {
  const { get, renders } = sessionApp({ "/blog/**": { swr: 60 } })
  await get("/blog/post-1")
  await get("/blog/post-2")
  expect([renders.count, renders.reads]).toEqual([2, 2])
  await invalidateRouteCache("http://localhost/blog/post-1")
  await get("/blog/post-1")
  await get("/blog/post-2")
  expect([renders.count, renders.reads]).toEqual([3, 3])
  await invalidateRouteCache("http://localhost/about")
  await get("/blog/post-2")
  expect([renders.count, renders.reads]).toEqual([3, 3])
})

test("only an answer from the cached path gets the public CDN header: a middleware answer does not", async () => {
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverMiddleware: [
      {
        name: "me",
        handler: async () =>
          ({
            default: (event: never) =>
              new URL((event as { request: Request }).request.url).pathname === "/api/me"
                ? { user: getCookie(event, "s") }
                : undefined,
          }) as never,
      },
    ],
    routeRules: { "/api/**": { swr: 60 } },
  })
  const me = await handler.fetch(new Request("http://localhost/api/me", { headers: { cookie: "s=alice" } }))
  expect(await me.json()).toEqual({ user: "alice" })
  expect(me.headers.get("cache-control")).toBeNull()
})

test("invalidateRouteCache drops a cached server route", async () => {
  const { get, calls } = setup({ "/api/count": { swr: 60 } }, (n) => ({ n }))
  await get("/api/count?purge")
  await get("/api/count?purge")
  expect(calls.count).toBe(1)
  await invalidateRouteCache("http://localhost/api/count?purge")
  await get("/api/count?purge")
  expect(calls.count).toBe(2)
})

const userMiddleware = [
  {
    name: "user",
    handler: async () => ({ default: eventHandler((event) => void (event.context.user = getCookie(event, "user"))) }),
  },
]

test("a page under swr renders without the context server middleware set for the visitor who filled it", async () => {
  mountStorage("cache", memoryDriver())
  const greeting: LazyRoute = {
    name: "greeting",
    path: "/greeting",
    children: [],
    component: async () => ({ default: "greeting" }),
    ...readsOf({ value: (_input, { event }) => String(event.context.user ?? "guest") }),
  }
  const app = (routeRules: Record<string, RouteRule>) =>
    createAppHandler({
      routes: [greeting],
      adapter: {
        render: async ({ payload }) => ({
          body: `<p>${String(valueOf(payload))}</p>`,
        }),
      },
      rootId: "r",
      serverMiddleware: userMiddleware,
      routeRules,
    })
  const as = async (handler: ReturnType<typeof createAppHandler>, user: string) =>
    (
      await handler.fetch(
        new Request("http://localhost/greeting", { headers: { accept: "text/html", cookie: `user=${user}` } }),
      )
    ).text()
  const cached = app({ "/greeting": { swr: 60 } })
  expect(await as(cached, "alice")).toContain("<p>guest</p>")
  const second = await as(cached, "bob")
  expect(second).toContain("<p>guest</p>")
  expect(second).not.toContain("alice")
  expect(await as(app({}), "alice")).toContain("<p>alice</p>")
})

test("event.context.cacheVariant keys a page rule's entries, and the fork that renders one sees it", async () => {
  mountStorage("cache", memoryDriver())
  let renders = 0
  const greeting: LazyRoute = {
    name: "greeting",
    path: "/greeting",
    children: [],
    component: async () => ({ default: "greeting" }),
    ...readsOf({ value: (_input, { event }) => String(event.context.cacheVariant ?? "none") }),
  }
  const variant = [
    {
      name: "locale",
      handler: async () => ({
        default: eventHandler(
          (event) => void (event.context.cacheVariant = "locale:" + (getCookie(event, "lang") ?? "en")),
        ),
      }),
    },
  ]
  const handler = createAppHandler({
    routes: [greeting],
    adapter: {
      render: async ({ payload }) => ({
        body: `<p>${String(valueOf(payload))} ${++renders}</p>`,
      }),
    },
    rootId: "r",
    serverMiddleware: variant,
    routeRules: { "/greeting": { swr: 60 } },
  })
  const as = async (lang: string) =>
    (
      await handler.fetch(
        new Request("http://localhost/greeting", { headers: { accept: "text/html", cookie: `lang=${lang}` } }),
      )
    ).text()
  expect(await as("fr")).toContain("<p>locale:fr 1</p>")
  expect(await as("en")).toContain("<p>locale:en 2</p>")
  expect(await as("fr")).toContain("<p>locale:fr 1</p>")
  expect(await as("en")).toContain("<p>locale:en 2</p>")
  const entries = (await useStorage("cache").getKeys()).filter((key) => !key.startsWith("tags:"))
  expect(entries).toHaveLength(2)
  const answer = await handler.fetch(
    new Request("http://localhost/greeting", { headers: { accept: "text/html", cookie: "lang=fr" } }),
  )
  expect(answer.headers.get("cache-control")).toBe("private")
})

test("a rule's headers.vary adds its names to the Vary a middleware set", async () => {
  const vary = [
    {
      name: "vary",
      handler: async () => ({
        default: eventHandler((event) => void event.response.headers.append("vary", "Cookie, Accept-Language")),
      }),
    },
  ]
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "<p>x</p>" }) },
    rootId: "r",
    serverMiddleware: vary,
    routeRules: { "/about": { headers: { vary: "accept-language, X-Theme" } } },
  })
  const response = await handler.fetch(new Request("http://localhost/about", { headers: { accept: "text/html" } }))
  const names = (response.headers.get("vary") ?? "").split(",").map((name) => name.trim().toLowerCase())
  expect(["cookie", "accept-language", "x-theme"].map((name) => names.filter((have) => have === name).length)).toEqual([
    1, 1, 1,
  ])
})

test("a cachedHandler route runs without the context server middleware set for the visitor who filled it", async () => {
  mountStorage("cache", memoryDriver())
  let fills = 0
  const me = cachedHandler((event) => ({ run: ++fills, user: event.context.user ?? null }), { maxAge: 60 })
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverMiddleware: userMiddleware,
    serverRoutes: rawRoutes([{ name: "me", path: "/api/me", handler: async () => ({ default: me }) }]),
  })
  const as = async (user: string) =>
    (await handler.fetch(new Request("http://localhost/api/me", { headers: { cookie: `user=${user}` } }))).json()
  expect(await as("alice")).toEqual({ run: 1, user: null })
  expect(await as("bob")).toEqual({ run: 1, user: null })
})

test("a request with an app nonce renders on its own with no-store, fresh or stale, and leaves the stored page in place", async () => {
  mountStorage("cache", memoryDriver())
  const N = "Tk9OQ0Utbm9uY2Utbm9uY2UtMTI="
  const csp = [
    {
      name: "csp",
      handler: async () => ({
        default: eventHandler((event) => void (event.request.headers.has("x-nonce") && (event.context.nonce = N))),
      }),
    },
  ]
  const { get, renders } = sessionApp({ "/about": { cache: { maxAge: 1 } } }, { serverMiddleware: csp })
  const withNonce = async () => {
    const response = await get("/about", { headers: { "x-nonce": "1" } })
    expect(response.headers.get("cache-control")).toBe("no-store")
    expect(await response.text()).toContain(`nonce="${N}"`)
  }
  const T0 = Date.now()
  const entries = async () => (await useStorage("cache").getKeys()).filter((key) => !key.startsWith("tags:"))
  try {
    setSystemTime(new Date(T0))
    const plain = await get("/about")
    expect(plain.headers.get("cache-control")).toStartWith("public, s-maxage=1")
    expect(await plain.text()).not.toContain("nonce=")
    const stored = await entries()
    expect(stored.length).toBe(1)
    await withNonce()
    expect(renders.count).toBe(2)
    await get("/about")
    expect(renders.count).toBe(2)
    setSystemTime(new Date(T0 + 5000))
    await withNonce()
    expect(renders.count).toBe(3)
    await Bun.sleep(0)
    expect(await entries()).toEqual(stored)
  } finally {
    setSystemTime()
  }
})

test("revalidateTag reaches a page under a caching rule by its path:, route: and layout: tags, and a server route by path: and layout:", async () => {
  mountStorage("cache", memoryDriver())
  const { get, renders } = sessionApp({ "/blog/**": { swr: 60 } })
  const both = async () => {
    await get("/blog/tag-a")
    await get("/blog/tag-b?page=2")
  }
  await both()
  await both()
  expect(renders.count).toBe(2)
  await revalidateTag("path:/blog/tag-a")
  await both()
  expect(renders.count).toBe(3)
  await revalidateTag("route:blog-slug")
  await both()
  expect(renders.count).toBe(5)
  await revalidateTag("layout:/blog")
  await both()
  expect(renders.count).toBe(7)
  await revalidateTag(["layout:/about", "route:about", "path:/blog"])
  await both()
  expect(renders.count).toBe(7)

  const api = setup({ "/api/count": { cache: { maxAge: 60, tags: ["counts"] } } }, (n) => ({ n }))
  const count = async () => (await (await api.get("/api/count?tags")).json()) as { n: number }
  expect(await count()).toEqual({ n: 1 })
  expect(await count()).toEqual({ n: 1 })
  await revalidateTag("counts")
  expect(await count()).toEqual({ n: 2 })
  await revalidateTag("layout:/api")
  expect(await count()).toEqual({ n: 3 })
  await revalidateTag("path:/api/count")
  expect(await count()).toEqual({ n: 4 })
  expect(await count()).toEqual({ n: 4 })
})

test("cacheTag in a read tags the page entry; outside a cached render it tags nothing", async () => {
  mountStorage("cache", memoryDriver())
  let count = 0
  const post: LazyRoute = {
    name: "post",
    path: "/post",
    children: [],
    component: async () => ({ default: "post" }),
    ...readsOf({
      value: (_input, { event }) => {
        cacheTag(event, "post-1")
        return ++count
      },
    }),
  }
  const app = (routeRules: Record<string, RouteRule>) =>
    createAppHandler({
      routes: [post],
      adapter: { render: async () => ({ body: "<p>post</p>" }) },
      rootId: "r",
      routeRules,
    })
  const cached = app({ "/post": { swr: 60 } })
  const get = (handler: ReturnType<typeof createAppHandler>) =>
    handler.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } }))
  await get(cached)
  await get(cached)
  expect(count).toBe(1)
  await revalidateTag("post-1")
  await get(cached)
  expect(count).toBe(2)
  expect((await get(app({}))).status).toBe(200)
  expect(count).toBe(3)
})

test("revalidatePath drops a concrete path for every query, a page by its pattern, and a layout prefix with its children but no sibling", async () => {
  mountStorage("cache", memoryDriver())
  const { get, renders } = sessionApp({ "/blog/**": { swr: 60 }, "/blogger": { swr: 60 }, "/about": { swr: 60 } })
  const all = async () => {
    await get("/blog/a?x=1")
    await get("/blog/a?x=2")
    await get("/blog/b")
    await get("/blogger")
    await get("/about")
  }
  await all()
  await all()
  expect(renders.count).toBe(5)

  await revalidatePath("/blog/a")
  await all()
  expect(renders.count).toBe(7)

  await revalidatePath("/blog/a/")
  await all()
  expect(renders.count).toBe(9)

  await revalidatePath("/blog/[slug]", "page")
  await all()
  expect(renders.count).toBe(12)

  await revalidatePath("/blog", "layout")
  await all()
  expect(renders.count).toBe(15)

  await revalidatePath("/blog/", "layout")
  await all()
  expect(renders.count).toBe(18)

  await revalidatePath("/", "layout")
  await all()
  expect(renders.count).toBe(23)

  await expect(revalidatePath("/blog/[id]", "page")).rejects.toThrow(
    diagnostic("HAMUR_E2392", 'revalidatePath("/blog/[id]", "page"): no page has that pattern'),
  )
})

test("revalidatePath reaches a server route by its path and its layout prefix", async () => {
  mountStorage("cache", memoryDriver())
  const api = setup({ "/api/count": { cache: { maxAge: 60 } } }, (n) => ({ n }))
  const count = async () => (await (await api.get("/api/count?path")).json()) as { n: number }
  expect(await count()).toEqual({ n: 1 })
  await revalidatePath("/api/count")
  expect(await count()).toEqual({ n: 2 })
  await revalidatePath("/api", "layout")
  expect(await count()).toEqual({ n: 3 })
  expect(await count()).toEqual({ n: 3 })
})

test("revalidatePath writes the tag of a path with a comma as the implicit tag does", async () => {
  mountStorage("cache", memoryDriver())
  const api = setup({ "/api/**": { cache: { maxAge: 60 } } }, (n) => ({ n }))
  const count = async () => (await (await api.get("/api/count?x")).json()) as { n: number }
  expect(await count()).toEqual({ n: 1 })
  await revalidatePath("/api/a,b")
  expect(await count()).toEqual({ n: 1 })
  await revalidatePath("/api/count")
  expect(await count()).toEqual({ n: 2 })
})

test("profiles, cacheLife and server.cache.defaults reach a page rule", async () => {
  const T0 = new Date("2026-01-01T00:00:00Z").getTime()
  const at = (seconds: number) => setSystemTime(new Date(T0 + seconds * 1000))
  const settle = () => Bun.sleep(20)
  const setupPage = (
    routeRules: Record<string, RouteRule>,
    server: NonNullable<Parameters<typeof createAppHandler>[0]["server"]>,
    shorten = false,
  ) => {
    mountStorage("cache", memoryDriver())
    const count = { reads: 0 }
    const post: LazyRoute = {
      name: "post",
      path: "/post",
      children: [],
      component: async () => ({ default: "post" }),
      ...readsOf({
        value: (_input, { event }) => {
          if (shorten) cacheLife(event, "seconds")
          return ++count.reads
        },
      }),
    }
    const handler = createAppHandler({
      routes: [post],
      adapter: { render: async () => ({ body: "<p>post</p>" }) },
      rootId: "r",
      routeRules,
      server,
    })
    return {
      count,
      get: () => handler.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } })),
    }
  }
  try {
    at(0)
    const short = setupPage({ "/post": { cache: "hours" } }, {}, true)
    await short.get()
    at(0.5)
    await short.get()
    await settle()
    expect(short.count.reads).toBe(1)
    at(2)
    const fromEntry = await short.get()
    await settle()
    expect(short.count.reads).toBe(2)
    expect(fromEntry.headers.get("cache-control")).toBe("public, s-maxage=1, stale-while-revalidate=59")

    at(0)
    const kept = setupPage({ "/post": { cache: "hours" } }, {})
    await kept.get()
    at(2)
    await kept.get()
    await settle()
    expect(kept.count.reads).toBe(1)

    at(0)
    const defaults = setupPage({ "/post": { swr: true } }, { cache: { defaults: { maxAge: 30 } } })
    const first = await defaults.get()
    expect(first.headers.get("cache-control")).toBe("public, s-maxage=30, stale-while-revalidate=31536000")
    at(29)
    await defaults.get()
    await settle()
    expect(defaults.count.reads).toBe(1)
    at(31)
    await defaults.get()
    await settle()
    expect(defaults.count.reads).toBe(2)

    at(0)
    const client = setupPage(
      { "/post": { swr: "blog" } },
      { cache: { profiles: { blog: { maxAge: 60, staleMaxAge: 120, clientMaxAge: 10 } } } },
    )
    expect((await client.get()).headers.get("cache-control")).toBe(
      "public, max-age=10, s-maxage=60, stale-while-revalidate=120",
    )
    expect((await client.get()).headers.get("cache-control")).toBe(
      "public, max-age=10, s-maxage=60, stale-while-revalidate=120",
    )
  } finally {
    setSystemTime()
  }
})

test("on netlify an isr answer gets Netlify's durable CDN header and the function keeps no cache; on vercel it keeps one only for a request that came through no prerender function", async () => {
  const netlify = setup({ "/api/count": { isr: 60 }, "/about": { isr: true } }, (n) => ({ n }), {
    cdnCacheHeader: "netlify-cdn-cache-control",
    runtime: { name: "netlify" },
  })
  const first = await netlify.get("/api/count")
  expect(await first.json()).toEqual({ n: 1 })
  expect(first.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate")
  expect(first.headers.get("netlify-cdn-cache-control")).toBe(
    "public, durable, s-maxage=60, stale-while-revalidate=31536000",
  )
  expect(await (await netlify.get("/api/count")).json()).toEqual({ n: 2 })
  const page = await netlify.get("/about")
  expect(page.headers.get("cache-control")).toBe("public, max-age=0, must-revalidate")
  expect(page.headers.get("netlify-cdn-cache-control")).toBe(
    "public, durable, s-maxage=31536000, stale-while-revalidate=31536000",
  )
  const ranged = await netlify.get("/api/count", { headers: { range: "bytes=0-3" } })
  expect(ranged.headers.get("netlify-cdn-cache-control")).toBeNull()

  for (const platformKept of [true, false]) {
    mountStorage("cache", memoryDriver())
    const vercel = setup({ "/api/count": { isr: 60 } }, (n) => ({ n }), { runtime: { name: "vercel" }, platformKept })
    await vercel.get("/api/count")
    expect(await (await vercel.get("/api/count")).json()).toEqual({ n: platformKept ? 2 : 1 })
  }

  const bun = setup({ "/api/count": { isr: 60 } }, (n) => ({ n }), { runtime: { name: "bun" } })
  const kept = await bun.get("/api/count?bun")
  expect(kept.headers.get("cache-control")).toBe("public, s-maxage=60, stale-while-revalidate=31536000")
  expect(await (await bun.get("/api/count?bun")).json()).toEqual({ n: 1 })
})

test("a seed answers a miss under the request's key, ages from its mtime, and revalidatePath reaches it", async () => {
  mountStorage("cache", memoryDriver())
  const body = new TextEncoder().encode('{"n":"seed"}')
  const asked: string[] = []
  const isrSeeds = async (path: string): Promise<CacheSeed | undefined> => {
    asked.push(path)
    return path === "/api/count"
      ? { status: 200, headers: [["content-type", "application/json"]], body, mtime: Date.now() - 10_000 }
      : undefined
  }
  const { get, calls } = setup({ "/api/count": { isr: 5 } }, (n) => ({ n }), { runtime: { name: "bun" }, isrSeeds })
  const settled = async (host: string) => {
    let value: unknown
    for (let tries = 0; tries < 400; tries++) {
      value = await (await get(`http://${host}/api/count`)).json()
      if ((value as { n: unknown }).n !== "seed") break
      await Bun.sleep(5)
    }
    return value
  }
  expect(await (await get("http://a.example/api/count")).json()).toEqual({ n: "seed" })
  expect(await settled("a.example")).toEqual({ n: 1 })
  expect(await (await get("http://b.example/api/count")).json()).toEqual({ n: "seed" })
  expect(await settled("b.example")).toEqual({ n: 2 })
  expect(await (await get("http://a.example/api/count?q=1")).json()).toEqual({ n: 3 })
  expect(calls.count).toBe(3)
  expect(asked).toEqual(["/api/count", "/api/count"])
  await revalidatePath("/api/count")
  const before = calls.count
  const fresh = await (await get("http://b.example/api/count")).json()
  expect(fresh).toEqual({ n: before + 1 })
})

function seeded(tags?: string[], mtime = Date.now() - 10_000) {
  const asked: string[] = []
  const isrSeeds = async (path: string): Promise<CacheSeed | undefined> => {
    asked.push(path)
    return {
      status: 200,
      headers: [["content-type", "application/json"]],
      body: new TextEncoder().encode('{"n":"seed"}'),
      mtime,
      ...(tags ? { tags } : {}),
    }
  }
  return { asked, isrSeeds }
}

test("a key is seeded once: concurrent first requests read one seed, and a refresh that failed and evicted is not replaced by the seed", async () => {
  mountStorage("cache", memoryDriver())
  const { asked, isrSeeds } = seeded(undefined, Date.now())
  let failing = false
  const { get } = setup(
    { "/api/count": { isr: 60 } },
    (n) => (failing ? new Response("down", { status: 500 }) : { n }),
    { runtime: { name: "bun" }, isrSeeds },
  )
  await Promise.all([get("http://once.example/api/count"), get("http://once.example/api/count")])
  expect(asked).toEqual(["/api/count"])
  await revalidatePath("/api/count")
  failing = true
  expect((await get("http://once.example/api/count")).status).toBe(500)
  failing = false
  const after = await (await get("http://once.example/api/count")).json()
  expect(after).not.toEqual({ n: "seed" })
  expect(asked).toEqual(["/api/count"])
})

test("a seed carries the tags of its prerender, and revalidateTag of one reaches it", async () => {
  mountStorage("cache", memoryDriver())
  const { isrSeeds } = seeded(["posts"], Date.now())
  const { get, calls } = setup({ "/api/count": { isr: 60 } }, (n) => ({ n }), { runtime: { name: "bun" }, isrSeeds })
  expect(await (await get("http://tags.example/api/count")).json()).toEqual({ n: "seed" })
  expect(await (await get("http://tags.example/api/count")).json()).toEqual({ n: "seed" })
  await revalidateTag("posts")
  expect(await (await get("http://tags.example/api/count")).json()).toEqual({ n: calls.count })
  expect(calls.count).toBe(1)
})

test("the prerender of an isr page renders on a cache fill and hands over the tags its read added", async () => {
  const post: LazyRoute = {
    name: "post",
    path: "/post",
    children: [],
    component: async () => ({ default: "post" }),
    ...readsOf({
      value: (_input, { event }) => {
        cacheTag(event, "post-1")
        return 1
      },
    }),
  }
  const handler = createAppHandler({
    routes: [post],
    adapter: { render: async () => ({ body: "<p>post</p>" }) },
    rootId: "r",
    routeRules: { "/post": { isr: 60 } },
  })
  const asked = markPrerender(new Request("http://localhost/post", { headers: { accept: "text/html" } }))
  const tags = collectCacheTags(asked)
  expect((await handler.fetch(asked)).status).toBe(200)
  expect(tags).toEqual(["post-1"])
})

test("a request with a header the rule varies on, or one a when condition tests, never reads the seed", async () => {
  mountStorage("cache", memoryDriver())
  const varied = seeded(undefined, Date.now())
  const one = setup({ "/api/count": { isr: 60, cache: { varies: ["accept-language"] } } }, (n) => ({ n }), {
    runtime: { name: "bun" },
    isrSeeds: varied.isrSeeds,
  })
  expect(
    await (await one.get("http://varies.example/api/count", { headers: { "accept-language": "de" } })).json(),
  ).toEqual({ n: 1 })
  expect(varied.asked).toEqual([])
  expect(await (await one.get("http://varies.example/api/count")).json()).toEqual({ n: "seed" })
  expect(varied.asked).toEqual(["/api/count"])

  const tested = seeded(undefined, Date.now())
  const two = setup(
    {
      "/api/count": [{ when: { has: [{ type: "cookie", key: "beta" }] }, headers: { "x-beta": "1" } }],
      "/api/**": { isr: 60 },
    } as never,
    (n) => ({ n }),
    { runtime: { name: "bun" }, isrSeeds: tested.isrSeeds },
  )
  expect(await (await two.get("http://when.example/api/count", { headers: { cookie: "session=a" } })).json()).toEqual({
    n: 1,
  })
  expect(tested.asked).toEqual([])
})

test("a seed whose tag was revalidated after its build is not planted; the request renders", async () => {
  mountStorage("cache", memoryDriver())
  const { asked, isrSeeds } = seeded(undefined, Date.now() - 10_000)
  const { get } = setup({ "/api/count": { isr: 60 } }, (n) => ({ n }), { runtime: { name: "bun" }, isrSeeds })
  await revalidatePath("/api/count")
  expect(await (await get("http://early.example/api/count")).json()).toEqual({ n: 1 })
  expect(asked).toEqual(["/api/count"])
})

test("invalidateRouteCache of a path nobody asked for yet, here or on another instance, keeps its seed from being planted", async () => {
  for (const invalidate of [
    invalidateRouteCache,
    (url: string) => applyCacheInvalidation("invalidateRouteCache", [url]),
  ]) {
    mountStorage("cache", memoryDriver())
    const { isrSeeds } = seeded()
    const { get } = setup({ "/api/count": { isr: 60 } }, (n) => ({ n }), { runtime: { name: "bun" }, isrSeeds })
    await invalidate("http://unasked.example/api/count")
    expect(await (await get("http://unasked.example/api/count")).json()).toEqual({ n: 1 })
    expect(await (await get("http://unasked.example/api/count")).json()).toEqual({ n: 1 })
  }
})

test("a cached answer carries its entry's tags in the preset's tag header, explicit first and the deepest layout first", async () => {
  mountStorage("cache", memoryDriver())
  const api = setup(
    { "/api/count": { cache: { maxAge: 60, tags: ["counts"] } }, "/about": { cache: { maxAge: 60, tags: ["pages"] } } },
    (n) => ({ n }),
    { cdnTagHeader: "netlify-cache-tag", runtime: { name: "netlify" } },
  )
  const tagged = "counts,path:/api/count,layout:/api/count,layout:/api,layout:/"
  expect((await api.get("/api/count?c624")).headers.get("netlify-cache-tag")).toBe(tagged)
  expect((await api.get("/api/count?c624")).headers.get("netlify-cache-tag")).toBe(tagged)
  expect((await api.get("/about?c624")).headers.get("netlify-cache-tag")).toBe(
    "pages,path:/about,route:about,layout:/about,layout:/",
  )
  expect((await api.get("/api/count?c624", { method: "HEAD" })).headers.get("netlify-cache-tag")).toBe(tagged)
  const bare = setup({ "/api/count": { cache: { maxAge: 60 } } }, (n) => ({ n }))
  expect((await bare.get("/api/count?c624-bare")).headers.has("netlify-cache-tag")).toBe(false)
})

test("an answer from no cache, one that sets a cookie and a private one carry no tag header", async () => {
  mountStorage("cache", memoryDriver())
  const options = { cdnTagHeader: "netlify-cache-tag", runtime: { name: "netlify" } }
  expect((await setup({}, (n) => ({ n }), options).get("/api/count?c624-none")).headers.has("netlify-cache-tag")).toBe(
    false,
  )
  const cookie = setup(
    { "/api/count": { cache: { maxAge: 60, tags: ["counts"] } } },
    () => new Response("x", { headers: { "set-cookie": "a=b" } }),
    options,
  )
  expect((await cookie.get("/api/count?c624-cookie")).headers.has("netlify-cache-tag")).toBe(false)
  const personal = setup(
    { "/api/count": { cache: { maxAge: 60, tags: ["counts"] }, headers: { "cache-control": "private, max-age=60" } } },
    (n) => ({ n }),
    options,
  )
  const answer = await personal.get("/api/count?c624-private")
  expect([answer.headers.get("cache-control"), answer.headers.has("netlify-cache-tag")]).toEqual([
    "private, max-age=60",
    false,
  ])
})

test("tags past the host's limit are cut from the end with one warning per route", async () => {
  mountStorage("cache", memoryDriver())
  const lines: string[] = []
  const tags = Array.from({ length: 130 }, (_, i) => `t${i}`)
  const api = setup({ "/api/count": { cache: { maxAge: 60, tags } } }, (n) => ({ n }), {
    cdnTagHeader: "vercel-cache-tag",
    runtime: { name: "vercel" },
    writeLine: (_level, line) => lines.push(line),
  })
  const first = await api.get("/api/count?c624-a")
  await api.get("/api/count?c624-b")
  expect(first.headers.get("vercel-cache-tag")!.split(",")).toEqual(tags.slice(0, 128))
  const warned = lines.filter((line) => line.includes("Cache tags of"))
  expect(warned).toHaveLength(1)
  expect(warned[0]).toContain(
    diagnostic("HAMUR_W2024", "Cache tags of /api/count pass the vercel limit of 128; the last 6 are not sent"),
  )
})

test("an isr page on netlify, which only the CDN keeps, carries its implicit tags and those its read added", async () => {
  mountStorage("cache", memoryDriver())
  let count = 0
  const posts = defineCachedFunction(async () => ["a"], { maxAge: 60, tags: ["posts"] })
  const post: LazyRoute = {
    name: "post",
    path: "/post",
    children: [],
    component: async () => ({ default: "post" }),
    ...readsOf({
      value: async (_input, { event }) => {
        cacheTag(event, "post-1")
        count++
        return await posts()
      },
    }),
  }
  const handler = createAppHandler({
    routes: [post],
    adapter: { render: async () => ({ body: "<p>post</p>" }) },
    rootId: "r",
    routeRules: { "/post": { isr: 60 } },
    runtime: { name: "netlify" },
    cdnTagHeader: "netlify-cache-tag",
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
  })
  const get = () => handler.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } }))
  for (let i = 1; i <= 2; i++) {
    const response = await get()
    expect(response.headers.get("netlify-cdn-cache-control")).toContain("durable")
    expect(response.headers.get("netlify-cache-tag")).toBe("post-1,posts,path:/post,route:post,layout:/post,layout:/")
    expect(count).toBe(i)
  }
})

test("an isr answer on vercel carries no vercel-cache-tag, since Vercel reads no ISR answer's headers; a swr answer there does", async () => {
  mountStorage("cache", memoryDriver())
  const options = { cdnTagHeader: "vercel-cache-tag", runtime: { name: "vercel" } }
  const isr = setup({ "/api/count": { isr: 60 } }, (n) => ({ n }), { ...options, platformKept: true })
  expect((await isr.get("/api/count?c624-isr")).headers.has("vercel-cache-tag")).toBe(false)
  const swr = setup({ "/api/count": { swr: 60 } }, (n) => ({ n }), options)
  expect((await swr.get("/api/count?c624-swr")).headers.get("vercel-cache-tag")).toBe(
    "path:/api/count,layout:/api/count,layout:/api,layout:/",
  )
})

test("the cache status header: MISS, HIT, BYPASS for range and authorization, no header on a POST, and none when it is off", async () => {
  const withStatus = (rules: Record<string, RouteRule>, statusHeader: boolean | string | undefined = true) => {
    const calls = { count: 0 }
    const handler = createAppHandler({
      routes,
      adapter: { render: async () => ({ body: "<p>x</p>" }) },
      rootId: "r",
      serverRoutes: rawRoutes([
        {
          name: "count",
          path: "/api/count",
          handler: async () => ({ default: () => ({ n: ++calls.count }) }) as never,
        },
      ]),
      routeRules: rules,
      server: statusHeader === undefined ? {} : { cache: { statusHeader } },
    })
    return (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  }
  const status = (response: Response, name = "x-hamur-cache") => response.headers.get(name)

  const on = withStatus({ "/api/count": { swr: 60 }, "/about": { swr: 60 } })
  expect(status(await on("/api/count?status"))).toBe("MISS")
  expect(status(await on("/api/count?status"))).toBe("HIT")
  expect(status(await on("/api/count?status", { method: "HEAD" }))).toBe("MISS")
  expect(status(await on("/api/count?status", { method: "HEAD" }))).toBe("HIT")
  expect(status(await on("/api/count?status", { headers: { range: "bytes=0-3" } }))).toBe("BYPASS")
  expect(status(await on("/api/count?status", { headers: { authorization: "a" } }))).toBe("BYPASS")
  expect(status(await on("/api/count?status", { method: "POST" }))).toBeNull()
  expect(status(await on("/about?status", { headers: { accept: "text/html" } }))).toBe("MISS")
  expect(status(await on("/about?status", { headers: { accept: "text/html" } }))).toBe("HIT")
  expect(status(await on("/about?status", { headers: { accept: "text/html", range: "bytes=0-3" } }))).toBe("BYPASS")

  const keyed = withStatus({ "/api/count": { cache: { maxAge: 60, varies: ["Authorization"] } } })
  expect(status(await keyed("/api/count?keyed", { headers: { authorization: "a" } }))).toBe("MISS")

  const uncached = withStatus({ "/api/count": {} })
  expect(status(await uncached("/api/count?none"))).toBeNull()

  const off = withStatus({ "/api/count": { swr: 60 } }, false)
  expect(status(await off("/api/count?off"))).toBeNull()
  expect(status(await off("/api/count?off", { headers: { range: "bytes=0-3" } }))).toBeNull()

  const rule = withStatus({ "/api/count": { cache: { maxAge: 60, statusHeader: "x-rule" } } }, false)
  expect(status(await rule("/api/count?rule"), "x-rule")).toBe("MISS")
  expect(status(await rule("/api/count?rule"))).toBeNull()
})

test("sendCacheControl sends the Cache-Control a route rule with the same options sends, on GET and HEAD alike", async () => {
  mountStorage("cache", memoryDriver())
  const build = (send: boolean | undefined, body: () => Response | object = () => ({ ok: true })) => {
    const cached = cachedHandler(() => body(), {
      maxAge: 60,
      swr: true,
      staleMaxAge: 30,
      ...(send === undefined ? {} : { sendCacheControl: send }),
      varies: ["accept-language"],
    })
    const handler = createAppHandler({
      routes,
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      serverRoutes: rawRoutes([{ name: "c", path: "/api/c", handler: async () => ({ default: cached }) }]),
      cdnCacheHeader: "netlify-cdn-cache-control",
    })
    return (init?: RequestInit) => handler.fetch(new Request(`http://localhost/api/c?c631=${++runs}`, init))
  }
  const rule = setup(
    { "/api/count": { cache: { maxAge: 60, swr: true, staleMaxAge: 30, varies: ["accept-language"] } } },
    () => ({}),
    { cdnCacheHeader: "netlify-cdn-cache-control" },
  )
  const expected = await rule.get("/api/count?c631-rule")
  const value = "public, s-maxage=60, stale-while-revalidate=30"
  expect(expected.headers.get("cache-control")).toBe(value)

  const on = build(true)
  for (const method of ["GET", "HEAD", "GET"]) {
    const response = await on({ method })
    expect(response.headers.get("cache-control")).toBe(expected.headers.get("cache-control"))
    expect(response.headers.get("netlify-cdn-cache-control")).toBe(expected.headers.get("netlify-cdn-cache-control"))
    expect(response.headers.get("vary")).toBe(expected.headers.get("vary"))
  }

  expect((await build(undefined)()).headers.get("cache-control")).toBeNull()
  expect((await build(false)()).headers.get("cache-control")).toBeNull()
  expect(
    (await build(true, () => new Response("x", { headers: { "cache-control": "private" } }))()).headers.get(
      "cache-control",
    ),
  ).toBe("private")
  expect(
    (await build(true, () => new Response("x", { headers: { "set-cookie": "a=b" } }))()).headers.get("cache-control"),
  ).toBeNull()
  expect((await build(true, () => new Response("x", { status: 404 }))()).headers.get("cache-control")).toBeNull()
  expect((await on({ headers: { range: "bytes=0-1" } })).headers.get("cache-control")).toBeNull()
})

test("a rule's cache.allowQuery and cache.allowCookies key the entry, strip the rest and send Vary: Cookie on GET and HEAD alike", async () => {
  mountStorage("cache", memoryDriver())
  const seen: string[] = []
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "k",
        path: "/api/k",
        handler: async () => ({
          default: eventHandler(
            (event) => (
              seen.push(`${event.url.search}|${event.request.headers.get("cookie") ?? ""}`),
              { n: seen.length }
            ),
          ),
        }),
      },
    ]),
    routeRules: { "/api/k": { cache: { maxAge: 60, allowQuery: ["page"], allowCookies: ["theme"] } } },
  })
  const get = (path: string, init?: RequestInit) => handler.fetch(new Request(`http://localhost${path}`, init))
  const first = await get("/api/k?page=2&utm=x", { headers: { cookie: "session=a; theme=dark" } })
  const second = await get("/api/k?utm=y&page=2", { headers: { cookie: "theme=dark; session=b" } })
  expect(await second.json()).toEqual(await first.json())
  expect(seen).toEqual(["?page=2|theme=dark"])
  const head = await get("/api/k?page=2", { method: "HEAD", headers: { cookie: "theme=dark" } })
  const again = await get("/api/k?page=2", { headers: { cookie: "theme=dark" } })
  for (const name of ["vary", "cache-control"]) expect(head.headers.get(name)).toBe(again.headers.get(name))
  expect(again.headers.get("vary")).toBe("Cookie")
  expect(seen).toHaveLength(2)
  await get("/api/k?page=2", { headers: { cookie: "theme=light" } })
  expect(seen).toEqual(["?page=2|theme=dark", "?page=2|theme=dark", "?page=2|theme=light"])
})

test("a page rule's allowQuery shares one rendered page between queries that differ in other parameters", async () => {
  mountStorage("cache", memoryDriver())
  let renders = 0
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: `<p>${++renders}</p>` }) },
    rootId: "r",
    routeRules: { "/about": { cache: { maxAge: 60, allowQuery: ["page"] } } },
  })
  const get = (path: string) => handler.fetch(new Request(`http://localhost${path}`))
  await get("/about?page=1&utm=a")
  await get("/about?utm=b&page=1")
  expect(renders).toBe(1)
  await get("/about?page=2")
  expect(renders).toBe(2)
})

test("with cache:pages on fs, page entries land in fs and function entries in memory; revalidatePath reaches the page there", async () => {
  mountStorage("cache", memoryDriver())
  const dir = await mkdtemp(join(tmpdir(), "hamur-cache-pages-"))
  dirs.push(dir)
  mountStorage("cache:pages", fsDriver({ base: dir }))
  try {
    const { get, renders } = sessionApp({ "/blog/**": { swr: 60 } })
    const posts = defineCachedFunction(async () => ["a"], { maxAge: 60 })
    await get("/blog/kinds")
    await posts()
    expect((await useStorage("cache:pages").getKeys("handlers")).length).toBe(1)
    expect(await useStorage("cache").getKeys("handlers")).toEqual([])
    expect(await useStorage("cache").getKeys("functions")).toEqual(await posts.resolveKeys())
    await get("/blog/kinds")
    expect(renders.count).toBe(1)
    await revalidatePath("/blog/kinds")
    await get("/blog/kinds")
    expect(renders.count).toBe(2)
  } finally {
    await unmountStorage("cache:pages")
  }
})

test("a test driver on cache:handlers records the set of a cached server route; pages stay on cache", async () => {
  mountStorage("cache", memoryDriver())
  const inner = memoryDriver()
  const sets: string[] = []
  mountStorage("cache:handlers", {
    getItem: (key) => inner.getItem(key),
    setItem: (key, value, expires) => (sets.push(key), inner.setItem(key, value, expires)),
    hasItem: (key) => inner.hasItem(key),
    removeItem: (key) => inner.removeItem(key),
    getKeys: (prefix) => inner.getKeys(prefix),
    clear: (prefix) => inner.clear(prefix),
  })
  try {
    const { get, calls } = setup({ "/api/count": { swr: 60 }, "/about": { swr: 60 } }, (n) => ({ n }))
    expect(await (await get("/api/count?recorded")).json()).toEqual({ n: 1 })
    expect(await (await get("/api/count?recorded")).json()).toEqual({ n: 1 })
    expect(calls.count).toBe(1)
    expect(sets.filter((key) => key.startsWith("handlers:"))).toHaveLength(1)
    await get("/about")
    expect(sets.filter((key) => key.startsWith("handlers:"))).toHaveLength(1)
    expect((await useStorage("cache").getKeys("handlers")).length).toBe(1)
    await invalidateRouteCache("http://localhost/api/count?recorded")
    expect(await useStorage("cache:handlers").getKeys("handlers")).toEqual([])
  } finally {
    await unmountStorage("cache:handlers")
  }
})

test("an swr page whose read calls noStore() renders on each request and answers private, no-store with no rule, CDN or tag header", async () => {
  mountStorage("cache", memoryDriver())
  let count = 0
  const post: LazyRoute = {
    name: "post",
    path: "/post",
    children: [],
    component: async () => ({ default: "post" }),
    ...readsOf({ value: () => (noStore(), ++count) }),
  }
  const handler = createAppHandler({
    routes: [post],
    adapter: { render: async () => ({ body: "<p>post</p>" }) },
    rootId: "r",
    routeRules: { "/post": { swr: 60, headers: { "cache-control": "public, max-age=600" } } },
    cdnCacheHeader: "cdn-cache-control",
    cdnTagHeader: "cache-tag",
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
  })
  for (let i = 1; i <= 2; i++) {
    const response = await handler.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } }))
    expect([
      response.status,
      response.headers.get("cache-control"),
      response.headers.get("cdn-cache-control"),
      response.headers.get("cache-tag"),
    ]).toEqual([200, "private, no-store", null, null])
    expect(count).toBe(i)
  }
})

test("noStore in a cached function a read calls leaves an swr page unstored and a page with no rule private, no-store", async () => {
  mountStorage("cache", memoryDriver())
  const runs = { page: 0, cached: 0 }
  const latest = defineCachedFunction(async () => (noStore(), ++runs.cached), { maxAge: 60 })
  const post: LazyRoute = {
    name: "post",
    path: "/post",
    children: [],
    component: async () => ({ default: "post" }),
    ...readsOf({ value: async () => (++runs.page, await latest()) }),
  }
  const app = (routeRules: Record<string, RouteRule>) =>
    createAppHandler({
      routes: [post],
      adapter: { render: async () => ({ body: "<p>post</p>" }) },
      rootId: "r",
      routeRules,
      asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    })
  const get = async (handler: ReturnType<typeof createAppHandler>) =>
    (await handler.fetch(new Request("http://localhost/post", { headers: { accept: "text/html" } }))).headers.get(
      "cache-control",
    )
  const cached = app({ "/post": { swr: 60 } })
  expect([await get(cached), await get(cached)]).toEqual(["private, no-store", "private, no-store"])
  expect(runs).toEqual({ page: 2, cached: 2 })
  expect(await get(app({}))).toBe("private, no-store")
  expect(runs).toEqual({ page: 3, cached: 3 })
})

test("the prerender of a page whose read calls noStore fails", async () => {
  const post: LazyRoute = {
    name: "post",
    path: "/post",
    children: [],
    component: async () => ({ default: "post" }),
    ...readsOf({ value: (_input, { event }) => (noStore(event), 1) }),
  }
  const handler = createAppHandler({
    routes: [post],
    adapter: { render: async () => ({ body: "<p>post</p>" }) },
    rootId: "r",
    server: { logLevel: "silent" },
  })
  const response = await handler.fetch(
    markPrerender(new Request("http://localhost/post", { headers: { accept: "text/html" } })),
  )
  expect(response.status).toBe(500)
  await response.body?.cancel()
})

test("a rule's cache.staleIfError and a sendCacheControl handler's staleIfError add stale-if-error to Cache-Control", async () => {
  mountStorage("cache", memoryDriver())
  const rule = setup({ "/api/count": { cache: { maxAge: 10, staleIfError: 600 } } }, () => ({}))
  for (const path of ["/api/count?c642", "/api/count?c642"])
    expect((await rule.get(path)).headers.get("cache-control")).toBe(
      "public, s-maxage=10, stale-while-revalidate=31536000, stale-if-error=600",
    )
  const plain = setup({ "/api/count": { cache: { maxAge: 10 } } }, () => ({}))
  expect((await plain.get("/api/count?c642-plain")).headers.get("cache-control")).toBe(
    "public, s-maxage=10, stale-while-revalidate=31536000",
  )

  const cached = cachedHandler(() => ({ ok: true }), {
    maxAge: 60,
    staleMaxAge: 30,
    staleIfError: 600,
    sendCacheControl: true,
  })
  const handler = createAppHandler({
    routes,
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes([{ name: "c", path: "/api/c", handler: async () => ({ default: cached }) }]),
  })
  expect((await handler.fetch(new Request("http://localhost/api/c?c642"))).headers.get("cache-control")).toBe(
    "public, s-maxage=60, stale-while-revalidate=30, stale-if-error=600",
  )
})

test("an entry staleIfError serves for a failed fill is sent with s-maxage=0, keeping stale-if-error", async () => {
  mountStorage("cache", memoryDriver())
  const T0 = Date.UTC(2026, 0, 1)
  try {
    setSystemTime(new Date(T0))
    const { get, calls } = setup(
      { "/api/count": { cache: { maxAge: 10, swr: false, staleIfError: 600, statusHeader: true } } },
      (n) => {
        if (n > 1) throw new Error("down")
        return { n }
      },
    )
    const first = await get("/api/count?c642-rescue")
    expect([first.headers.get("x-hamur-cache"), first.headers.get("cache-control")]).toEqual([
      "MISS",
      "public, s-maxage=10, stale-if-error=600",
    ])
    setSystemTime(new Date(T0 + 11000))
    const rescued = await get("/api/count?c642-rescue")
    expect([
      rescued.status,
      await rescued.json(),
      rescued.headers.get("x-hamur-cache"),
      rescued.headers.get("cache-control"),
    ]).toEqual([200, { n: 1 }, "STALE", "public, s-maxage=0, stale-if-error=600"])
    expect(calls.count).toBe(2)
  } finally {
    setSystemTime()
  }
})

describe("bypassCache", () => {
  const post: LazyRoute = {
    name: "post",
    path: "/post",
    children: [],
    component: async () => ({ default: "post" }),
    ...readsOf({
      value: (_input, { event }) => ({ n: ++renders.page, draft: useDraftMode(event).enabled }),
    }),
  }
  const renders = { page: 0, api: 0, fn: 0 }
  const previewing = (event: { request: Request }) => event.request.headers.get("x-preview") === "1"

  function previewApp(options: Partial<Parameters<typeof createAppHandler>[0]> = {}) {
    mountStorage("cache", memoryDriver())
    Object.assign(renders, { page: 0, api: 0, fn: 0 })
    const read = defineHandler({ method: "GET", cache: { maxAge: 60 }, handler: () => ++renders.fn })
    const handler = createAppHandler({
      routes: [post],
      adapter: {
        render: async ({ payload }) => ({
          body: `<p>${JSON.stringify(valueOf(payload))}|${String("draft" in payload)}</p>`,
        }),
      },
      rootId: "r",
      server: { logLevel: "silent", cache: { statusHeader: true } },
      serverRoutes: rawRoutes([
        {
          name: "count",
          path: "/api/count",
          handler: async () => ({ default: () => ({ n: ++renders.api }) }) as never,
        },
      ]),
      serverFunctions: new Map([
        ["read", { name: "todo.read", label: "todo.ts#read", method: read.method, load: async () => read }],
      ]),
      ...options,
    } as Parameters<typeof createAppHandler>[0])
    const get = (path: string, preview = false) =>
      handler.fetch(
        new Request(`http://localhost${path}`, {
          headers: {
            ...(path.startsWith("/api/") || path.startsWith("/_hamur/") ? {} : { accept: "text/html" }),
            ...(preview ? { "x-preview": "1" } : {}),
          },
        }),
      )
    return { handler, get }
  }

  test("called in a request hook on an swr page with a stored entry it renders fresh, stores nothing and answers private, no-store", async () => {
    const { handler, get } = previewApp({
      routeRules: { "/post": { swr: 3600 } },
      cdnTagHeader: "netlify-cache-tag",
      runtime: { name: "netlify" },
      lifetime: "request",
      startup: "request",
    })
    handler.hooks.hook("request", (event) => {
      if (previewing(event)) bypassCache(event)
    })
    const late: unknown[] = []
    handler.hooks.hook("beforeResponse", (event) => {
      try {
        bypassCache(event)
      } catch (error) {
        late.push((error as Error).message)
      }
    })
    const first = await get("/post")
    expect(await first.text()).toContain(`<p>{"n":1,"draft":false}|false</p>`)
    expect(first.headers.get("cache-control")).toStartWith("public, s-maxage=3600")
    expect(first.headers.has("netlify-cache-tag")).toBe(true)

    const preview = await get("/post", true)
    expect(await preview.text()).toContain(`<p>{"n":2,"draft":false}|false</p>`)
    expect(preview.headers.get("cache-control")).toBe("private, no-store")
    expect(preview.headers.get("x-hamur-cache")).toBe("BYPASS")
    expect(preview.headers.has("netlify-cache-tag")).toBe(false)
    expect(preview.headers.has("netlify-cdn-cache-control")).toBe(false)
    expect(preview.headers.has("etag")).toBe(false)
    expect(preview.headers.getSetCookie()).toEqual([])

    const after = await get("/post")
    expect(await after.text()).toContain(`<p>{"n":1,"draft":false}|false</p>`)
    expect(after.headers.get("x-hamur-cache")).toBe("HIT")
    expect(late).toContain(
      diagnostic(
        "HAMUR_E2486",
        "bypassCache() ran on /post after its cache was looked up; call it in the tenant source's gate, a request hook or a request step",
      ),
    )
  })

  test("called in a request step it skips a GET route's rule cache and a handler's cache, and stores neither", async () => {
    const step = defineMiddleware(({ event }) => {
      if (previewing(event)) bypassCache(event)
      return undefined
    })
    const { get } = previewApp({
      routeRules: { "/api/count": { swr: 3600 } },
      serverRoot: [{ door: "preview.ts", kind: "module", server: { middleware: [step] } }],
    } as never)
    const fn = `/_hamur/fn/read?input=${encodeURIComponent(stringify(1))}`
    await get("/api/count")
    await get(fn)
    const api = await get("/api/count", true)
    expect([await api.json(), api.headers.get("cache-control"), api.headers.get("x-hamur-cache")]).toEqual([
      { n: 2 },
      "private, no-store",
      "BYPASS",
    ])
    const called = await get(fn, true)
    expect([(parse(await called.text()) as { value: number }).value, called.headers.get("cache-control")]).toEqual([
      2,
      "private, no-store",
    ])
    expect(await (await get("/api/count")).json()).toEqual({ n: 1 })
    expect((parse(await (await get(fn)).text()) as { value: number }).value).toBe(1)
  })

  test("called in a request hook a prerendered page renders on demand; other files are served", async () => {
    const FILES: Record<string, string> = { "post/index.html": "<p>prerendered</p>", "logo.svg": "<svg/>" }
    const { handler, get } = previewApp({
      files: {
        read: async (path) =>
          path in FILES ? { open: () => FILES[path]!, size: FILES[path]!.length, mtimeMs: 0 } : undefined,
      },
    })
    handler.hooks.hook("request", (event) => {
      if (previewing(event)) bypassCache(event)
    })
    expect(await (await get("/post")).text()).toBe("<p>prerendered</p>")
    const preview = await get("/post", true)
    expect(await preview.text()).toContain(`<p>{"n":1,"draft":false}|false</p>`)
    expect(preview.headers.get("cache-control")).toBe("private, no-store")
    expect(await (await get("/logo.svg", true)).text()).toBe("<svg/>")
  })
})

test("a server route under swr that leaves the cache answers each reader, private, and throws under isr on vercel", async () => {
  mountStorage("cache", memoryDriver())
  const app = (rule: RouteRule, name: string) => {
    const handler = createAppHandler({
      routes,
      adapter: { render: async () => ({ body: "<p>x</p>" }) },
      rootId: "r",
      server: { logLevel: "silent" },
      runtime: { name },
      serverRoutes: rawRoutes([
        {
          name: "mine",
          path: "/api/mine",
          handler: async () =>
            ({
              default: eventHandler((event) => {
                leaveCache(event, "read a closed thing")
                return getCookie(event, "user") ?? "nobody"
              }),
            }) as never,
        },
      ]),
      routeRules: { "/api/mine": rule },
    })
    return async (user?: string) => {
      const request = new Request("http://localhost/api/mine", user ? { headers: { cookie: `user=${user}` } } : {})
      const response = await handler.fetch(name === "vercel" ? markPlatformKept(request) : request)
      return [response.status, await response.text(), response.headers.get("cache-control")]
    }
  }
  const get = app({ swr: 60 }, "bun")
  expect(await get("ada")).toEqual([200, "ada", "private, no-store"])
  expect(await get()).toEqual([200, "nobody", "private, no-store"])
  expect(await get("bob")).toEqual([200, "bob", "private, no-store"])
  expect((await app({ isr: 60 }, "vercel")("ada"))[0]).toBe(500)
  expect((await app({ isr: 60 }, "netlify")("ada")).slice(1)).toEqual(["ada", "private, no-store"])
})

describe("an answer that depends on its reader is kept by no cache, whatever made its event and whatever answers", () => {
  const READER = "reader-7"
  const readBy = (event: HamurEvent) => {
    leaveCache(event, "read a closed thing")
    return getCookie(event, "user") ?? "nobody"
  }
  const readCached = defineCachedFunction(() => readBy(useEvent()), { maxAge: 60, getKey: () => "reader" })
  const reading = (name: string, fn: Parameters<typeof readsOf>[0][string]): LazyRoute => ({
    ...page(name, `/${name}`),
    ...readsOf({ value: fn }),
  })
  const read = (_input: unknown, { event }: { event: HamurEvent }) => readBy(event)
  const PLATFORMS = { bun: { swr: 60 }, netlify: { isr: 60 }, vercel: { isr: 60 } } satisfies Record<string, RouteRule>

  const app = (runtime: keyof typeof PLATFORMS, path: string, extra: RouteRule) => {
    mountStorage("cache", memoryDriver())
    const call =
      (path: string) =>
      (_input: unknown, { event }: { event: HamurEvent }) =>
        createFetch({ event, local: () => (request) => handler.fetch(request) })(path)
    const handler: ReturnType<typeof createAppHandler> = createAppHandler({
      routes: [
        reading("page", read),
        reading("lazy", { fn: read, lazy: true }),
        reading("cached", () => readCached()),
        reading("calls", call("/api/mine")),
        reading("calls-rewrite", call("/api/moved")),
        reading("lazy-calls", { fn: call("/api/mine"), lazy: true }),
        reading("lazy-calls-rewrite", { fn: call("/api/moved"), lazy: true }),
        reading("nonce", read),
      ],
      adapter: {
        render: async ({ tree, payload }) => {
          const { component } = tree.components.at(-1)!
          const data = valueOf(payload)
          return { body: `<p>${String(typeof component === "function" ? await component() : await data)}</p>` }
        },
      },
      rootId: "r",
      server: { logLevel: "silent" },
      runtime: { name: runtime },
      cdnCacheHeader: "netlify-cdn-cache-control",
      cdnTagHeader: "netlify-cache-tag",
      asyncContext: () => new AsyncLocalStorage<RequestStore>(),
      serverRoutes: rawRoutes([
        { name: "mine", path: "/api/mine", handler: async () => ({ default: eventHandler(readBy) }) as never },
      ]),
      serverMiddleware: [
        {
          name: "nonce",
          handler: async () => ({
            default: eventHandler((event) => {
              if (event.url.pathname === "/nonce") event.context.nonce = "abcdefghijklmnopqrstu-_"
            }),
          }),
        },
      ],
      serverFunctions: new Map([
        [
          "mine",
          {
            name: "mine",
            label: "a.ts#mine",
            method: "GET" as const,
            load: async () => defineHandler({ method: "GET", handler: (_: unknown, { event }) => readBy(event) }),
          },
        ],
      ]),
      serverComponents: new Map([["Mine", async () => ({ default: () => readBy(useEvent()) })]]),
      serverIslands: new Map([["Mine", async () => ({ default: () => readBy(useEvent()) })]]),
      graphql: () => ({ path: "/graphql", serve: async (event) => new Response(readBy(event)) }),
      routeRules: { "/api/moved": { rewrite: "/api/mine" }, [path]: { ...PLATFORMS[runtime], ...extra } },
    })
    return handler
  }

  test.each<[string, string, RouteRule]>([
    ["a page", "/page", {}],
    ["a lazy read", "/lazy", {}],
    ["a cached function", "/cached", {}],
    ["a request a read makes", "/calls", {}],
    ["a request a read makes to a path that is rewritten", "/calls-rewrite", {}],
    ["a request of a lazy read", "/lazy-calls", {}],
    ["a rewritten request of a lazy read", "/lazy-calls-rewrite", {}],
    ["a page with a nonce", "/nonce", {}],
    ["a page that another path is rewritten to", "/start", { rewrite: "/page" }],
    ["a server route", "/api/mine", {}],
    ["a server route that another path is rewritten to", "/start", { rewrite: "/api/mine" }],
    ["a GET server function", "/_hamur/fn/mine", {}],
    ["a server-only component", "/_hamur/components/Mine", {}],
    ["a server island", "/_hamur/islands/Mine", {}],
    ["GraphQL by GET", "/graphql", {}],
  ])("%s", async (_what, path, extra) => {
    for (const runtime of ["bun", "netlify", "vercel"] as const) {
      const handler = app(runtime, path, extra)
      for (const user of [undefined, READER]) {
        const request = new Request(`http://localhost${path}`, {
          headers: { accept: "text/html", ...(user ? { cookie: `user=${user}` } : {}) },
        })
        const response = await handler.fetch(runtime === "vercel" ? markPlatformKept(request) : request)
        const text = await response.text()
        const { headers } = response
        if (runtime === "vercel") expect([response.status, text.includes(READER)]).toEqual([500, false])
        else
          expect([
            runtime,
            response.status,
            text.includes(READER),
            headers.get("cache-control"),
            headers.has("netlify-cdn-cache-control") || headers.has("netlify-cache-tag"),
          ]).toEqual([runtime, 200, user === READER, "private, no-store", false])
      }
    }
  })
})

describe("a read of who asks after the headers of an answer were sent", () => {
  const FUTURE = new Date(Date.now() + 3_600_000).toUTCString()
  const streaming = (headers: Record<string, string>) => {
    const left: boolean[] = []
    let open!: () => void
    const gate = new Promise<void>((resolve) => (open = resolve))
    const handler = createAppHandler({
      routes,
      adapter: { render: async () => ({ body: "<p>x</p>" }) },
      rootId: "r",
      server: { logLevel: "silent" },
      serverRoutes: rawRoutes([
        {
          name: "slow",
          path: "/api/slow",
          handler: async () =>
            ({
              default: eventHandler(
                (event) =>
                  new Response(
                    new ReadableStream<Uint8Array>({
                      async start(controller) {
                        await gate
                        left.push(leaveCache(event, "read a closed thing"))
                        controller.enqueue(new TextEncoder().encode("a"))
                        controller.close()
                      },
                    }),
                    { headers },
                  ),
              ),
            }) as never,
        },
      ]),
    })
    const get = () => handler.fetch(new Request("http://localhost/api/slow"))
    return { handler, left, open, get }
  }

  test.each<[string, Record<string, string>, Record<string, string>, boolean]>([
    ["no cache header", {}, {}, true],
    ["private without a life", { "cache-control": "private" }, {}, true],
    ["no-store beside Expires", { "cache-control": "private, no-store", expires: FUTURE }, {}, true],
    ["an Expires that has passed", { expires: "0" }, {}, true],
    ["a public life", { "cache-control": "public, max-age=60" }, {}, false],
    ["a life for the browser alone", { "cache-control": "private, max-age=60" }, {}, false],
    ["Expires alone", { expires: FUTURE }, {}, false],
    ["private with Expires", { "cache-control": "private", expires: FUTURE }, {}, false],
    ["Last-Modified alone", { "last-modified": new Date(0).toUTCString() }, {}, false],
    ["a life that beforeResponse adds", {}, { "cache-control": "public, max-age=60" }, false],
    ["a life that beforeResponse removes", { "cache-control": "max-age=60" }, { "cache-control": "no-store" }, true],
  ])("%s", async (_what, headers, added, expected) => {
    const { handler, left, open, get } = streaming(headers)
    handler.hooks.hook("beforeResponse", (_event, response) => {
      for (const [name, value] of Object.entries(added)) response.headers.set(name, value)
    })
    const response = await get()
    open()
    expect(await response.text()).toBe("a")
    expect(left).toEqual([expected])
  })

  test("one while beforeResponse runs still leaves the caches: no header was sent", async () => {
    const { handler, left, open, get } = streaming({ "cache-control": "public, max-age=60" })
    handler.hooks.hook("beforeResponse", async (_event, response) => {
      open()
      await Bun.sleep(5)
      response.headers.set("cache-control", "public, max-age=600")
    })
    const response = await get()
    expect([await response.text(), left, response.headers.get("cache-control")]).toEqual([
      "a",
      [true],
      "private, no-store",
    ])
  })
})

describe("an answer under an access rule is kept by the app's own cache or by none", () => {
  const OFFICE = { ipRestriction: { allow: ["10.0.0.0/8"] } } satisfies RouteRule
  const INSIDE = { address: "10.1.2.3" }
  const RUNTIMES = ["bun", "vercel", "netlify", "cloudflare"]
  const RULES = { isr: { isr: 60 }, swr: { swr: 60 }, cache: { cache: { maxAge: 60 } } } satisfies Record<
    string,
    RouteRule
  >
  const CDN = /^(cdn-cache-control|surrogate-control|x-tags|(vercel|netlify|cloudflare)-(cdn-cache-control|cache-tag))$/

  const app = (runtime: string, routeRules: Record<string, RouteRule>, more: { platformKept?: boolean } = {}) => {
    mountStorage("cache", memoryDriver())
    const runs = { count: 0 }
    const lines: string[] = []
    const reading = (name: string, path: string, value: Parameters<typeof readsOf>[0][string]): LazyRoute => ({
      ...page(name, path),
      ...readsOf({ value }),
    })
    const counted = () => ({ n: ++runs.count })
    const cached = cachedHandler(counted, { maxAge: 60, tags: ["counts"], sendCacheControl: true })
    const handler: ReturnType<typeof createAppHandler> = createAppHandler({
      routes: [
        // an in-process call has the headers it is given and no client address of its own
        reading("home", "/", (_input, { event }) =>
          createFetch({ event, local: () => (request) => handler.fetch(request) })("/office/report", {
            headers: { "x-forwarded-for": INSIDE.address },
          }),
        ),
        reading("office", "/office/page", counted),
        reading("open", "/open", counted),
      ],
      adapter: {
        render: async ({ payload }) => ({ body: `<p>${JSON.stringify(valueOf(payload))}</p>` }),
      },
      rootId: "r",
      routeRules,
      server: { requestIP: { xForwardedFor: true } },
      runtime: { name: runtime },
      ...(runtime === "bun" ? {} : { cdnCacheHeader: `${runtime}-cdn-cache-control` }),
      cdnTagHeader: "x-tags",
      asyncContext: () => new AsyncLocalStorage<RequestStore>(),
      writeLine: (_level, line) => void lines.push(line.replaceAll('\\"', '"')),
      serverRoutes: rawRoutes([
        { name: "report", path: "/office/report", handler: async () => ({ default: eventHandler(counted) }) as never },
        {
          name: "docs",
          path: "/api/docs",
          handler: async () =>
            ({
              default: eventHandler(async (event) => ({ read: await requireFileAccess(event, "/office/page") })),
            }) as never,
        },
        {
          name: "list",
          path: "/api/list",
          handler: async () =>
            ({
              default: eventHandler(async (event) => {
                const paths = ["/open", "/office/page"]
                const may = await allowedPaths(event, () => paths)
                return paths.filter((path) => may?.(path) ?? true)
              }),
            }) as never,
        },
        { name: "cached", path: "/office/cached", handler: async () => ({ default: cached }) as never },
        {
          name: "shared",
          path: "/office/shared",
          handler: async () =>
            ({
              default: () =>
                new Response("x", {
                  headers: {
                    "cache-control": "public, s-maxage=60",
                    "vercel-cdn-cache-control": "public, s-maxage=60",
                    "x-tags": "a",
                  },
                }),
            }) as never,
        },
        {
          name: "mine",
          path: "/office/mine",
          handler: async () =>
            ({ default: () => new Response("x", { headers: { "cache-control": "private, max-age=60" } }) }) as never,
        },
      ]),
    })
    const get = (path: string, headers: Record<string, string> = {}, from = INSIDE) => {
      const request = new Request(`http://localhost${path}`, { headers: { accept: "text/html", ...headers } })
      return handler.fetch(more.platformKept ? markPlatformKept(request) : request, from)
    }
    return { get, handler, lines, runs }
  }
  const cdnHeaders = (response: Response) => [...response.headers.keys()].filter((name) => CDN.test(name))

  test.each(
    RUNTIMES.flatMap((runtime) => [
      ...Object.entries(RULES).flatMap(([name, rule]): Array<[string, string, string, RouteRule]> => [
        [runtime, `a page under ${name}`, "/office/page", rule],
        [runtime, `a GET route under ${name}`, "/office/report", rule],
      ]),
      [runtime, "a cached handler", "/office/cached", {}] as [string, string, string, RouteRule],
    ]),
  )("on %s, %s", async (runtime, _what, path, rule) => {
    const { get, runs } = app(runtime, { [path]: rule, "/office/**": OFFICE })
    const miss = await get(path)
    const hit = await get(path)
    expect(await hit.text()).toBe(await miss.text())
    expect(runs.count).toBe(1)
    const unchanged = await get(path, { "if-none-match": hit.headers.get("etag") ?? "" })
    expect([miss.status, hit.status, unchanged.status]).toEqual([200, 200, 304])
    for (const response of [miss, hit, unchanged])
      expect([response.headers.get("cache-control"), cdnHeaders(response)]).toEqual(["private, no-store", []])
    const refused = await get(path, {}, { address: "192.0.2.1" })
    expect(refused.status).toBe(403)
    expect(runs.count).toBe(1)
  })

  test("a header the app wrote lets no shared cache keep the answer; a private one stays", async () => {
    for (const runtime of RUNTIMES) {
      const { get, handler } = app(runtime, {
        "/office/**": OFFICE,
        "/office/report": { headers: { "cache-control": "public, max-age=60", "cdn-cache-control": "max-age=60" } },
      })
      for (const path of ["/office/shared", "/office/report"])
        for (const from of [INSIDE, { address: "192.0.2.1" }]) {
          const response = await get(path, {}, from)
          expect([
            path,
            response.status,
            path === "/office/report" || response.status === 200 ? response.headers.get("cache-control") : null,
            cdnHeaders(response),
          ]).toEqual([
            path,
            from === INSIDE ? 200 : 403,
            path === "/office/report" || response.status === 200 ? "private, no-store" : null,
            [],
          ])
        }
      expect((await get("/office/mine")).headers.get("cache-control")).toBe("private, max-age=60")
      handler.hooks.hook("beforeResponse", (_event, response) =>
        response.headers.set("cache-control", "public, max-age=600"),
      )
      expect((await get("/office/mine")).headers.get("cache-control")).toBe("private, no-store")
    }
  })

  test("a public page that calls a route under the rule is not stored", async () => {
    for (const runtime of RUNTIMES) {
      const { get, runs } = app(runtime, { "/": { swr: 60 }, "/office/**": OFFICE })
      for (const n of [1, 2]) {
        const response = await get("/")
        expect([response.status, await response.text()]).toEqual([200, expect.stringContaining(`{"n":${n}}`)])
        expect([response.headers.get("cache-control"), cdnHeaders(response)]).toEqual(["private, no-store", []])
      }
      expect(runs.count).toBe(2)
    }
  })

  test("an answer the platform keeps for everyone is a 500 that names the rule", async () => {
    const rewritten = app(
      "vercel",
      { "/x": { isr: 60, rewrite: "/admin" }, "/admin": { basicAuth: { username: "a", password: "b" } } },
      { platformKept: true },
    )
    expect((await rewritten.get("/x")).status).toBe(500)
    expect(rewritten.lines.join("\n")).toContain(
      '/x has an isr rule and is answered by /admin, which route rule "/admin" basicAuth guards; vercel keeps one answer for everyone; remove isr from its route rule',
    )
    const calling = app("vercel", { "/": { isr: 60 }, "/office/**": OFFICE }, { platformKept: true })
    expect((await calling.get("/")).status).toBe(500)
    expect(calling.lines.join("\n")).toContain(
      '/ has an isr rule and calls /office/report, which route rule "/office/**" ipRestriction guards; vercel keeps one answer for everyone; remove isr from its route rule',
    )
    expect(calling.runs.count).toBe(0)
  })

  test("a route that reads what the rule guards is stored nowhere, and is a 500 where the platform keeps its answer", async () => {
    const basicAuth = { username: "a", password: "b" }
    const signed = { authorization: `Basic ${btoa("a:b")}` }
    const rules = { "/api/**": { isr: 60 }, "/office/**": { basicAuth } } satisfies Record<string, RouteRule>
    for (const [path, answer] of [
      ["/api/docs", { read: true }],
      ["/api/list", ["/open", "/office/page"]],
    ] as const) {
      for (const runtime of RUNTIMES) {
        const response = await app(runtime, rules).get(path, signed)
        expect([response.status, response.headers.get("cache-control"), cdnHeaders(response)]).toEqual([
          200,
          "private, no-store",
          [],
        ])
        expect(await response.json()).toEqual(answer)
      }
      const kept = app("vercel", rules, { platformKept: true })
      expect([path, (await kept.get(path, signed)).status]).toEqual([path, 500])
      expect(kept.lines.join("\n")).toContain(
        `${path} has an isr rule and reads /office/page, which route rule "/office/**" basicAuth guards; vercel keeps one answer for everyone; remove isr from its route rule`,
      )
    }
  })

  test("on vercel an isr answer the function keeps has no life in the CDN", async () => {
    const { get, runs } = app("vercel", { "/open": { isr: 60 }, "/office/**": OFFICE })
    for (const _ of ["miss", "hit"]) {
      const { status, headers } = await get("/open")
      expect([status, headers.get("cache-control"), headers.get("vercel-cdn-cache-control")]).toEqual([
        200,
        "public, max-age=0, must-revalidate",
        null,
      ])
    }
    expect(runs.count).toBe(1)
  })

  test("a page without an access rule keeps its headers beside one that has it", async () => {
    const { get } = app("bun", { "/open": { swr: 60 }, "/office/**": OFFICE })
    const { headers } = await get("/open")
    expect(headers.get("cache-control")).toBe("public, s-maxage=60, stale-while-revalidate=31536000")
    expect(headers.has("x-tags")).toBe(true)
  })
})

test.each([false, true])(
  "page hits keep visitors apart and fills see only keyed inputs (filtered: %s)",
  async (filtered) => {
    mountStorage("cache", memoryDriver())
    let renders = 0
    const page: LazyRoute = {
      name: "offers",
      path: "/offers",
      children: [],
      component: async () => ({ default: "offers" }),
      ...readsOf({
        value: (_input, { event }) =>
          [
            event.url.host,
            event.url.searchParams.getAll("q").join(","),
            event.request.headers.get("x-lang"),
            event.request.headers.get("x-mode"),
            getCookie(event, "theme"),
            getCookie(event, "private"),
            event.request.headers.get("x-private"),
          ].join("|"),
      }),
    }
    const handler = createAppHandler({
      routes: [page],
      adapter: {
        render: async ({ payload }) => {
          renders++
          return { body: `<p>${String(valueOf(payload))}</p>` }
        },
      },
      rootId: "r",
      routeRules: {
        "/offers": {
          cache: {
            maxAge: 60,
            ...(filtered ? { varies: ["X-Lang", "x-mode"], allowCookies: ["theme"], allowQuery: ["q"] } : {}),
          },
        },
      },
    })
    const defaults = { host: "a.test", lang: "en", mode: "wide", theme: "red", q: "1&q=2" }
    const variants = [
      {},
      { host: "b.test" },
      { q: "2&q=1" },
      ...(filtered ? [{ lang: "fr" }, { mode: "compact" }, { theme: "blue" }] : []),
    ]
    for (const visitor of ["alice", "bob"]) {
      await Promise.all(
        variants.map(async (change) => {
          const { host, lang, mode, theme, q } = { ...defaults, ...change }
          const url = `http://${host}/offers?q=${q}${filtered ? "&ignored=" + visitor : ""}`
          const response = await handler.fetch(
            new Request(url, {
              headers: {
                accept: "text/html",
                "x-lang": filtered ? lang : visitor,
                "x-mode": mode,
                "x-private": visitor,
                cookie: `theme=${theme}; private=${visitor}`,
              },
            }),
          )
          const visible = filtered ? [lang, mode, theme] : ["", "", ""]
          expect(await response.text()).toContain(
            `<p>${[host, q.replace("&q=", ","), ...visible, "", ""].join("|")}</p>`,
          )
        }),
      )
      expect(renders).toBe(variants.length)
    }
  },
)

test("a cached GET route keeps the headers its handler wrote when it answers with a Response or HTML", async () => {
  mountStorage("cache", memoryDriver())
  const busy = (name: string, body: () => unknown) => ({
    name,
    path: `/api/${name}`,
    handler: async () => ({
      default: defineHandler({
        method: "GET",
        cache: { maxAge: 60 },
        handler: (_input, { event }) => {
          event.response.status = 503
          event.response.headers.set("retry-after", "5")
          return body()
        },
      }),
    }),
  })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    server: { logLevel: "silent" },
    serverRoutes: rawRoutes([
      busy("response", () => new Response("busy", { status: 503 })),
      busy("html", () => html`<p>busy</p>`),
    ]),
  })
  for (const [path, text] of [
    ["/api/response", "busy"],
    ["/api/html", "<p>busy</p>"],
  ] as const) {
    const answer = await handler.fetch(new Request(`http://localhost${path}`))
    expect([answer.status, answer.headers.get("retry-after"), await answer.text()]).toEqual([503, "5", text])
  }
})

describe("a cached GET route that answers with an html value", () => {
  const HTML = "text/html; charset=utf-8"
  const JSON_ANSWER = "application/json; charset=utf-8"

  function cachedApp(
    respond: (count: number) => unknown,
    { type, status, swr }: { type?: string; status?: number; swr?: boolean } = {},
    routeRules: Record<string, RouteRule> = {},
  ) {
    mountStorage("cache", memoryDriver())
    const calls = { count: 0 }
    const waits: Promise<unknown>[] = []
    const fn = defineHandler({
      method: "GET",
      cache: { maxAge: 60, ...(swr ? { swr } : {}) },
      handler: (_input, { event }) => {
        if (type) event.response.headers.set("content-type", type)
        if (status) event.response.status = status
        return respond(++calls.count)
      },
    })
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      server: { logLevel: "silent" },
      serverRoutes: rawRoutes([{ name: "card", path: "/api/card", handler: async () => ({ default: fn }) }]),
      routeRules,
    })
    const ask = async (init?: RequestInit) => {
      const response = await handler.fetch(new Request("http://localhost/api/card", init), {
        waitUntil: (promise) => void waits.push(promise),
      })
      return { response, seen: [response.status, response.headers.get("content-type"), await response.text()] }
    }
    return { ask, calls, waits }
  }

  test.each([
    ["the html type", undefined, HTML],
    ["the type its handler set", "application/xhtml+xml", "application/xhtml+xml"],
  ])("a miss, a hit and HEAD have %s, and a match is a 304 without one", async (_name, type, sent) => {
    const { ask, calls } = cachedApp((n) => html`<p>${n} & ${"<b>"}</p>`, type ? { type } : {})
    const answer = [200, sent, "<p>1 & &lt;b&gt;</p>"]
    expect((await ask()).seen).toEqual(answer)
    const hit = await ask()
    expect(hit.seen).toEqual(answer)
    expect((await ask({ method: "HEAD" })).seen).toEqual([200, sent, ""])
    const etag = hit.response.headers.get("etag")!
    expect((await ask({ headers: { "if-none-match": etag } })).seen).toEqual([304, null, ""])
    expect(calls.count).toBe(1)
  })

  test("a stale answer and the one after its refresh have the type too", async () => {
    const { ask, waits } = cachedApp((n) => html`<p>${n}</p>`, { swr: true })
    try {
      expect((await ask()).seen).toEqual([200, HTML, "<p>1</p>"])
      await Promise.all(waits)
      setSystemTime(new Date(Date.now() + 61_000))
      expect((await ask()).seen).toEqual([200, HTML, "<p>1</p>"])
      await Promise.all(waits)
      expect((await ask()).seen).toEqual([200, HTML, "<p>2</p>"])
    } finally {
      setSystemTime()
    }
  })

  test("a rule's cache in front keeps the markup and the type", async () => {
    const { ask, calls } = cachedApp((n) => html`<p>${n}</p>`, {}, { "/api/card": { cache: { maxAge: 60 } } })
    expect((await ask()).seen).toEqual([200, HTML, "<p>1</p>"])
    expect((await ask()).seen).toEqual([200, HTML, "<p>1</p>"])
    expect(calls.count).toBe(1)
  })

  test("a status without a body answers none and is not stored", async () => {
    const { ask, calls } = cachedApp(() => html`<p>gone</p>`, { status: 204 })
    for (const count of [1, 2]) {
      const { response, seen } = await ask()
      expect([response.status, seen[2], calls.count]).toEqual([204, "", count])
    }
  })

  test("a stored JSON answer stays JSON, whatever type its handler set", async () => {
    const { ask, calls } = cachedApp((n) => ({ n }), { type: "text/plain" })
    expect((await ask()).seen).toEqual([200, JSON_ANSWER, '{"n":1}'])
    expect((await ask()).seen).toEqual([200, JSON_ANSWER, '{"n":1}'])
    expect(calls.count).toBe(1)
  })
})
