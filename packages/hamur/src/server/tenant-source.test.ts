import { afterEach, describe, expect, jest, setSystemTime, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { RenderContext } from "../adapter/types.ts"
import type { LazyRoute } from "../app/routes.ts"
import type { LogRecord } from "../log/index.ts"
import type { RequestStore } from "./context.ts"
import type { HamurEvent } from "./event.ts"
import { createContext } from "../build/context.ts"
import * as kit from "../kit/index.ts"
import { checkPreset } from "../presets/check.ts"
import { getPreset } from "../presets/index.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { defineHandler } from "../runtime/function.ts"
import { resolveSite, siteBase, type SiteTenant } from "../shared/site.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { createHooks } from "../hooks/index.ts"
import { defineCachedFunction } from "./cache.ts"
import { useSiteConfig } from "./config.ts"
import { $fetch, createFetch } from "./fetch.ts"
import { getRouteRules } from "./route-rules.ts"
import type { ServerHooks } from "./plugin.ts"
import {
  createTenantResolver,
  defineTenantSource,
  setTenantResolver,
  siteOfTenant,
  type TenantSource,
  unownedRequestHost,
} from "./tenant-source.ts"
import { getRequestURL } from "./utils.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  jest.useRealTimers()
  setSystemTime()
  setTenantResolver(undefined)
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const route = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

type Answer = SiteTenant & { id: string }

const C: Answer = { id: "c", hosts: ["c.com", "www.c.com"], url: "https://c.com/", name: "C" }

/** A source that answers from `table`, recording each host it is asked. */
function sourceOf(table: Record<string, Answer | Error>, more: Partial<TenantSource> = {}) {
  const asked: string[] = []
  const source = defineTenantSource({
    async lookup(host) {
      asked.push(host)
      const answer = table[host]
      if (answer instanceof Error) throw answer
      return answer
    },
    ...more,
  })
  return { source, asked }
}

function serve(
  source: TenantSource,
  options: {
    origin?: string
    routeRules?: Record<string, unknown>
    server?: { trustProxy?: boolean; allowedHosts?: string[] }
  } = {},
) {
  const renders: RenderContext[] = []
  const messages: string[] = []
  let count = 0
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async (ctx) => (renders.push(ctx), { body: `<p>render ${++count}</p>` }) },
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase(
      {
        url: "https://example.com",
        name: "Example",
        tenants: [{ id: "a", hosts: ["a.com"], url: "https://a.com", name: "A" }],
      },
      "production",
    ),
    siteEnv: {},
    tenantSource: source,
    logSink: { factory: () => ({ write: (record: LogRecord) => void messages.push(record.msg) }), src: "test" },
    ...options,
  } as Parameters<typeof createAppHandler>[0])
  const get = async (url: string, headers: Record<string, string> = {}) => {
    const before = renders.length
    const response = await handler.fetch(new Request(url, { headers: { accept: "text/html", ...headers } }))
    const text = await response.text()
    const ctx = renders.length > before ? renders.at(-1) : undefined
    return {
      status: response.status,
      text,
      html: ctx?.head.render().head.join("") ?? "",
      payload: ctx && (JSON.parse(JSON.stringify(ctx.payload)) as { origin?: string; config: { site?: unknown } }),
    }
  }
  const logged = (message: string) => messages.filter((line) => line === message).length
  return { get, logged }
}

