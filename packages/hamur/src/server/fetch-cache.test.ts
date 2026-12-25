import { DiagnosticError, diagnostic } from "../shared/diagnostic-link.ts"
import { afterAll, afterEach, beforeAll, beforeEach, expect, setSystemTime, spyOn, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { createHooks } from "../hooks/index.ts"
import * as cache from "./cache.ts"
import { bypassCache, defineCachedFunction, revalidatePath, revalidateTag, setCacheConfig, sha256 } from "./cache.ts"
import { sharedRequestContext, type RequestStore } from "./context.ts"
import { createEvent, eventInternals, type HamurEvent } from "./event.ts"
import { createFetch, setFetchCache, type AppFetch } from "./fetch.ts"
import { FetchError } from "../shared/fetch.ts"
import { cacheFetch } from "./fetch-cache.ts"
import { resolveSite, siteBase, type SiteTenant } from "../shared/site.ts"
import { createTenantResolver, resolveRequestTenant } from "./tenant-source.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import type { ServerHooks } from "./plugin.ts"
import { mountStorage, unmountStorage, useStorage } from "./storage/index.ts"

const context = sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!
const inRequest = <R>(event: HamurEvent, fn: () => R): R => context.run({ event }, fn)

beforeAll(() => setFetchCache(cacheFetch))
afterAll(() => setFetchCache(undefined))
beforeEach(() => void mountStorage("cache", memoryDriver()))
afterEach(() => {
  setSystemTime()
  setCacheConfig()
})

const visitor = (cookie = "sid=1", authorization = "Bearer visitor") =>
  createEvent(new Request("http://localhost/page", { headers: { cookie, authorization } }))

function upstream(answer: (request: Request, n: number) => Response = (_request, n) => Response.json({ n })) {
  const seen: Request[] = []
  const app: AppFetch = async (request) => (seen.push(request), answer(request, seen.length))
  return { seen, app, calls: () => seen.length }
}

for (const cached of [false, true]) {
  test(`${cached ? "serverCache" : "the request memo"} distinguishes two bindings and the local app at one URL`, async () => {
    const service = (name: string) => upstream(() => Response.json({ name }))
    const first = service("first")
    const second = service("second")
    const local = service("local")
    const env = { API: { fetch: first.app }, SEARCH: { fetch: second.app } }
    const options = cached ? { serverCache: { maxAge: 60 } } : {}
    for (let i = 0; i < 2; i++) {
      const event = createEvent(new Request("http://localhost/page"), { runtime: { name: "cloudflare", env } })
      const clients = [
        createFetch({ event, binding: "API" }),
        createFetch({ event, binding: "SEARCH" }),
        createFetch({ event, local: () => local.app }),
      ]
      for (let j = 0; j < 2; j++) {
        expect(await Promise.all(clients.map((client) => client("/items", options)))).toEqual([
          { name: "first" },
          { name: "second" },
          { name: "local" },
        ])
      }
    }
    for (const target of [first, second, local]) {
      expect(target.calls()).toBe(cached ? 1 : 2)
      expect(target.seen[0]!.url).toBe("http://localhost/items")
    }
  })
}

test("two calls within maxAge reach the upstream once; revalidateTag of its tag makes the third reach it", async () => {
  const { app, calls } = upstream()
  const fetch = createFetch({ local: () => app })
  const options = { serverCache: { maxAge: 60, tags: ["posts"] } }
  expect(await fetch("/api/posts", options)).toEqual({ n: 1 })
  expect(await fetch("/api/posts", options)).toEqual({ n: 1 })
  expect(calls()).toBe(1)
  await revalidateTag("posts")
  expect(await fetch("/api/posts", options)).toEqual({ n: 2 })
  expect(calls()).toBe(2)
})

test("an entry is fresh for maxAge; past it, without swr, the next call reaches the upstream", async () => {
  setSystemTime(new Date("2026-01-01T00:00:00Z"))
  const { app, calls } = upstream()
  const fetch = createFetch({ local: () => app })
  const options = { serverCache: { maxAge: 10, swr: false } }
  await fetch("/api/x", options)
  setSystemTime(new Date("2026-01-01T00:00:09Z"))
  expect(await fetch("/api/x", options)).toEqual({ n: 1 })
  setSystemTime(new Date("2026-01-01T00:00:10Z"))
  expect(await fetch("/api/x", options)).toEqual({ n: 2 })
  expect(calls()).toBe(2)
})

test("a serverCache call forwards no visitor cookie or authorization, and two visitors share one entry", async () => {
  const { seen, app, calls } = upstream()
  const credentials = () => seen.map((request) => [request.headers.get("cookie"), request.headers.get("authorization")])
  const first = visitor("sid=1", "Bearer one")
  await createFetch({ local: () => app, event: first })("/api/me")
  await createFetch({ local: () => app, event: first })("/api/x", { serverCache: { maxAge: 60 } })
  expect(credentials()).toEqual([
    ["sid=1", "Bearer one"],
    [null, null],
  ])
  expect(
    await createFetch({ local: () => app, event: visitor("sid=2", "Bearer two") })("/api/x", {
      serverCache: { maxAge: 60 },
    }),
  ).toEqual({ n: 2 })
  expect(calls()).toBe(2)
})

test("an in-process call has an entry per tenant, also when a proxy sends every host to one", async () => {
  const { app } = upstream()
  const site = resolveSite(siteBase({ url: "https://example.com" }, "production"), {}, "bun")
  const answers: Record<string, SiteTenant & { id: string }> = {
    "a.com": { id: "a", hosts: ["a.com"], url: "https://a.com" },
    "b.com": { id: "b", hosts: ["b.com"], url: "https://b.com" },
  }
  const ask = async (host: string) => {
    const event = createEvent(new Request("http://internal:3000/page", { headers: { "x-forwarded-host": host } }), {
      trustProxy: true,
    })
    const resolver = createTenantResolver({
      site,
      tenants: new Map(),
      source: { lookup: async (name) => answers[name] },
      baseHosts: () => ["example.com"],
      warn() {},
      error() {},
    })
    await resolveRequestTenant(resolver, event)
    return createFetch({ local: () => app, event })("/api/x", { serverCache: { maxAge: 60 } })
  }
  expect([await ask("a.com"), await ask("b.com"), await ask("a.com")]).toEqual([{ n: 1 }, { n: 2 }, { n: 1 }])
  answers["a.com"] = { ...answers["a.com"]!, url: "https://new.com" }
  expect(await ask("a.com")).toEqual({ n: 3 })
})

test("a serverCache call hands no set-cookie to the page, and an answer with set-cookie is not stored", async () => {
  const { app, calls } = upstream((_request, n) => new Response(String(n), { headers: { "set-cookie": "sid=anon" } }))
  const forwarded: string[][] = []
  const event = visitor()
  const fetch = createFetch({
    local: () => app,
    event,
    cookies: { forward: (lines) => void forwarded.push(lines), header: () => "sid=1" },
  })
  expect(await fetch("/api/x", { serverCache: { maxAge: 60 } })).toBe("1")
  expect(await createFetch({ local: () => app, event: visitor() })("/api/x", { serverCache: { maxAge: 60 } })).toBe("2")
  expect(forwarded).toEqual([])
  expect(calls()).toBe(2)
})

test("a cookie or authorization the call sets is refused unless varies names it; named, each value has its own entry", async () => {
  const { seen, app } = upstream()
  const fetch = createFetch({ local: () => app })
  for (const name of ["cookie", "authorization"]) {
    const error = await fetch("/api/x", { headers: { [name]: "token" }, serverCache: { maxAge: 60 } }).catch(
      (caught: Error) => caught,
    )
    expect(error).toBeInstanceOf(TypeError)
    expect((error as Error).message).toBe(
      `$fetch serverCache would share the answer to the "${name}" header the call sends: add "${name}" to varies, so each value has its own entry, or drop the header`,
    )
  }
  expect(seen).toHaveLength(0)
  const keyed = (token: string) =>
    fetch("/api/x", { headers: { authorization: token }, serverCache: { maxAge: 60, varies: ["Authorization"] } })
  expect([await keyed("Bearer a"), await keyed("Bearer b"), await keyed("Bearer a")]).toEqual([
    { n: 1 },
    { n: 2 },
    { n: 1 },
  ])
  expect(seen.map((request) => request.headers.get("authorization"))).toEqual(["Bearer a", "Bearer b"])
})

test("the key is fetch:<sha256> of the method, the final URL and the varies headers, on the cache mount", async () => {
  const { app, calls } = upstream()
  const fetch = createFetch({ local: () => app, baseURL: "/base/" })
  const options = {
    query: { page: 2 },
    headers: { "x-lang": "tr", "x-other": "1" },
    serverCache: { maxAge: 60, varies: ["x-lang"] },
  }
  await fetch("/api/posts", options)
  expect(
    await useStorage("cache").hasItem(
      `fetch:${await sha256("GET http://localhost/base/api/posts?page=2\nx-lang: tr")}`,
    ),
  ).toBe(true)
  await fetch("/api/posts", { ...options, headers: { "x-lang": "tr", "x-other": "2" } })
  await fetch("/api/posts", { ...options, headers: { "x-lang": "en" } })
  await fetch("/api/posts", { ...options, query: { page: 3 } })
  expect(calls()).toBe(3)
})

test("only GET and HEAD are cached, each under its own key; another method ignores serverCache and forwards the visitor's credentials", async () => {
  const { seen, app } = upstream((request, n) =>
    request.method === "HEAD" ? new Response(null, { headers: { "x-n": String(n) } }) : Response.json({ n }),
  )
  const fetch = createFetch({ local: () => app, event: visitor() })
  const options = { serverCache: { maxAge: 60 } }
  await fetch("/api/x", { ...options, method: "POST" })
  await fetch("/api/x", { ...options, method: "POST" })
  expect((await fetch.raw("/api/x", { ...options, method: "HEAD" })).response.headers.get("x-n")).toBe("3")
  expect(await createFetch({ local: () => app })("/api/x", options)).toEqual({ n: 4 })
  expect(
    (await createFetch({ local: () => app }).raw("/api/x", { ...options, method: "HEAD" })).response.headers.get("x-n"),
  ).toBe("3")
  expect(seen.map((request) => `${request.method} ${request.headers.get("cookie")}`)).toEqual([
    "POST sid=1",
    "POST sid=1",
    "HEAD null",
    "GET null",
  ])
})

test("a non-2xx, 206, no-store, no-cache or private answer is not stored", async () => {
  const answers: Record<string, ResponseInit> = {
    "/fail": { status: 500 },
    "/missing": { status: 404 },
    "/partial": { status: 206 },
    "/no-store": { headers: { "cache-control": "no-store" } },
    "/no-cache": { headers: { "cache-control": "public, no-cache" } },
    "/private": { headers: { "cache-control": "private, max-age=60" } },
  }
  const { seen, app } = upstream((request) => new Response("x", answers[new URL(request.url).pathname]))
  const fetch = createFetch({ local: () => app })
  for (const path of Object.keys(answers)) {
    for (let i = 0; i < 2; i++) await fetch(path, { retry: 0, ignoreResponseError: true, serverCache: { maxAge: 60 } })
  }
  expect(seen).toHaveLength(12)
})

test("a non-2xx answer still throws its FetchError at the caller", async () => {
  const { app } = upstream(() => Response.json({ error: "down" }, { status: 503 }))
  const error = (await createFetch({ local: () => app })("/api/x", { retry: 0, serverCache: { maxAge: 60 } }).catch(
    (caught: unknown) => caught,
  )) as FetchError
  expect(error).toBeInstanceOf(FetchError)
  expect([error.status, error.data]).toEqual([503, { error: "down" }])
})

test("maxAge may come from a profile or server.cache.defaults; without either it throws", async () => {
  const { app, calls } = upstream()
  const fetch = createFetch({ local: () => app })
  await fetch("/a", { serverCache: { profile: "minutes" } })
  await fetch("/a", { serverCache: { profile: "minutes" } })
  expect(calls()).toBe(1)
  const error = await fetch("/b", { serverCache: {} }).catch((caught: Error) => caught)
  expect(error).toBeInstanceOf(DiagnosticError)
  expect((error as Error).message).toBe(
    diagnostic("HAMUR_E2397", "$fetch serverCache needs maxAge, a profile or server.cache.defaults.maxAge"),
  )
  setCacheConfig({ defaults: { maxAge: 60 } })
  await fetch("/b", { serverCache: {} })
  await fetch("/b", { serverCache: {} })
  expect(calls()).toBe(2)
})

test("an in-process call carries the implicit path: tag below app.baseURL, which revalidatePath reaches", async () => {
  const { app, calls } = upstream()
  const fetch = createFetch({ local: () => app, baseURL: "/base/" })
  const options = { query: { q: 1 }, serverCache: { maxAge: 60 } }
  await fetch("/api/posts/", options)
  await fetch("/api/posts/", options)
  expect(calls()).toBe(1)
  await revalidatePath("/api/posts")
  await fetch("/api/posts/", options)
  expect(calls()).toBe(2)
})

test("$fetch.create({ serverCache }) sets a default and a call's serverCache: false turns it off", async () => {
  const { app, calls } = upstream()
  const fetch = createFetch({ local: () => app }).create({ serverCache: { maxAge: 60 } })
  await fetch("/api/x")
  await fetch("/api/x")
  expect(calls()).toBe(1)
  await fetch("/api/x", { serverCache: false })
  expect(calls()).toBe(2)
})

test("concurrent calls from two visitors share one upstream call", async () => {
  const entered = Promise.withResolvers<void>()
  const gate = Promise.withResolvers<void>()
  const { app, calls } = upstream()
  const slow: AppFetch = async (request) => (entered.resolve(), await gate.promise, app(request))
  const options = { serverCache: { maxAge: 60 } }
  const both = [visitor("sid=1"), visitor("sid=2")].map((event) =>
    createFetch({ local: () => slow, event })("/api/x", options),
  )
  await entered.promise
  gate.resolve()
  expect(await Promise.all(both)).toEqual([{ n: 1 }, { n: 1 }])
  expect(calls()).toBe(1)
})

test("a draft request skips the cache: nothing is read or stored", async () => {
  const { app, calls } = upstream()
  const draft = visitor()
  eventInternals(draft).draft = { buildId: "b", dev: false, path: "/", enabled: true }
  const options = { serverCache: { maxAge: 60 } }
  await createFetch({ local: () => app })("/api/x", options)
  await inRequest(draft, () => createFetch({ local: () => app })("/api/x", options))
  await createFetch({ local: () => app, event: draft })("/api/x", options)
  expect(calls()).toBe(3)
  expect(await createFetch({ local: () => app })("/api/x", options)).toEqual({ n: 1 })
})

test("without the server's cache (the browser) serverCache is ignored and the request-bound fetch forwards as before", async () => {
  setFetchCache(undefined)
  try {
    const { seen, app } = upstream()
    const fetch = createFetch({ local: () => app, event: visitor() })
    await fetch("/api/x", { serverCache: { maxAge: 60 } })
    await fetch("/api/x", { serverCache: { maxAge: 60 }, signal: new AbortController().signal })
    expect(seen.map((request) => request.headers.get("cookie"))).toEqual(["sid=1", "sid=1"])
  } finally {
    setFetchCache(cacheFetch)
  }
})

test("tags and varies must be arrays of strings, and a tag follows the cache tag rules", async () => {
  const fetch = createFetch({ local: () => upstream().app })
  const message = (serverCache: unknown) =>
    fetch("/api/x", { serverCache: serverCache as false }).catch((caught: Error) => caught.message)
  expect(await message({ maxAge: 60, tags: "posts" })).toBe(
    diagnostic("HAMUR_E2405", '$fetch serverCache tags must be an array of strings (got "posts")'),
  )
  expect(await message({ maxAge: 60, varies: [1] })).toBe(
    diagnostic("HAMUR_E2405", "$fetch serverCache varies must be an array of strings (got [1])"),
  )
  expect(await message({ maxAge: 60, tags: ["path:/x"] })).toBe(
    diagnostic("HAMUR_E2458", 'cache tag "path:/x" uses the reserved prefix "path:"; revalidatePath("/x") reaches it'),
  )
  expect(await message(true)).toBe(
    diagnostic("HAMUR_E2406", "$fetch serverCache must be false or an object of cache options (got true)"),
  )
})

test("an in-process call is keyed by the request's origin, so one host's answer never reaches another", async () => {
  const { app, calls } = upstream((request, n) => Response.json({ host: new URL(request.url).host, n }))
  const on = (host: string) =>
    createFetch({ local: () => app, event: createEvent(new Request(`http://${host}/page`)) })("/api/x", {
      serverCache: { maxAge: 60 },
    })
  expect(await on("a.example.com")).toEqual({ host: "a.example.com", n: 1 })
  expect(await on("b.example.com")).toEqual({ host: "b.example.com", n: 2 })
  expect(await on("a.example.com")).toEqual({ host: "a.example.com", n: 1 })
  expect(calls()).toBe(2)
})

test("a fetch:request hook may not change a serverCache request: credentials and other headers it adds throw, and nothing is stored", async () => {
  const { app, calls } = upstream()
  const hooks = createHooks<ServerHooks>()
  let add: [string, string] | undefined
  hooks.hook("fetch:request", ({ request }) => {
    if (!add) return
    const headers = new Headers(request.headers)
    headers.set(...add)
    return new Request(request, { headers })
  })
  const fetch = createFetch({ local: () => app, event: visitor(), hooks: () => hooks })
  const message = (header: [string, string]) => (
    (add = header),
    fetch("/api/x", { serverCache: { maxAge: 60 }, signal: new AbortController().signal }).catch(
      (caught: Error) => caught.message,
    )
  )
  expect(await message(["authorization", "Bearer visitor"])).toBe(
    '$fetch serverCache would share the answer to the "authorization" header the call sends: add "authorization" to varies, so each value has its own entry, or drop the header',
  )
  expect(await message(["cookie", "sid=1"])).toBe(
    '$fetch serverCache would share the answer to the "cookie" header the call sends: add "cookie" to varies, so each value has its own entry, or drop the header',
  )
  expect(await message(["x-user", "1"])).toBe(
    '$fetch serverCache keys the call before the fetch:request hooks run, so a hook may not change it (it changed the "x-user" header)',
  )
  expect(calls()).toBe(0)
  add = undefined
  await fetch("/api/x", { serverCache: { maxAge: 60 } })
  await createFetch({ local: () => app, hooks: () => hooks })("/api/x", { serverCache: { maxAge: 60 } })
  expect(calls()).toBe(1)
})

test("the visitor who started a fill aborting does not fail the call that joined it", async () => {
  const entered = Promise.withResolvers<void>()
  const gate = Promise.withResolvers<void>()
  const { app, calls } = upstream()
  const slow: AppFetch = async (request) => (entered.resolve(), await gate.promise, app(request))
  const controller = new AbortController()
  const leaving = createEvent(new Request("http://localhost/page", { signal: controller.signal }))
  const options = { serverCache: { maxAge: 60 } }
  const first = createFetch({ local: () => slow, event: leaving })("/api/x", options)
  await entered.promise
  const second = createFetch({ local: () => slow, event: visitor() })("/api/x", options)
  controller.abort()
  gate.resolve()
  expect(await second).toEqual({ n: 1 })
  expect(await first).toEqual({ n: 1 })
  expect(await createFetch({ local: () => app })("/api/x", options)).toEqual({ n: 1 })
  expect(calls()).toBe(1)
})

test("tags of a cache the in-process handler reads join the $fetch entry, so revalidateTag of them reaches it", async () => {
  let inner = 0
  const getPosts = defineCachedFunction(async () => ++inner, { maxAge: 60, tags: ["inner-posts"] })
  const { app, calls } = upstream()
  const handler: AppFetch = (request) => inRequest(createEvent(request), async () => (await getPosts(), app(request)))
  const fetch = createFetch({ local: () => handler, event: visitor() })
  const options = { serverCache: { maxAge: 60 } }
  await fetch("/api/posts", options)
  await createFetch({ local: () => handler })("/api/posts", options)
  expect([calls(), inner]).toEqual([1, 1])
  await revalidateTag("inner-posts")
  expect(await createFetch({ local: () => handler })("/api/posts", options)).toEqual({ n: 2 })
  expect([calls(), inner]).toEqual([2, 2])
})

test("an answer over the entry cap is answered live and not stored, whether its length is declared or streamed", async () => {
  setCacheConfig({ defaults: { maxEntrySize: 4 } })
  const streamed = () =>
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("hello "))
        controller.enqueue(new TextEncoder().encode("world"))
        controller.close()
      },
    })
  const { app, calls } = upstream((request) =>
    new URL(request.url).pathname === "/declared"
      ? new Response("hello world", { headers: { "content-length": "11" } })
      : new Response(streamed()),
  )
  const fetch = createFetch({ local: () => app })
  const options = { responseType: "text" as const, serverCache: { maxAge: 60 } }
  for (const path of ["/declared", "/streamed"]) {
    expect(await fetch(path, options)).toBe("hello world")
    expect(await fetch(path, options)).toBe("hello world")
  }
  expect(calls()).toBe(4)
  expect(await useStorage("cache").getKeys("fetch")).toEqual([])
})

