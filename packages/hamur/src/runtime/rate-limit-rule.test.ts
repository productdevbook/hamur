import { afterEach, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { RouteRule } from "../config/types.ts"
import { validateConfig } from "../config/validate.ts"
import type { LazyRoute } from "../app/routes.ts"
import { markPrerender } from "../shared/prerender.ts"
import { defineCachedFunction } from "../server/cache.ts"
import type { RequestStore } from "../server/context.ts"
import type { HamurEvent } from "../server/event.ts"
import { createFetch, $fetch } from "../server/fetch.ts"
import { unmountStorage } from "../server/storage/index.ts"
import { setTenantResolver } from "../server/tenant-source.ts"
import { siteBase } from "../shared/site.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { createAppHandler } from "./handler.ts"

const page = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const FILES: Record<string, string> = { "api/file.txt": "a file" }

beforeEach(() => {
  unmountStorage("ratelimit")
  setSystemTime(new Date("2026-01-01T00:00:30Z"))
})
afterEach(() => void setSystemTime())

function setup(routeRules: Record<string, RouteRule>, server: Parameters<typeof createAppHandler>[0]["server"] = {}) {
  const reached: string[] = []
  const handler = createAppHandler({
    routes: [page("index", "/"), page("login", "/login")],
    adapter: { render: async (ctx) => ({ body: `<p>${ctx.route.name}</p>` }) },
    rootId: "r",
    errorPage: "E",
    routeRules,
    server,
    writeLine: () => {},
    files: {
      read: async (path) =>
        path in FILES ? { open: () => FILES[path]!, size: FILES[path]!.length, mtimeMs: 0 } : undefined,
    },
    serverRoutes: rawRoutes([
      {
        name: "items",
        path: "/api/items",
        handler: async () => ({ default: () => (reached.push("items"), { ok: true }) }),
      },
      {
        name: "other",
        path: "/api/other",
        handler: async () => ({ default: () => (reached.push("other"), { ok: true }) }),
      },
    ]),
  })
  const get = (path: string, init: RequestInit = {}, address = "203.0.113.1") =>
    handler.fetch(new Request(`http://localhost${path}`, init), { address })
  return { get, handler, reached }
}

const LIMITED = {
  "/api/**": { rateLimit: { limit: 2, window: 60 } },
  "/login": { rateLimit: { limit: 1, window: 60 } },
} satisfies Record<string, RouteRule>

test("the rule answers 429 with Retry-After for an API route and a page above the limit, and the handler does not run", async () => {
  const { get, reached } = setup(LIMITED)
  for (let i = 0; i < 2; i++) {
    const answer = await get("/api/items")
    expect([answer.status, answer.headers.get("ratelimit-limit"), answer.headers.get("ratelimit-remaining")]).toEqual([
      200,
      "2",
      String(1 - i),
    ])
    expect(Number(answer.headers.get("ratelimit-reset"))).toBeGreaterThan(0)
  }
  const refused = await get("/api/items", { headers: { accept: "application/json" } })
  expect(refused.status).toBe(429)
  expect(await refused.json()).toMatchObject({ status: 429, message: "Too Many Requests" })
  expect(refused.headers.get("retry-after")).toBe(refused.headers.get("ratelimit-reset"))
  expect(refused.headers.get("ratelimit-remaining")).toBe("0")
  expect(reached).toEqual(["items", "items"])
  expect((await get("/login", { headers: { accept: "text/html" } })).status).toBe(200)
  const page = await get("/login", { headers: { accept: "text/html" } })
  expect([page.status, page.headers.get("retry-after") !== null]).toEqual([429, true])
})

test("each rule counts apart; one pattern counts its paths together; two addresses count apart", async () => {
  const { get } = setup(LIMITED)
  expect((await get("/login", { headers: { accept: "text/html" } })).status).toBe(200)
  expect((await get("/api/items")).status).toBe(200)
  expect((await get("/api/other")).status).toBe(200)
  expect((await get("/api/items")).status).toBe(429)
  expect((await get("/api/items", {}, "203.0.113.2")).status).toBe(200)
})

test("a proxied answer and a redirect carry the RateLimit headers", async () => {
  const upstream = Bun.serve({ port: 0, fetch: () => new Response("up") })
  try {
    const rateLimit = { limit: 5, window: 60 }
    const { get } = setup({
      "/up/**": { rateLimit, proxy: `http://127.0.0.1:${upstream.port}/**` },
      "/old": { rateLimit, redirect: "/login" },
    })
    for (const [path, status] of [
      ["/up/x", 200],
      ["/old", 307],
    ] as const) {
      const answer = await get(path)
      expect([
        path,
        answer.status,
        ...["limit", "remaining", "reset"].map((name) => answer.headers.get(`ratelimit-${name}`)),
      ]).toEqual([path, status, "5", "4", "30"])
    }
  } finally {
    await upstream.stop(true)
  }
})

test("the addresses of one IPv6 /64 count as one under the rule", async () => {
  const { get } = setup(LIMITED)
  expect((await get("/api/items", {}, "2001:db8:1:2::1")).status).toBe(200)
  expect((await get("/api/items", {}, "2001:db8:1:2::2")).status).toBe(200)
  expect((await get("/api/items", {}, "2001:db8:1:2::3")).status).toBe(429)
  expect((await get("/api/items", {}, "2001:db8:1:3::1")).status).toBe(200)
})

test("paths outside the rule and a more specific false are not counted", async () => {
  const { get } = setup({ ...LIMITED, "/api/other": { rateLimit: false } })
  for (let i = 0; i < 4; i++) {
    const answer = await get("/api/other")
    expect([answer.status, answer.headers.get("ratelimit-limit")]).toEqual([200, null])
  }
  expect((await get("/", { headers: { accept: "text/html" } })).headers.get("ratelimit-limit")).toBeNull()
})

test("the rule runs after static files and after the CORS preflight: neither is counted or refused", async () => {
  const { get } = setup({
    "/api/**": { rateLimit: { limit: 1, window: 60 }, cors: { origin: ["https://app.example"] } },
  })
  const preflight = {
    method: "OPTIONS",
    headers: { origin: "https://app.example", "access-control-request-method": "GET" },
  }
  for (let i = 0; i < 3; i++) {
    const answered = await get("/api/items", preflight)
    expect([
      answered.status,
      answered.headers.get("access-control-allow-origin"),
      answered.headers.get("ratelimit-limit"),
    ]).toEqual([204, "https://app.example", null])
    expect(await (await get("/api/file.txt")).text()).toBe("a file")
  }
  expect((await get("/api/items", { headers: { origin: "https://app.example" } })).status).toBe(200)
  const refused = await get("/api/items", { headers: { origin: "https://app.example" } })
  expect([refused.status, refused.headers.get("access-control-allow-origin")]).toEqual([429, "https://app.example"])
})

test("server.requestIP with trustedHops 2 decides the key the rule counts", async () => {
  const { get } = setup(
    { "/api/**": { rateLimit: { limit: 1, window: 60 } } },
    { requestIP: { xForwardedFor: true, trustedHops: 2 } },
  )
  const via = (forwarded: string) => get("/api/items", { headers: { "x-forwarded-for": forwarded } }, "10.0.0.9")
  expect((await via("198.51.100.7, 203.0.113.5, 10.0.0.1")).status).toBe(200)
  expect((await via("9.9.9.9, 203.0.113.5, 10.0.0.2")).status).toBe(429)
  expect((await via("198.51.100.7, 203.0.113.6, 10.0.0.1")).status).toBe(200)
})

test("the build's prerender requests are not counted", async () => {
  const { handler, get } = setup({ "/login": { rateLimit: { limit: 1, window: 60 } } })
  for (let i = 0; i < 3; i++)
    expect(
      (await handler.fetch(markPrerender(new Request("http://localhost/login", { headers: { accept: "text/html" } }))))
        .status,
    ).toBe(200)
  expect((await get("/login", { headers: { accept: "text/html" } })).status).toBe(200)
})

test("the config refuses a bad rule and a bad server.requestIP with their messages", () => {
  const problems = (config: object) => validateConfig(config as never)
  expect(problems({ server: { requestIP: { trustedHops: 0 } } })).toEqual([
    "server.requestIP.trustedHops must be an integer from 1 to 10 (got 0)",
  ])
  expect(problems({ server: { requestIP: { trustedHops: 11, xForwardedFor: "yes", hops: 1 } } })).toEqual([
    "server.requestIP.hops is not an option; use xForwardedFor or trustedHops",
    'server.requestIP.xForwardedFor must be a boolean (got "yes")',
    "server.requestIP.trustedHops must be an integer from 1 to 10 (got 11)",
  ])
  expect(problems({ server: { requestIP: true } })).toEqual([
    "server.requestIP must be { xForwardedFor?: boolean, trustedHops?: number } (got true)",
  ])
  expect(problems({ server: { requestIP: { xForwardedFor: true, trustedHops: 10 } } })).toEqual([])
  const rule = (rateLimit: unknown) => problems({ routeRules: { "/login": { rateLimit } } })
  expect(rule({ limit: 5, window: 60 })).toEqual([])
  expect(rule(false)).toEqual([])
  expect(rule({ limit: 0, window: 86_401 })).toEqual([
    'routeRules["/login"].rateLimit.limit must be an integer from 1 to 1000000 (got 0)',
    'routeRules["/login"].rateLimit.window must be an integer of seconds from 1 to 86400 (got 86401)',
  ])
  expect(rule({ limit: 5, window: 60, key: "fingerprint" })).toEqual([])
  expect(rule({ limit: 5, window: 60, key: "session" })).toEqual([
    'routeRules["/login"].rateLimit.key must be "ip" or "fingerprint" (got "session")',
  ])
  expect(rule({ limit: 5, window: 60, storage: "x" })).toEqual([
    'routeRules["/login"].rateLimit must be false or { limit: number, window: number, key?: "ip" | "fingerprint" } (got an object)',
  ])
  expect(rule(true)).toEqual([
    'routeRules["/login"].rateLimit must be false or { limit: number, window: number, key?: "ip" | "fingerprint" } (got true)',
  ])
})

const ONCE = { retry: 0 }

for (const tenants of [false, true])
  describe(`an in-process $fetch ${tenants ? "with" : "without"} tenants`, () => {
    afterEach(() => setTenantResolver(undefined))

    function calling(rateLimit: RouteRule["rateLimit"], server: { requestIP?: { xForwardedFor: boolean } } = {}) {
      const status = (work: Promise<unknown>) =>
        work.then(
          () => 200,
          (error: { status: number }) => error.status,
        )
      const cached = defineCachedFunction((_key: string) => status($fetch("/api/limited", ONCE)), { maxAge: 60 })
      const routes: Record<string, (event: HamurEvent) => unknown> = {
        "/api/limited": () => ({ ok: true }),
        "/api/bare": () => status($fetch("/api/limited", ONCE)),
        "/api/bound": (event) => status(createFetch({ local: () => handler.fetch, event })("/api/limited", ONCE)),
        "/api/copied": () =>
          status($fetch("/api/limited", { ...ONCE, headers: { "x-forwarded-for": "198.51.100.7" } })),
        "/api/deep": () => $fetch("/api/bare"),
        "/api/cached": () => cached(crypto.randomUUID()),
        "/api/kept": () =>
          status($fetch(`/api/limited?${crypto.randomUUID()}`, { ...ONCE, serverCache: { maxAge: 60 } })),
      }
      const handler = createAppHandler({
        routes: [],
        adapter: { render: async () => ({ body: "" }) },
        rootId: "r",
        asyncContext: () => new AsyncLocalStorage<RequestStore>(),
        site: siteBase(
          {
            url: "https://example.com",
            ...(tenants ? { tenants: [{ id: "a", hosts: ["a.com"], url: "https://a.com" }] } : {}),
          },
          "production",
        ),
        siteEnv: {},
        routeRules: { "/api/limited": { rateLimit } },
        server: { logLevel: "silent", ...server },
        serverRoutes: rawRoutes(
          Object.entries(routes).map(([path, run]) => ({ name: path, path, handler: async () => ({ default: run }) })),
        ),
      } as unknown as Parameters<typeof createAppHandler>[0])
      const ask = async (path: string, address?: string, headers: Record<string, string> = {}) => {
        const response = await handler.fetch(
          new Request(`http://a.com${path}`, { headers }),
          address ? { address } : {},
        )
        return path === "/api/limited" ? response.status : ((await response.json()) as number)
      }
      return { ask, status }
    }
    const DOORS = ["/api/bare", "/api/bound", "/api/copied", "/api/deep", "/api/cached", "/api/kept"]

    for (const key of ["ip", "fingerprint"] as const)
      test.each(DOORS)(`from %s counts under the address of its request, by ${key}`, async (door) => {
        const { ask } = calling({ limit: 1, window: 60, key })
        for (const address of ["203.0.113.1", "203.0.113.2", "203.0.113.3"])
          expect([address, await ask(door, address)]).toEqual([address, 200])
        expect(await ask(door, "203.0.113.1")).toBe(429)
        expect(await ask("/api/limited", "203.0.113.2")).toBe(429)
        expect(await ask("/api/limited", "203.0.113.4")).toBe(200)
      })

    test("reads the address as server.requestIP says, from the headers of its request alone", async () => {
      const { ask } = calling({ limit: 1, window: 60 }, { requestIP: { xForwardedFor: true } })
      const via = (forwarded: string) => ask("/api/copied", "10.0.0.9", { "x-forwarded-for": forwarded })
      expect(await via("203.0.113.1")).toBe(200)
      expect(await via("203.0.113.2")).toBe(200)
      expect(await via("203.0.113.1")).toBe(429)
    })

    test("of a request with no known address counts with the others that have none", async () => {
      const { ask } = calling({ limit: 1, window: 60 })
      expect(await ask("/api/limited")).toBe(200)
      expect(await ask("/api/limited")).toBe(429)
      expect(await ask("/api/bare")).toBe(429)
    })

    test("made by no request is not counted", async () => {
      const { ask, status } = calling({ limit: 1, window: 60 })
      await ask("/api/bare", "203.0.113.1")
      for (let i = 0; i < 3; i++) {
        const { response } = await $fetch.raw("/api/limited")
        expect([response.status, response.headers.get("ratelimit-limit")]).toEqual([200, null])
        expect(await $fetch<number>("/api/deep")).toBe(200)
        expect(await $fetch<number>("/api/cached")).toBe(200)
        expect(await status($fetch(`/api/limited?${i}`, { ...ONCE, serverCache: { maxAge: 60 } }))).toBe(200)
      }
      expect(await ask("/api/limited")).toBe(200)
    })
  })