describe("a tenant source", () => {
  test("the config list is matched first; any other host asks the source, whose answer is the request's site", async () => {
    const { source, asked } = sourceOf({ "c.com": C })
    const { get } = serve(source)
    const a = await get("http://a.com/")
    expect(asked).toEqual([])
    expect(a.payload!.config.site).toMatchObject({ url: "https://a.com", name: "A", tenant: "a" })
    const c = await get("http://C.com:8080/")
    expect(asked).toEqual(["c.com"])
    expect(c.html).toContain('<link rel="canonical" href="https://c.com/" data-hamur-head>')
    expect(c.payload!.config.site).toMatchObject({ url: "https://c.com", name: "C", tenant: "c" })
    const other = await get("http://evil.test/")
    expect(asked).toEqual(["c.com", "evil.test"])
    expect(other.html).toContain('<link rel="canonical" href="https://example.com/" data-hamur-head>')
    expect(JSON.stringify(other.payload!.config.site)).not.toContain("c.com")
  })

  test("an answer is kept maxAge seconds and a miss missMaxAge seconds, each 30 and 5 by default", async () => {
    const start = Date.parse("2026-01-01T00:00:00Z")
    setSystemTime(start)
    const { source, asked } = sourceOf({ "c.com": C })
    const { get } = serve(source)
    const count = (host: string) => asked.filter((name) => name === host).length
    await get("http://c.com/")
    await get("http://c.com/")
    await get("http://d.com/")
    await get("http://d.com/")
    expect([count("c.com"), count("d.com")]).toEqual([1, 1])
    setSystemTime(start + 4_000)
    await get("http://d.com/")
    expect(count("d.com")).toBe(1)
    setSystemTime(start + 6_000)
    await get("http://d.com/")
    expect(count("d.com")).toBe(2)
    setSystemTime(start + 29_000)
    await get("http://c.com/")
    expect(count("c.com")).toBe(1)
    setSystemTime(start + 31_000)
    expect((await get("http://c.com/")).payload!.config.site).toMatchObject({ tenant: "c" })
    expect(count("c.com")).toBe(2)
  })

  test("maxAge and missMaxAge of the source set how long its answers are kept", async () => {
    const start = Date.parse("2026-01-01T00:00:00Z")
    setSystemTime(start)
    const { source, asked } = sourceOf({ "c.com": C }, { maxAge: 120, missMaxAge: 0 })
    const { get } = serve(source)
    await get("http://c.com/")
    await get("http://d.com/")
    setSystemTime(start + 60_000)
    await get("http://c.com/")
    await get("http://d.com/")
    expect(asked).toEqual(["c.com", "d.com", "d.com"])
  })

  test("an answer whose id or host the config list holds is dropped, with its line once per host", async () => {
    const start = Date.parse("2026-01-01T00:00:00Z")
    setSystemTime(start)
    const { source, asked } = sourceOf({
      "c.com": { id: "a", hosts: ["c.com"], url: "https://c.com" },
      "d.com": { id: "d", hosts: ["d.com", "a.com"], url: "https://d.com" },
    })
    const { get, logged } = serve(source)
    const c = await get("http://c.com/")
    expect(c.html).toContain('<link rel="canonical" href="https://example.com/" data-hamur-head>')
    await get("http://d.com/")
    setSystemTime(start + 10_000)
    await get("http://c.com/")
    await get("http://d.com/")
    expect(asked).toEqual(["c.com", "d.com", "c.com", "d.com"])
    expect(
      logged('site.tenants: the tenant source answered "c.com" with id "a", which the config list already holds'),
    ).toBe(1)
    expect(
      logged('site.tenants: the tenant source answered "d.com" with id "d", which the config list already holds'),
    ).toBe(1)
  })

  test("an answer is checked as a config entry is and dropped with its message", async () => {
    const { source } = sourceOf({
      "c.com": { id: "C C", hosts: ["c.com"], url: "c.com" },
      "d.com": { id: "base", hosts: ["d.com"], url: "https://d.com" },
      "e.com": { hosts: ["e.com"], url: "https://e.com" } as Answer,
      "f.com": { id: "f", hosts: Object.assign(new Array<string>(2), { 1: "f.com" }), url: "https://f.com" },
    })
    const { get, logged } = serve(source)
    expect((await get("http://c.com/")).html).toContain('href="https://example.com/"')
    await get("http://d.com/")
    await get("http://e.com/")
    expect((await get("http://f.com/")).html).toContain('href="https://example.com/"')
    expect(
      logged(
        "site.tenants: the tenant source answered.hosts[0] undefined must be a host name in lower case, without a port or wildcard",
      ),
    ).toBe(1)
    expect(
      logged('site.tenants: the tenant source answered.url "c.com" must be an origin such as "https://c.com"'),
    ).toBe(1)
    expect(
      logged('site.tenants: the tenant source answered.id must match /^[a-z0-9][a-z0-9-]{0,62}$/ (got "C C")'),
    ).toBe(1)
    expect(logged('site.tenants: the tenant source answered.id "base" names the base site; choose another')).toBe(1)
    expect(
      logged("site.tenants: the tenant source answered.id must match /^[a-z0-9][a-z0-9-]{0,62}$/ (got undefined)"),
    ).toBe(1)
  })

  test("a failing lookup answers 503 with its line, never the base site, and is not kept", async () => {
    const table: Record<string, Answer | Error> = { "c.com": new Error("database is down") }
    const { source, asked } = sourceOf(table)
    const { get, logged } = serve(source)
    const failed = await get("http://c.com/")
    expect(failed.status).toBe(503)
    expect(failed.text).not.toContain("render")
    expect(logged('site.tenants: the tenant source failed for host "c.com": database is down')).toBe(1)
    table["c.com"] = C
    const served = await get("http://c.com/")
    expect(served.status).toBe(200)
    expect(served.payload!.config.site).toMatchObject({ tenant: "c" })
    expect(asked).toEqual(["c.com", "c.com"])
  })

  test("a lookup that has not answered in 5 seconds answers 503 with its line and is not kept", async () => {
    jest.useFakeTimers()
    const asked: string[] = []
    let called!: () => void
    const first = new Promise<void>((resolve) => (called = resolve))
    const source = defineTenantSource({
      lookup(host) {
        asked.push(host)
        if (asked.length > 1) return Promise.resolve(C)
        called()
        return new Promise(() => {})
      },
    })
    const { get, logged } = serve(source)
    const pending = get("http://c.com/")
    await first
    jest.advanceTimersByTime(5_000)
    const failed = await pending
    expect(failed.status).toBe(503)
    expect(failed.text).not.toContain("render")
    expect(
      logged('site.tenants: the tenant source failed for host "c.com": the lookup did not answer in 5 seconds'),
    ).toBe(1)
    jest.useRealTimers()
    const served = await get("http://c.com/")
    expect(served.status).toBe(200)
    expect(served.payload!.config.site).toMatchObject({ tenant: "c" })
    expect(asked).toEqual(["c.com", "c.com"])
  })

  test("under trustProxy an X-Forwarded-Host a server.allowedHosts list does not name is taken only when the source answers it", async () => {
    const D: Answer = { id: "d", hosts: ["d.com"], url: "https://d.com", name: "D" }
    const { source, asked } = sourceOf({ "d.com": D })
    const { get } = serve(source, { server: { trustProxy: true, allowedHosts: ["example.com"] } })
    const d = await get("http://internal/", { "x-forwarded-host": "D.com:443" })
    expect(d.payload!.config.site).toMatchObject({ url: "https://d.com", name: "D", tenant: "d" })
    const other = await get("http://internal/", { "x-forwarded-host": "evil.test" })
    expect(other.html).toContain('<link rel="canonical" href="https://example.com/" data-hamur-head>')
    expect(asked).toEqual(["d.com", "evil.test", "internal"])
  })

  describe("an in-process $fetch", () => {
    type Call = (fetch: typeof $fetch) => Promise<unknown>
    const D: Answer = { id: "d", hosts: ["d.com"], url: "https://d.com", name: "D" }
    const read = (tenant: string, origin: string, unowned = false) => ({ tenant, origin, unowned })

    /** An app behind a proxy that sends every host to `http://internal`; `a.com` is in `site.tenants`. */
    function behindProxy(
      table: Record<string, Answer | Error>,
      call: Call = (fetch) => fetch("/api/site"),
      routeRules: Record<string, unknown> = {},
    ) {
      const { source, asked } = sourceOf(table)
      const hooks = createHooks<ServerHooks>()
      const asks = (path: string, run: (event: HamurEvent) => unknown) => ({
        name: path,
        path,
        handler: async () => ({ default: run }),
      })
      const app = crypto.randomUUID()
      const cachedRead = defineCachedFunction((_origin: string) => $fetch("/api/site"), {
        getKey: (origin) => `${app}|${origin}`,
        maxAge: 60,
      })
      const handler = createAppHandler({
        routes: [route("index", "/")],
        adapter: { render: async (ctx: RenderContext) => ({ body: JSON.stringify(await call(ctx.app.fetch!)) }) },
        rootId: "r",
        runtime: { name: "bun" },
        asyncContext: () => new AsyncLocalStorage<RequestStore>(),
        site: siteBase(
          {
            url: "https://example.com",
            name: "Example",
            tenants: [{ id: "a", hosts: ["a.com"], url: "https://a.com", name: "A" }],
          },
          "production",
        ),
        siteEnv: {},
        tenantSource: source,
        server: { trustProxy: true, allowedHosts: ["example.com", "a.com"], logLevel: "silent" },
        routeRules,
        hooks,
        serverRoutes: rawRoutes([
          asks("/api/site", (event) => ({
            tenant: useSiteConfig(event).tenant ?? "base",
            origin: getRequestURL(event).origin,
            unowned: unownedRequestHost(event),
          })),
          asks("/api/bound", (event) => call(createFetch({ local: () => handler.fetch, event }))),
          asks("/api/rule", (event) => getRouteRules(event).headers?.["x-rule"] ?? "none"),
          asks("/api/bare", () => call($fetch)),
          asks("/api/deep", () => $fetch("/api/bare")),
          asks("/api/cached", (event) => cachedRead(getRequestURL(event).origin)),
        ]),
      } as unknown as Parameters<typeof createAppHandler>[0])
      const get = async (path: string, forwarded?: string, host = "internal") => {
        const response = await handler.fetch(
          new Request(`http://${host}${path}`, {
            headers: {
              accept: path === "/" ? "text/html" : "application/json",
              ...(forwarded ? { "x-forwarded-host": forwarded, "x-forwarded-proto": "https" } : {}),
            },
          }),
        )
        const text = await response.text()
        if (path !== "/") return response.ok ? (JSON.parse(text) as unknown) : response.status
        return JSON.parse(/<div id="r">(.*?)<\/div>/.exec(text)![1]!) as unknown
      }
      return { get, asked, hooks, handler }
    }
    const DOORS = ["/", "/api/bound", "/api/bare", "/api/deep", "/api/cached"]

    test.each(DOORS)(
      "from %s has the tenant and the origin of its request, and the source is asked once",
      async (door) => {
        const { get, asked } = behindProxy({ "c.com": C, internal: D, localhost: D })
        expect(await get(door, "c.com")).toEqual(read("c", "https://c.com"))
        expect(asked).toEqual(["c.com"])
        expect(await get(door, "a.com")).toEqual(read("a", "https://a.com"))
        expect(await get(door, "example.com")).toEqual(read("base", "https://example.com"))
        expect(await get(door, undefined, "c.com")).toEqual(read("c", "http://c.com"))
        expect(asked).toEqual(["c.com"])
      },
    )

    test.each(DOORS)("from %s on a host nobody owns is as unowned as its request", async (door) => {
      const { get } = behindProxy({})
      expect(await get(door, undefined, "evil.test")).toEqual(read("base", "http://evil.test", true))
    })

    test.each(["/", "/api/bound", "/api/bare"])(
      "from %s takes no tenant from a header of the call or of a hook",
      async (door) => {
        const other = {
          host: "a.com",
          "x-forwarded-host": "a.com",
          "x-forwarded-proto": "http",
          forwarded: "host=a.com",
        }
        const copied = behindProxy({ "c.com": C }, (fetch) => fetch("/api/site", { headers: other }))
        expect(await copied.get(door, "c.com")).toEqual(read("c", "https://c.com"))
        const hooked = behindProxy({ "c.com": C })
        hooked.hooks.hook("fetch:request", ({ request }) => new Request(request, { headers: other }))
        expect(await hooked.get(door, "c.com")).toEqual(read("c", "https://c.com"))
      },
    )

    test.each(["/", "/api/bound", "/api/bare"])(
      "from %s with serverCache keeps one answer per tenant",
      async (door) => {
        const { get } = behindProxy({ "c.com": C, "d.com": D }, (fetch) =>
          fetch("/api/site", { serverCache: { maxAge: 60 } }),
        )
        for (const [host, tenant] of [
          ["c.com", "c"],
          ["d.com", "d"],
          ["c.com", "c"],
          ["example.com", "base"],
        ] as const)
          expect(await get(door, host)).toEqual(read(tenant, `https://${host}`))
      },
    )

    test("made by no request is the base site's, whose host no gate takes for one nobody owns", async () => {
      const { get, asked } = behindProxy({ localhost: D })
      await get("/api/site", "a.com")
      expect(await $fetch("/api/site")).toEqual(read("base", "http://localhost"))
      expect(asked).toEqual([])
    })

    test("made by no request is so through a rewrite and a cache, at any depth, and a `localhost` from outside is not", async () => {
      const rules = { "/api/moved": { rewrite: "/api/site" }, "/api/far": { rewrite: "/api/cached" } }
      const paths = ["/api/bare", "/api/deep", "/api/cached", "/api/moved", "/api/far"]
      const inside = behindProxy({}, undefined, rules)
      await inside.get("/api/site", "a.com")
      for (const path of paths) expect([path, await $fetch(path)]).toEqual([path, read("base", "http://localhost")])
      const outside = behindProxy({}, undefined, rules)
      for (const path of paths)
        expect([path, await outside.get(path, undefined, "localhost")]).toEqual([
          path,
          read("base", "http://localhost", true),
        ])
    })

    const onHost = (name: string) => ({
      when: { has: [{ type: "host", value: `${name}\\.com` }] },
      headers: { "x-rule": name },
    })
    const hostRules = { "/api/rule": [onHost("a"), onHost("c"), onHost("d")] }
    const asRuled: Call = async (fetch) => {
      const { data, response } = await fetch.raw("/api/rule", { headers: { "x-forwarded-host": "a.com" } })
      return [data, response.headers.get("x-rule")]
    }

    test.each(DOORS.slice(0, 4))("from %s has the route rules of the host of its request", async (door) => {
      const { get } = behindProxy({ "c.com": C, "d.com": D }, asRuled, hostRules)
      expect(await get(door, "c.com")).toEqual(["c", "c"])
      expect(await get(door, undefined, "d.com")).toEqual(["d", "d"])
      expect(await get(door, "example.com")).toEqual(["none", null])
    })

    test("a request whose forwarded host the source answers has the route rules of that host", async () => {
      const { handler } = behindProxy({ "c.com": C }, undefined, hostRules)
      const ask = async (host: string) => {
        const response = await handler.fetch(
          new Request("http://a.com/api/rule", { headers: { "x-forwarded-host": host } }),
        )
        return [await response.text(), response.headers.get("x-rule")]
      }
      expect(await ask("c.com")).toEqual(["c", "c"])
      expect(await ask("evil.test")).toEqual(["a", "a"])
    })

    test("made while its request answers a failed lookup is a 503", async () => {
      const { handler, hooks } = behindProxy({ "c.com": new Error("down") })
      let inner: unknown
      let failures = 0
      hooks.hook("error", async (_error, event) => {
        if (failures++) return
        const fetch = createFetch({ local: () => handler.fetch, ...(event ? { event } : {}) })
        inner = await fetch("/api/site").catch((error: { status: number }) => error.status)
      })
      await handler.fetch(new Request("http://c.com/"))
      expect(inner).toBe(503)
    })
  })

  test("a $fetch of an absolute URL is sent as it is, with nothing of the tenant", async () => {
    const seen: Array<[string, string | null]> = []
    using upstream = Bun.serve({
      port: 0,
      fetch(request) {
        seen.push([new URL(request.url).pathname, request.headers.get("x-forwarded-host")])
        return Response.json("upstream")
      },
    })
    const { source } = sourceOf({ "c.com": C })
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      runtime: { name: "bun" },
      site: siteBase({ url: "https://example.com" }, "production"),
      siteEnv: {},
      tenantSource: source,
      server: { trustProxy: true, allowedHosts: ["example.com"] },
      serverRoutes: rawRoutes([
        { name: "out", path: "/out", handler: async () => ({ default: () => $fetch(`${upstream.url.origin}/x`) }) },
      ]),
    } as unknown as Parameters<typeof createAppHandler>[0])
    const response = await handler.fetch(
      new Request("http://internal/out", { headers: { "x-forwarded-host": "c.com" } }),
    )
    expect(await response.text()).toContain("upstream")
    expect(seen).toEqual([["/x", null]])
  })

  test("a failing lookup's error page carries none of the base site's name or url, and its site has tenant \"\"", async () => {
    const { source } = sourceOf({ "c.com": new Error("database is down") })
    const handler = createAppHandler({
      routes: [route("index", "/")],
      adapter: { render: async () => ({ body: "<p>render</p>" }) },
      rootId: "r",
      errorPage: "E",
      runtime: { name: "bun" },
      site: siteBase({ url: "https://example.com", name: "Example", indexable: true }, "production"),
      siteEnv: {},
      tenantSource: source,
      server: { logLevel: "silent" },
    } as unknown as Parameters<typeof createAppHandler>[0])
    const response = await handler.fetch(new Request("http://c.com/", { headers: { accept: "text/html" } }))
    const text = await response.text()
    expect(response.status).toBe(503)
    expect(text).toContain("<title>503 Service Unavailable</title>")
    expect(text).not.toContain("Example")
    expect(text).not.toContain("example.com")
    expect(text).toContain('"site":{"indexable":false,"headDefaults":false,"tenant":""}')
  })

  test("the base site's own hosts are never asked of the source, and an answer that claims one is dropped", async () => {
    const { source, asked } = sourceOf({
      "c.com": { id: "c", hosts: ["c.com", "public.test"], url: "https://c.com" },
      "example.com": { id: "x", hosts: ["example.com"], url: "https://example.com", name: "Claimed" },
      "public.test": new Error("never asked"),
    })
    const { get, logged } = serve(source, { origin: "https://public.test" })
    expect((await get("http://example.com/")).status).toBe(200)
    expect((await get("http://public.test/")).status).toBe(200)
    expect(asked).toEqual([])
    const c = await get("http://c.com/")
    expect(c.payload!.config.site).toEqual({ url: "https://example.com", name: "Example" })
    expect(asked).toEqual(["c.com"])
    expect(
      logged('site.tenants: the tenant source answered "c.com" with host "public.test", which is the base site\'s'),
    ).toBe(1)
  })

  test("siteOfTenant gives a tenant's site outside a request: the config list's, then the source's", async () => {
    const { source } = sourceOf({ "c.com": C })
    const { get } = serve(source)
    expect(await siteOfTenant("a")).toMatchObject({ url: "https://a.com", name: "A", tenant: "a" })
    expect(await siteOfTenant("c")).toBeUndefined()
    await get("http://c.com/")
    expect(await siteOfTenant("c")).toMatchObject({ url: "https://c.com", name: "C", tenant: "c" })
    expect(await siteOfTenant("base")).toMatchObject({ url: "https://example.com", tenant: "base" })
    expect(await siteOfTenant("nobody")).toBeUndefined()
  })

  test("under app.origin a source tenant's request has its url's origin and cache entries of its own host", async () => {
    const { source } = sourceOf({ "kept.test": { id: "kept", hosts: ["kept.test"], url: "https://kept.test" } })
    const { get } = serve(source, { origin: "https://origin.test", routeRules: { "/": { cache: { maxAge: 60 } } } })
    const base = await get("http://origin.test/")
    expect(base.text).toContain("render 1")
    expect(base.payload!.origin).toBe("https://origin.test")
    const kept = await get("http://kept.test/")
    expect(kept.text).toContain("render 2")
    expect(kept.payload!.origin).toBe("https://kept.test")
    expect(kept.payload!.config.site).toMatchObject({ tenant: "kept" })
    expect((await get("http://kept.test/")).text).toContain("render 2")
    expect((await get("http://evil.test/")).text).toContain("render 1")
  })
})