test("a call that joined a fill whose answer went live sends its own call", async () => {
  setCacheConfig({ defaults: { maxEntrySize: 4 } })
  const entered = Promise.withResolvers<void>()
  const gate = Promise.withResolvers<void>()
  const { app, calls } = upstream((_request, n) => new Response(`answer ${n}`))
  const slow: AppFetch = async (request) => (entered.resolve(), await gate.promise, app(request))
  const options = { responseType: "text" as const, serverCache: { maxAge: 60 } }
  const first = createFetch({ local: () => slow, event: visitor() })("/api/x", options)
  await entered.promise
  const second = createFetch({ local: () => slow, event: visitor("sid=2") })("/api/x", options)
  gate.resolve()
  expect((await Promise.all([first, second])).sort()).toEqual(["answer 1", "answer 2"])
  expect(calls()).toBe(2)
})

test("a serverCache entry lands on cache:functions when it is mounted, and on cache when it is not", async () => {
  const { app, calls } = upstream()
  const fetch = createFetch({ local: () => app })
  const options = { serverCache: { maxAge: 60 } }
  await fetch("/api/kind-cache", options)
  expect((await useStorage("cache").getKeys("fetch")).length).toBe(1)
  mountStorage("cache:functions", memoryDriver())
  try {
    await fetch("/api/kind-functions", options)
    await fetch("/api/kind-functions", options)
    expect(calls()).toBe(2)
    expect((await useStorage("cache:functions").getKeys("fetch")).length).toBe(1)
    expect((await useStorage("cache").getKeys("fetch")).length).toBe(1)
  } finally {
    await unmountStorage("cache:functions")
  }
})

