import { afterEach, describe, expect, setSystemTime, test } from "bun:test"
import type { Loader } from "../app/loader.ts"
import type { LazyRoute } from "../app/routes.ts"
import { defineHandler } from "../runtime/function.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { siteKey } from "../runtime/handler/cache.ts"
import { resolveSite, siteBase, tenantSites, type SiteTenant } from "../shared/site.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { cachedHandler, cacheFork, invalidateRouteCache } from "./cache.ts"
import { useSiteConfig } from "./config.ts"
import { createEvent, type CreateEventOptions } from "./event.ts"
import { eventHandler } from "./handler.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage } from "./storage/index.ts"
import {
  createTenantResolver,
  defineTenantSource,
  resolveRequestTenant,
  setTenantResolver,
  type TenantResolver,
} from "./tenant-source.ts"

afterEach(() => {
  setSystemTime()
  setTenantResolver(undefined)
})

type Answer = SiteTenant & { id: string }

const SITE = {
  url: "https://example.com",
  name: "Example",
  tenants: [{ id: "a", hosts: ["a.com"], url: "https://a.com", name: "A" }],
}
const sourceTenants = (): Record<string, Answer> => ({
  "c.com": { id: "c", hosts: ["c.com"], url: "https://c.com", name: "C" },
  "d.com": { id: "d", hosts: ["d.com"], url: "https://d.com", name: "D" },
})

describe("the key of a request's cache entry", () => {
  const base = siteBase(SITE, "production")
  const site = resolveSite(base, {}, "bun")
  const answers = sourceTenants()
  const resolver = (tenants = true): TenantResolver =>
    createTenantResolver({
      site,
      tenants: tenants ? tenantSites(site, base.tenants) : new Map(),
      ...(tenants ? { source: defineTenantSource({ lookup: async (host) => answers[host] }) } : {}),
      baseHosts: () => ["example.com"],
      warn() {},
      error() {},
    })
  const resolved = async (url: string, options: CreateEventOptions = {}, tenants = resolver()) => {
    const event = createEvent(new Request(url), options)
    await resolveRequestTenant(tenants, event)
    return event
  }
  const keyOf = async (url: string, options: CreateEventOptions = {}, tenants = resolver()) =>
    siteKey(await resolved(url, options, tenants))

  test("with tenants it starts with the tenant id: a config tenant's, a source tenant's, the base site's", async () => {
    expect(await keyOf("http://a.com/p?q=1")).toBe("a|a.com/p?q=1")
    expect(await keyOf("http://c.com/p")).toBe("c|c.com/p")
    expect(await keyOf("http://d.com/")).toBe("d|d.com/")
    expect(await keyOf("http://example.com/p")).toBe("base|example.com/p")
    expect(await keyOf("http://evil.test/p")).toBe("base|evil.test/p")
  })

  test("under a public origin a tenant keeps its own host after its id, and any other host has the public origin's", async () => {
    const origin = "https://example.com"
    expect(await keyOf("http://a.com:3000/p", { origin })).toBe("a|a.com/p")
    expect(await keyOf("http://c.com/p?q=1", { origin })).toBe("c|c.com/p?q=1")
    expect(await keyOf("http://evil.test/p", { origin })).toBe("base|example.com/p")
  })

  test("without tenants it is the host, path and query, as before", async () => {
    expect(await keyOf("http://a.com/p?q=1", {}, resolver(false))).toBe("a.com/p?q=1")
    expect(await keyOf("http://a.com:3000/p", { origin: "https://example.com" }, resolver(false))).toBe("example.com/p")
    expect(siteKey(createEvent(new Request("http://a.com:3000/p?q=1")))).toBe("a.com:3000/p?q=1")
  })

  test("cacheFork keeps the request's tenant, so useSiteConfig of the fork reads it", async () => {
    const fork = cacheFork(await resolved("http://c.com/p"), [])
    expect(useSiteConfig(fork)).toMatchObject({ url: "https://c.com", name: "C", tenant: "c" })
    expect(siteKey(fork)).toBe("c|c.com/p")
  })
})

const typedLoad = <T>(load: Loader<T>) => load