describe("siteOfTenant with byId", () => {
  const byIdOf = (table: Record<string, Answer | Error | undefined>) => {
    const ids: string[] = []
    return {
      ids,
      byId: async (id: string) => {
        ids.push(id)
        const answer = table[id]
        if (answer instanceof Error) throw answer
        return answer
      },
    }
  }

  test("answers a source tenant in an instance that served no request of it, and keeps the answer under every host it lists", async () => {
    const { ids, byId } = byIdOf({ c: C })
    const { source, asked } = sourceOf({}, { byId })
    const { get } = serve(source)
    expect(await siteOfTenant("c")).toMatchObject({ url: "https://c.com", name: "C", tenant: "c" })
    expect(await siteOfTenant("c")).toMatchObject({ tenant: "c" })
    expect(ids).toEqual(["c"])
    expect((await get("http://www.c.com/")).payload!.config.site).toMatchObject({ tenant: "c" })
    expect((await get("http://c.com/")).payload!.config.site).toMatchObject({ tenant: "c" })
    expect(asked).toEqual([])
    expect(await siteOfTenant("a")).toMatchObject({ tenant: "a" })
    expect(await siteOfTenant("base")).toMatchObject({ tenant: "base" })
    expect(ids).toEqual(["c"])
  })

  test("a miss is kept missMaxAge seconds and an answer maxAge seconds", async () => {
    setSystemTime(new Date("2026-12-18T00:00:00Z"))
    const table: Record<string, Answer | undefined> = {}
    const { ids, byId } = byIdOf(table)
    const { source } = sourceOf({}, { byId, maxAge: 60, missMaxAge: 10 })
    serve(source)
    expect(await siteOfTenant("c")).toBeUndefined()
    table.c = C
    setSystemTime(new Date("2026-12-18T00:00:09Z"))
    expect(await siteOfTenant("c")).toBeUndefined()
    setSystemTime(new Date("2026-12-18T00:00:11Z"))
    expect(await siteOfTenant("c")).toMatchObject({ tenant: "c" })
    setSystemTime(new Date("2026-12-18T00:01:10Z"))
    expect(await siteOfTenant("c")).toMatchObject({ tenant: "c" })
    expect(ids).toEqual(["c", "c"])
    setSystemTime(new Date("2026-12-18T00:01:12Z"))
    await siteOfTenant("c")
    expect(ids).toEqual(["c", "c", "c"])
  })

  test("a host lookup's answer clears the id's miss, so an expired answer asks byId again", async () => {
    const start = Date.parse("2026-12-18T00:00:00Z")
    setSystemTime(start)
    const table: Record<string, Answer | undefined> = {}
    const { ids, byId } = byIdOf(table)
    const { source } = sourceOf({ "c.com": C }, { byId, maxAge: 1, missMaxAge: 60 })
    const { get } = serve(source)
    expect(await siteOfTenant("c")).toBeUndefined()
    table.c = C
    expect((await get("http://c.com/")).payload!.config.site).toMatchObject({ tenant: "c" })
    expect(await siteOfTenant("c")).toMatchObject({ tenant: "c" })
    setSystemTime(start + 3_000)
    expect(await siteOfTenant("c")).toMatchObject({ tenant: "c" })
    expect(ids).toEqual(["c", "c"])
  })

  test("an answer with another id is dropped with its line, once per id", async () => {
    const { byId } = byIdOf({ a2: { ...C, id: "b" } })
    const { source } = sourceOf({}, { byId, missMaxAge: 0 })
    const { logged } = serve(source)
    expect(await siteOfTenant("a2")).toBeUndefined()
    expect(await siteOfTenant("a2")).toBeUndefined()
    expect(logged('site.tenants: the tenant source answered id "b" when asked for id "a2"')).toBe(1)
  })

  test("an answer that fails the check of a config entry, or holds a config tenant's id, is dropped with its line", async () => {
    const { byId } = byIdOf({ x: { id: "x", hosts: ["x.com"], url: "x.com" }, a: { ...C, id: "a" } })
    const { source } = sourceOf({}, { byId })
    const { logged } = serve(source)
    expect(await siteOfTenant("x")).toBeUndefined()
    expect(
      logged('site.tenants: the tenant source answered.url "x.com" must be an origin such as "https://x.com"'),
    ).toBe(1)
    expect(await siteOfTenant("a")).toMatchObject({ url: "https://a.com", tenant: "a" })
  })

  test("a byId that throws rejects siteOfTenant with its error and logs its line; the failure is not kept", async () => {
    const table: Record<string, Answer | Error> = { c: new Error("database is down") }
    const { ids, byId } = byIdOf(table)
    const { source } = sourceOf({}, { byId })
    const { logged } = serve(source)
    await expect(siteOfTenant("c")).rejects.toThrow("database is down")
    expect(logged('site.tenants: the tenant source failed for id "c": database is down')).toBe(1)
    table.c = C
    expect(await siteOfTenant("c")).toMatchObject({ tenant: "c" })
    expect(ids).toEqual(["c", "c"])
  })

  test("a byId that has not answered in 5 seconds rejects with its line", async () => {
    jest.useFakeTimers()
    let called!: () => void
    const first = new Promise<void>((resolve) => (called = resolve))
    const { source } = sourceOf(
      {},
      {
        byId: () => {
          called()
          return new Promise(() => {})
        },
      },
    )
    const { logged } = serve(source)
    const pending = siteOfTenant("c")
    await first
    jest.advanceTimersByTime(5_000)
    await expect(pending).rejects.toThrow("the lookup did not answer in 5 seconds")
    expect(logged('site.tenants: the tenant source failed for id "c": the lookup did not answer in 5 seconds')).toBe(1)
  })
})