test("bypassCache called by parallel code while the entry is read or filled: the call runs uncached and stores nothing", async () => {
  for (const during of ["read", "fill"]) {
    const driver = memoryDriver()
    const page = visitor()
    const leave = () => bypassCache(page)
    mountStorage("cache", {
      ...driver,
      getItem: async (key) => {
        const found = await driver.getItem(key)
        if (during === "read") leave()
        return found
      },
    })
    const { app } = upstream()
    const slow: AppFetch = async (request, ...rest) => {
      if (during === "fill") await new Promise<void>((done) => setTimeout(() => (leave(), done())))
      return app(request, ...rest)
    }
    const options = { serverCache: { maxAge: 60 } }
    const first = await inRequest(page, () => createFetch({ local: () => slow, event: page })("/api/x", options))
    expect([during, first]).toEqual([during, { n: 1 }])
    mountStorage("cache", driver)
    expect([during, await createFetch({ local: () => app })("/api/x", options)]).toEqual([during, { n: 2 }])
  }
})

test("varying serverCache lifetimes for one stored answer does not create an engine per call", async () => {
  const { app, calls } = upstream()
  const fetch = createFetch({ local: () => app })
  const created = spyOn(cache, "createCache")
  try {
    for (let maxAge = 701; maxAge < 801; maxAge++) await fetch("/rates", { serverCache: { maxAge } })
    expect(calls()).toBe(1)
    expect(created.mock.calls.length).toBeLessThanOrEqual(1)
  } finally {
    created.mockRestore()
  }
})