function serve(options: { origin?: string } = {}) {
  mountStorage("cache", memoryDriver())
  const answers = sourceTenants()
  let renders = 0
  let stamps = 0
  let counts = 0
  const home: LazyRoute = {
    name: "index",
    path: "/",
    children: [],
    component: async () => ({ default: "index" }),
    loader: async () => ({ load: typedLoad(({ event }) => useSiteConfig(event).tenant) }),
  }
  const stamp = cachedHandler(
    eventHandler(() => `stamp ${++stamps}`),
    { maxAge: 60 },
  )
  const handler = createAppHandler({
    routes: [home],
    adapter: {
      render: async ({ payload }) => {
        const data = Object.values(payload.data as Record<string, unknown>)[0]
        const site = (payload.config as { site?: { tenant?: string } } | undefined)?.site
        return { body: `<p>${String(data)} ${site?.tenant ?? "base"} ${++renders}</p>` }
      },
    },
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase(SITE, "production"),
    siteEnv: {},
    tenantSource: defineTenantSource({ lookup: async (host) => answers[host] }),
    server: { logLevel: "silent" },
    routeRules: { "/": { cache: { maxAge: 60 } } },
    serverRoutes: rawRoutes([
      { name: "stamp", path: "/api/stamp", handler: async () => ({ default: stamp }) },
      {
        name: "count",
        path: "/api/count",
        handler: async () => ({
          default: defineHandler({ method: "GET", cache: { maxAge: 60 }, handler: () => ++counts }),
        }),
      },
    ]),
    ...(options.origin ? { origin: options.origin } : {}),
  } as unknown as Parameters<typeof createAppHandler>[0])
  const get = async (url: string) => {
    const response = await handler.fetch(new Request(url, { headers: { accept: "text/html" } }))
    return { text: await response.text(), cacheControl: response.headers.get("cache-control") }
  }
  return { get, answers, stamp }
}

for (const origin of [undefined, "https://example.com"])
  describe(`tenants' cache entries ${origin ? "under a public origin" : "without a public origin"}`, () => {
    test("one config tenant, two source tenants and the base site keep their own page entries, and a cached load reads its tenant", async () => {
      const { get } = serve({ origin })
      const first = await get("http://a.com/")
      expect(first.text).toContain("<p>a a 1</p>")
      expect((await get("http://c.com/")).text).toContain("<p>c c 2</p>")
      expect((await get("http://d.com/")).text).toContain("<p>d d 3</p>")
      expect((await get("http://example.com/")).text).toContain("<p>base base 4</p>")
      expect((await get("http://a.com/")).text).toContain("<p>a a 1</p>")
      expect((await get("http://c.com/")).text).toContain("<p>c c 2</p>")
      expect((await get("http://d.com/")).text).toContain("<p>d d 3</p>")
      expect((await get("http://example.com/")).text).toContain("<p>base base 4</p>")
    })

    test("a cached tenant answer stays public for a CDN, which keys on the host", async () => {
      const { get } = serve({ origin })
      for (const host of ["a.com", "c.com"]) {
        await get(`http://${host}/`)
        const { cacheControl } = await get(`http://${host}/`)
        expect(cacheControl, host).toStartWith("public, ")
        expect(cacheControl, host).not.toContain("private")
      }
    })

    test("a host the source moves to another tenant gets a new entry", async () => {
      const { get, answers } = serve({ origin })
      const start = Date.now()
      setSystemTime(new Date(start))
      expect((await get("http://c.com/")).text).toContain("<p>c c 1</p>")
      answers["c.com"] = { id: "c-moved", hosts: ["c.com"], url: "https://c.com", name: "C" }
      setSystemTime(new Date(start + 31_000))
      expect((await get("http://c.com/")).text).toContain("<p>c-moved c-moved 2</p>")
    })

    test("invalidateRouteCache of a tenant's URL clears that tenant's entry only", async () => {
      const { get } = serve({ origin })
      await get("http://a.com/")
      await get("http://c.com/")
      await get("http://example.com/")
      await invalidateRouteCache("http://c.com/")
      expect((await get("http://c.com/")).text).toContain("<p>c c 4</p>")
      expect((await get("http://a.com/")).text).toContain("<p>a a 1</p>")
      expect((await get("http://example.com/")).text).toContain("<p>base base 3</p>")
      await invalidateRouteCache("https://example.com/")
      expect((await get("http://example.com/")).text).toContain("<p>base base 5</p>")
      expect((await get("http://a.com/")).text).toContain("<p>a a 1</p>")
    })

    test("defineCachedHandler and a GET handler's cache keep an entry per tenant, and invalidate(url) clears one", async () => {
      const { get, stamp } = serve({ origin })
      expect((await get("http://a.com/api/stamp")).text).toBe("stamp 1")
      expect((await get("http://c.com/api/stamp")).text).toBe("stamp 2")
      expect((await get("http://a.com/api/stamp")).text).toBe("stamp 1")
      await stamp.invalidate("http://c.com/api/stamp")
      expect((await get("http://c.com/api/stamp")).text).toBe("stamp 3")
      expect((await get("http://a.com/api/stamp")).text).toBe("stamp 1")
      expect((await get("http://a.com/api/count")).text).toBe("1")
      expect((await get("http://d.com/api/count")).text).toBe("2")
      expect((await get("http://a.com/api/count")).text).toBe("1")
      expect((await get("http://d.com/api/count")).text).toBe("2")
    })
  })