describe("the kept answers", () => {
  test("misses are kept apart, so any number of unknown hosts never pushes a tenant out", async () => {
    const asked: string[] = []
    const site = resolveSite(siteBase({ url: "https://example.com" }, "production"), {}, "bun")
    const resolver = createTenantResolver({
      site,
      tenants: new Map(),
      source: defineTenantSource({
        async lookup(host) {
          asked.push(host)
          return host === "c.com" ? C : undefined
        },
      }),
      baseHosts: () => ["example.com"],
      warn() {},
      error() {},
    })
    expect(await resolver.resolve("c.com")).toMatchObject({ tenant: "c" })
    for (let index = 0; index < 10_001; index++) await resolver.resolve(`r${index}.test`)
    expect(await resolver.resolve("c.com")).toMatchObject({ tenant: "c" })
    expect(asked.filter((host) => host === "c.com")).toHaveLength(1)
  })
})

describe("a forgotten host", () => {
  const A: Answer = { id: "a", hosts: ["a.com"], url: "https://shop.com", name: "A" }
  const resolverOf = (source: TenantSource) =>
    createTenantResolver({
      site: resolveSite(siteBase({ url: "https://example.com" }, "production"), {}, "bun"),
      tenants: new Map(),
      source,
      baseHosts: () => ["example.com"],
      warn: () => {},
      error: () => {},
    })

  test("is asked again at once, whether an answer or a miss was kept, and no other", async () => {
    const table: Record<string, Answer> = { "a.com": A, "shop.com": { ...A, hosts: ["shop.com"] }, "c.com": C }
    const { source, asked } = sourceOf(table)
    const resolver = resolverOf(source)
    for (const host of ["a.com", "shop.com", "c.com", "new.com"]) await resolver.resolve(host)
    table["shop.com"] = { ...C, hosts: ["shop.com"] }
    asked.length = 0
    resolver.forget(["shop.com", "a.com"])
    expect((await resolver.resolve("shop.com"))?.tenant).toBe("c")
    for (const host of ["a.com", "c.com", "new.com"]) await resolver.resolve(host)
    expect(asked).toEqual(["shop.com", "a.com"])
    resolver.forget(["new.com"])
    await resolver.resolve("new.com")
    expect(asked.at(-1)).toBe("new.com")
  })

  test("is not kept by a lookup that was running", async () => {
    const answers: Array<(answer: Answer) => void> = []
    const resolver = resolverOf({ lookup: () => new Promise((resolve) => answers.push(resolve)) })
    const first = resolver.resolve("shop.com")
    resolver.forget(["shop.com"])
    answers[0]!({ ...A, hosts: ["shop.com"] })
    await Promise.resolve()
    while (answers.length < 2) await new Promise((resolve) => setTimeout(resolve, 0))
    answers[1]!({ ...C, hosts: ["shop.com"] })
    expect((await first)?.tenant).toBe("c")
    expect((await resolver.resolve("shop.com"))?.tenant).toBe("c")
  })

  const turns = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve()
  }

  test("asks a running lookup again only for a host it asked or answers", async () => {
    const answers: Array<(answer: Answer) => void> = []
    const resolver = resolverOf({ lookup: () => new Promise((resolve) => answers.push(resolve)) })
    const answer = { ...A, hosts: ["shop.com", "www.shop.com"] }
    const unrelated = resolver.resolve("shop.com")
    resolver.forget(["other.com"])
    answers[0]!(answer)
    expect((await unrelated)?.tenant).toBe("a")
    expect(answers).toHaveLength(1)
    resolver.forget(["shop.com"])
    const named = resolver.resolve("shop.com")
    resolver.forget(["www.shop.com"])
    answers[1]!(answer)
    await turns()
    expect(answers).toHaveLength(3)
    answers[2]!(answer)
    expect((await named)?.tenant).toBe("a")
  })

  test("gives a lookup one time limit, however often it is asked again", async () => {
    jest.useFakeTimers()
    const answers: Array<(answer: Answer) => void> = []
    const resolver = resolverOf({ lookup: () => new Promise((resolve) => answers.push(resolve)) })
    const failed = resolver.resolve("shop.com").catch((error: Error) => error.message)
    for (let attempt = 0; attempt < 4; attempt++) {
      jest.advanceTimersByTime(1_000)
      resolver.forget(["shop.com"])
      answers[attempt]!({ ...A, hosts: ["shop.com"] })
      await turns()
    }
    expect(answers).toHaveLength(5)
    jest.advanceTimersByTime(1_000)
    expect(await failed).toBe("the lookup did not answer in 5 seconds")
  })

  test("keeps the primary host of an id without bound only when the source has no byId", async () => {
    for (const withById of [true, false]) {
      const asked: string[] = []
      let made = 0
      const source: TenantSource = {
        lookup: async (host) =>
          host === "a.com" ? A : { ...A, id: `t${++made}`, hosts: ["x.com"], url: "https://x.com" },
        ...(withById ? { byId: async (id: string) => (asked.push(id), id === "a" ? A : undefined) } : {}),
      }
      const resolver = resolverOf(source)
      await resolver.resolve("a.com")
      for (let i = 0; i < 10_000; i++) {
        resolver.forget(["x.com"])
        await resolver.resolve("x.com")
      }
      expect((await resolver.byId("a"))?.tenant).toBe("a")
      expect(asked).toEqual(withById ? ["a"] : [])
    }
  })
})