test("only calls with the same lifetime join a fill, even though their storage key is the same", async () => {
  const { app, calls } = upstream()
  // All three lookups must miss before any fill can store the answer they share.
  const driver = memoryDriver()
  const ready = Promise.withResolvers<void>()
  let reads = 0
  mountStorage("cache", {
    ...driver,
    getItem: async (key) => {
      const found = await driver.getItem(key)
      if (++reads === 3) ready.resolve()
      await ready.promise
      return found
    },
  })
  const call = (maxAge: number) =>
    createFetch({ local: () => app, event: visitor() })("/rates", { serverCache: { maxAge } })
  const [first, other, joined] = await Promise.all([call(60), call(30), call(60)])
  expect(joined).toEqual(first)
  expect(other).not.toEqual(first)
  expect(calls()).toBe(2)
  expect((await useStorage("cache").getKeys()).filter((key) => key.startsWith("fetch:"))).toHaveLength(1)
})

test("a failed refresh pauses only its lifetime and an intervening call cannot reset the pause", async () => {
  const waits: Promise<unknown>[] = []
  const event = createEvent(new Request("http://localhost/page"), { waitUntil: (promise) => void waits.push(promise) })
  let calls = 0
  const get = async (maxAge: number) => {
    await cacheFetch({
      options: { maxAge },
      method: "GET",
      headers: new Headers(),
      url: "http://localhost/refresh",
      path: undefined,
      event,
      run: async () => {
        if (++calls === 2) throw new Error("upstream unavailable")
        return Response.json(calls)
      },
    })
    await Promise.all(waits.splice(0))
  }
  setSystemTime(new Date("2026-01-01T00:00:00Z"))
  await get(1)
  setSystemTime(new Date("2026-01-01T00:00:04Z"))
  await get(1)
  await get(60)
  await get(1)
  expect(calls).toBe(2)
  await get(2)
  expect(calls).toBe(3)
})