describe("a socket route on cloudflare", () => {
  function sockets(table: Record<string, Answer | Error>) {
    const { source } = sourceOf(table)
    return createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      runtime: { name: "cloudflare" },
      site: siteBase({ url: "https://example.com", name: "Example" }, "production"),
      siteEnv: {},
      tenantSource: source,
      server: { logLevel: "silent" },
      serverRoutes: rawRoutes([
        {
          name: "ws",
          path: "/ws",
          websocket: true,
          handler: async () => ({ default: defineHandler({ route: "/ws", websocket: {} }) }),
        },
      ]),
    } as unknown as Parameters<typeof createAppHandler>[0])
  }

  test("resolves the source's tenant as an HTTP route does, and a failing source rejects with 503", async () => {
    const handler = sockets({ "c.com": C, "d.com": new Error("database is down") })
    const binding = await handler.socketRoute("/ws", new Request("http://c.com/ws"), {}, {}, { env: {} })
    expect(useSiteConfig(binding!.event)).toMatchObject({ url: "https://c.com", name: "C", tenant: "c" })
    await expect(handler.socketRoute("/ws", new Request("http://d.com/ws"), {}, {}, { env: {} })).rejects.toMatchObject(
      {
        status: 503,
      },
    )
  })
})

describe("addTenantSource", () => {
  async function context(
    preset: string,
    modules: Array<{ name: string; path: (root: string) => string }>,
  ): Promise<Awaited<ReturnType<typeof createContext>>> {
    const app = await createApp({ "app/pages/index.ts": `export default () => "home";` })
    apps.push(app)
    await app.write(
      "server/tenants.ts",
      `import { defineTenantSource } from "hamur/server";\nexport default defineTenantSource({ lookup: async () => undefined });\n`,
    )
    return createContext({
      rootDir: app.root,
      overrides: {
        preset,
        use: modules.map(({ name, path }) =>
          kit.defineModule({ meta: { name }, setup: () => kit.addTenantSource(path(app.root)) })(),
        ),
      },
    })
  }

  test("a second source fails the build with the first adder's name, and a relative path is refused", async () => {
    const file = (root: string) => join(root, "server/tenants.ts")
    await expect(
      context("bun", [
        { name: "@hamur/cms", path: file },
        { name: "other", path: file },
      ]),
    ).rejects.toThrow("site.tenants: a tenant source is already added by @hamur/cms; an app has one")
    await expect(context("bun", [{ name: "rel", path: () => "./server/tenants.ts" }])).rejects.toThrow(
      'hamur/kit: addTenantSource path "./server/tenants.ts" must be an absolute .ts, .js or .mjs path',
    )
  })

  test("the static preset refuses a source", async () => {
    const hamur = await context("static", [{ name: "@hamur/cms", path: (root) => join(root, "server/tenants.ts") }])
    await expect(checkPreset(hamur, getPreset("static"))).rejects.toThrow(
      "site.tenants: a tenant source needs a server preset; the static preset serves every host with site.url",
    )
    const server = await context("bun", [{ name: "@hamur/cms", path: (root) => join(root, "server/tenants.ts") }])
    await expect(checkPreset(server, getPreset("bun"))).resolves.toBeUndefined()
  })
})
