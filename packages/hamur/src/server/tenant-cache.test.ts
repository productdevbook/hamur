import { afterEach, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import type { RouteRule } from "../config/types.ts"
import type { Loader } from "../app/loader.ts"
import type { LazyRoute } from "../app/routes.ts"
import { defineHandler } from "../runtime/function.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { siteKey } from "../runtime/handler/cache.ts"
import { resolveSite, siteBase, tenantSites, type SiteTenant } from "../shared/site.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { cachedHandler, cacheFork, invalidateRouteCache, purgeCdn, revalidateTag, setCdnPurge } from "./cache.ts"
import { cacheTagProblem } from "./cache-tag.ts"
import { useSiteConfig } from "./config.ts"
import { createEvent, type CreateEventOptions } from "./event.ts"
import { eventHandler, runHandler } from "./handler.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { mountStorage } from "./storage/index.ts"
import {
  createTenantResolver,
  defineTenantSource,
  resolveRequestTenant,
  setTenantResolver,
  type TenantResolver,
} from "./tenant-source.ts"

beforeEach(() => {
  mountStorage("cache", memoryDriver())
})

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
    expect(await keyOf("http://a.com/p?q=1")).toMatch(/^a:[0-9a-f]{16}\|a\.com\/p\?q=1$/)
    expect(await keyOf("http://c.com/p")).toMatch(/^c:[0-9a-f]{16}\|c\.com\/p$/)
    expect(await keyOf("http://d.com/")).toMatch(/^d:[0-9a-f]{16}\|d\.com\/$/)
    expect(await keyOf("http://example.com/p")).toBe("base|example.com/p")
    expect(await keyOf("http://evil.test/p")).toBe("base|evil.test/p")
  })

  test("a tenant's url, name or indexable changes its keys, the same on every instance", async () => {
    const answer: Answer = { id: "c", hosts: ["c.com"], url: "https://c.com", name: "C" }
    const keyWith = (given: Partial<Answer>) =>
      keyOf(
        "http://c.com/p",
        {},
        createTenantResolver({
          site,
          tenants: new Map(),
          source: defineTenantSource({ lookup: async () => ({ ...answer, ...given }) }),
          baseHosts: () => ["example.com"],
          warn() {},
          error() {},
        }),
      )
    const keys = await Promise.all(
      [{}, { url: "https://new.com" }, { name: "New" }, { indexable: false }, { name: undefined }].map(keyWith),
    )
    expect(new Set(keys).size).toBe(5)
    expect(await keyWith({})).toBe(keys[0]!)
  })

  test("a tenant's key carries its host name without the port, with or without a public origin", async () => {
    expect(await keyOf("http://c.com:8443/p")).toMatch(/^c:[0-9a-f]{16}\|c\.com\/p$/)
    expect(await keyOf("http://a.com:8443/p")).toMatch(/^a:[0-9a-f]{16}\|a\.com\/p$/)
    expect(await keyOf("http://c.com:8443/p", { origin: "https://example.com" })).toMatch(/^c:[0-9a-f]{16}\|c\.com\/p$/)
  })

  test("under a public origin a tenant keeps its own host after its id, and any other host has the public origin's", async () => {
    const origin = "https://example.com"
    expect(await keyOf("http://a.com:3000/p", { origin })).toMatch(/^a:[0-9a-f]{16}\|a\.com\/p$/)
    expect(await keyOf("http://c.com/p?q=1", { origin })).toMatch(/^c:[0-9a-f]{16}\|c\.com\/p\?q=1$/)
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
    expect(siteKey(fork)).toMatch(/^c:[0-9a-f]{16}\|c\.com\/p$/)
  })
})

test("a tenant's CDN tag is reserved: a cache cannot set it and revalidateTag takes it", () => {
  expect(cacheTagProblem("hamur:tenant:a", false)).toContain(
    'cache tag "hamur:tenant:a" uses the reserved prefix "hamur:tenant:"; revalidateTag("hamur:tenant:a") reaches it',
  )
  expect(cacheTagProblem("hamur:tenant:a", true)).toBeUndefined()
})

test("purgeCdn tells whether the whole purge worked, and is undefined where nothing purges", async () => {
  const calls: unknown[] = []
  try {
    expect(await purgeCdn(["a"], "expire")).toBeUndefined()
    setCdnPurge(async (tags, mode) => void calls.push([tags, mode]))
    expect(await purgeCdn(["a", "b"], "stale")).toBe(true)
    setCdnPurge(async (_tags, _mode, fail) => fail(new Error("Vercel answered 500")))
    expect(await purgeCdn(["a"], "expire")).toBe(false)
    setCdnPurge(async () => false)
    expect(await purgeCdn(["a"], "expire")).toBeUndefined()
    setCdnPurge(() => Promise.reject(new Error("no token")))
    expect(await purgeCdn(["a"], "expire")).toBe(false)
  } finally {
    setCdnPurge(undefined)
  }
  expect(calls).toEqual([[["a", "b"], "stale"]])
})

const typedLoad = <T>(load: Loader<T>) => load

function serve(
  options: {
    origin?: string
    tenants?: boolean
    runtime?: { name: string }
    cdnTagHeader?: string
    cdnCacheHeader?: string
    rule?: RouteRule
  } = {},
) {
  const tenants = options.tenants ?? true
  const answers = sourceTenants()
  let down = false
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
    { maxAge: 60, swr: false, sendCacheControl: true },
  )
  const handler = createAppHandler({
    routes: [home],
    adapter: {
      render: async ({ payload }: { payload: { data: unknown; config?: unknown } }) => {
        const data = Object.values(payload.data as Record<string, unknown>)[0]
        const site = (payload.config as { site?: { tenant?: string } } | undefined)?.site
        return { body: `<p>${String(data)} ${site?.tenant ?? "base"} ${++renders}</p>` }
      },
    },
    rootId: "r",
    runtime: options.runtime ?? { name: "bun" },
    ...(options.cdnTagHeader ? { cdnTagHeader: options.cdnTagHeader } : {}),
    ...(options.cdnCacheHeader ? { cdnCacheHeader: options.cdnCacheHeader } : {}),
    site: siteBase(tenants ? SITE : { url: SITE.url, name: SITE.name }, "production"),
    siteEnv: {},
    ...(tenants
      ? {
          tenantSource: defineTenantSource({
            lookup: async (host) => {
              if (down) throw new Error("source down")
              return answers[host]
            },
          }),
        }
      : {}),
    server: { logLevel: "silent", cache: { profiles: { short: { maxAge: 60, clientMaxAge: 5 } } } },
    routeRules: { "/": options.rule ?? { cache: { maxAge: 60 } } },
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
    return {
      text: await response.text(),
      cacheControl: response.headers.get("cache-control"),
      cdn: response.headers.get("x-cdn"),
      tags: response.headers.get("x-tags"),
    }
  }
  const fail = (on: boolean) => {
    down = on
  }
  return { get, answers, stamp, fail }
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

    for (const [name, rule] of [
      ["vercel", { swr: 60 }],
      ["vercel", { cache: { maxAge: 60 } }],
    ] as const)
      test(`the answer a CDN keeps under ${JSON.stringify(rule)} on ${name} carries its tenant's own tag, first, which no entry holds`, async () => {
        const { get } = serve({ origin, runtime: { name }, cdnTagHeader: "x-tags", rule })
        for (let round = 0; round < 2; round++) {
          expect((await get("http://a.com/")).tags).toBe("hamur:tenant:a,path:/,route:index,layout:/")
          expect((await get("http://c.com/")).tags).toBe("hamur:tenant:c,path:/,route:index,layout:/")
          expect((await get("http://example.com/")).tags).toBe("path:/,route:index,layout:/")
        }
      })

    test("on netlify no CDN may keep a cached answer of an app with tenants, which the server's own cache answers", async () => {
      const on = { origin, runtime: { name: "netlify" }, cdnTagHeader: "x-tags", cdnCacheHeader: "x-cdn" }
      for (const [rule, cacheControl] of [
        [{ swr: 60 }, "private, max-age=0, must-revalidate"],
        [{ cache: { profile: "short" } }, "private, max-age=5, must-revalidate"],
      ] as const) {
        const { get } = serve({ ...on, rule })
        for (const host of ["a.com", "c.com", "example.com", "evil.test"]) {
          const first = await get(`http://${host}/`)
          expect(await get(`http://${host}/`)).toEqual(first)
          expect([first.cacheControl, first.cdn, first.tags], host).toEqual([cacheControl, null, null])
        }
      }
      const { get } = serve(on)
      expect(await get("http://a.com/api/stamp")).toMatchObject({
        cacheControl: "private, max-age=0, must-revalidate",
        cdn: null,
        tags: null,
      })
      expect(await get("http://a.com/api/count")).toMatchObject({
        cacheControl: "private, max-age=60",
        cdn: null,
        tags: null,
      })
    })

    test("on netlify an app without tenants, and cache headers the app sets itself, are as before", async () => {
      const on = { origin, runtime: { name: "netlify" }, cdnTagHeader: "x-tags", cdnCacheHeader: "x-cdn" }
      const value = "public, s-maxage=60, stale-while-revalidate=31536000"
      expect(await serve({ ...on, tenants: false, rule: { swr: 60 } }).get("http://a.com/")).toMatchObject({
        cacheControl: value,
        cdn: value,
        tags: "path:/,route:index,layout:/",
      })
      const byHand = serve({ ...on, rule: { swr: 60, headers: { "cache-control": "public, s-maxage=9" } } })
      expect(await byHand.get("http://a.com/")).toMatchObject({ cacheControl: "public, s-maxage=9", cdn: null })
    })

    test("an answer whose cache headers the app set has the tenant's tag; a private one and a preset without the header have none", async () => {
      const tagsOf = async (cacheControl: string, cdnTagHeader: string | undefined = "x-tags") => {
        const headers = { "cache-control": cacheControl }
        const { get } = serve({ origin, runtime: { name: "vercel" }, cdnTagHeader, rule: { headers } })
        return (await get("http://a.com/")).tags
      }
      expect(await tagsOf("public, s-maxage=60")).toBe("hamur:tenant:a")
      expect(await tagsOf("private, max-age=60")).toBeNull()
      expect(await tagsOf("no-store")).toBeNull()
      expect(await tagsOf("public, s-maxage=60", "")).toBeNull()
    })

    test("the header the host's CDN reads first decides whether an answer has the tenant's tag", async () => {
      const tagsOf = async (name: string, headers: Record<string, string>) => {
        const { get } = serve({ origin, runtime: { name }, cdnTagHeader: "x-tags", rule: { headers } })
        return (await get("http://a.com/")).tags
      }
      const kept = "s-maxage=86400"
      expect(await tagsOf("vercel", { "cache-control": "private", "vercel-cdn-cache-control": kept })).toBe(
        "hamur:tenant:a",
      )
      expect(await tagsOf("netlify", { "cache-control": "private", "netlify-cdn-cache-control": kept })).toBe(
        "hamur:tenant:a",
      )
      expect(await tagsOf("vercel", { "cdn-cache-control": kept, "vercel-cdn-cache-control": "private" })).toBeNull()
      expect(await tagsOf("vercel", { "cache-control": "private", "netlify-cdn-cache-control": kept })).toBeNull()
    })

    test("an answer kept by a CDN header set by hand keeps the tags of its cache entry", async () => {
      const entry = "posts,path:/,route:index,layout:/"
      const kept = "public, s-maxage=86400"
      for (const [name, headers] of [
        ["netlify", { "netlify-cdn-cache-control": kept }],
        ["netlify", { "cdn-cache-control": kept }],
        ["vercel", { "cache-control": "private", "vercel-cdn-cache-control": kept }],
      ] as Array<[string, Record<string, string>]>) {
        const rule = { cache: { maxAge: 60, tags: ["posts"] }, headers }
        const { get } = serve({ origin, runtime: { name }, cdnTagHeader: "x-tags", rule })
        for (let round = 0; round < 2; round++) {
          expect((await get("http://a.com/")).tags).toBe(`hamur:tenant:a,${entry}`)
          expect((await get("http://example.com/")).tags).toBe(entry)
        }
      }
    })

    test("more tags than the host takes leave the tenant's in, and revalidateTag of it purges the CDN and no entry", async () => {
      const tags = Array.from({ length: 130 }, (_, i) => `t${i}`)
      const rule = { cache: { maxAge: 60, tags } }
      const { get } = serve({ origin, runtime: { name: "vercel" }, cdnTagHeader: "x-tags", rule })
      const first = await get("http://a.com/")
      expect(first.tags!.split(",")).toEqual(["hamur:tenant:a", ...tags.slice(0, 127)])
      const purged: string[][] = []
      setCdnPurge(async (list) => void purged.push(list))
      try {
        await revalidateTag("hamur:tenant:a")
      } finally {
        setCdnPurge(undefined)
      }
      expect(purged).toEqual([["hamur:tenant:a"]])
      expect((await get("http://a.com/")).text).toBe(first.text)
    })

    test("tags the app set itself follow the tenant's, cut to what the host takes", async () => {
      const tagsOf = async (set: string) => {
        const headers = { "cache-control": "public, s-maxage=60", "x-tags": set }
        const { get } = serve({ origin, runtime: { name: "vercel" }, cdnTagHeader: "x-tags", rule: { headers } })
        return (await get("http://a.com/")).tags!.split(",")
      }
      const tags = Array.from({ length: 128 }, (_, i) => `t${i}`)
      expect(await tagsOf("posts, author")).toEqual(["hamur:tenant:a", "posts", "author"])
      expect(await tagsOf(tags.join(","))).toEqual(["hamur:tenant:a", ...tags.slice(0, 127)])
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

    test("a tenant whose url changes gets new page, handler and cached handler entries while the old ones are fresh", async () => {
      const { get, answers } = serve({ origin })
      const start = Date.now()
      const read = async () => [
        /<p>.*<\/p>/.exec((await get("http://c.com/")).text)![0],
        (await get("http://c.com/api/stamp")).text,
        (await get("http://c.com/api/count")).text,
      ]
      setSystemTime(new Date(start))
      const first = await read()
      expect(first).toEqual(["<p>c c 1</p>", "stamp 1", "1"])
      expect(await read()).toEqual(first)
      answers["c.com"] = { id: "c", hosts: ["c.com"], url: "https://new.com", name: "C" }
      setSystemTime(new Date(start + 31_000))
      expect(await read()).toEqual(["<p>c c 2</p>", "stamp 2", "2"])
    })

    test("an instance that still has a tenant's old url fills only the old entry", async () => {
      const one = serve({ origin })
      const two = serve({ origin })
      const start = Date.now()
      setSystemTime(new Date(start))
      await one.get("http://c.com/")
      setSystemTime(new Date(start + 20_000))
      await two.get("http://d.com/")
      for (const { answers } of [one, two])
        answers["c.com"] = { id: "c", hosts: ["c.com"], url: "https://new.com", name: "C" }
      setSystemTime(new Date(start + 29_000))
      await one.get("http://c.com/?late")
      const late = await two.get("http://c.com/?late")
      expect(late.text).toContain('href="https://new.com/')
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

    test("invalidate(url) of a tenant's URL on a non-default port clears the entry its requests read", async () => {
      const { get, stamp } = serve({ origin })
      expect((await get("http://c.com:8443/api/stamp")).text).toBe("stamp 1")
      expect((await get("http://a.com:8443/api/stamp")).text).toBe("stamp 2")
      await stamp.invalidate("http://c.com:8443/api/stamp")
      await stamp.expire("http://a.com:8443/api/stamp")
      expect((await get("http://c.com:8443/api/stamp")).text).toBe("stamp 3")
      expect((await get("http://a.com:8443/api/stamp")).text).toBe("stamp 4")
    })
  })

describe("a cache's invalidate, expire and resolveKeys use the tenants of the app the handler belongs to", () => {
  for (const first of ["with tenants", "without tenants"])
    test(`two apps in one process, the one ${first} set up first, each clear their own entries`, async () => {
      const plainFirst = first === "without tenants" ? serve({ tenants: false }) : undefined
      const tenants = serve()
      const plain = plainFirst ?? serve({ tenants: false })
      const url = "http://c.com/api/stamp"
      expect((await tenants.get(url)).text).toBe("stamp 1")
      expect((await plain.get(url)).text).toBe("stamp 1")
      expect(await tenants.stamp.resolveKeys(url)).not.toEqual(await plain.stamp.resolveKeys(url))
      await tenants.stamp.invalidate(url)
      expect((await tenants.get(url)).text).toBe("stamp 2")
      expect((await plain.get(url)).text).toBe("stamp 1")
      await plain.stamp.invalidate(url)
      expect((await plain.get(url)).text).toBe("stamp 2")
      expect((await tenants.get(url)).text).toBe("stamp 2")
      await tenants.stamp.expire(url)
      expect((await tenants.get(url)).text).toBe("stamp 3")
      expect((await plain.get(url)).text).toBe("stamp 2")
      await plain.stamp.expire(url)
      expect((await plain.get(url)).text).toBe("stamp 3")
      expect((await tenants.get(url)).text).toBe("stamp 3")
    })

  test("a handler that served requests outside an app keeps its keys after an app with tenants is set up", async () => {
    await serve().get("http://c.com/")
    let calls = 0
    const handler = cachedHandler(
      eventHandler(() => `v${++calls}`),
      { maxAge: 60, swr: false },
    )
    const run = async () => (await runHandler(handler, createEvent(new Request("http://c.com/x")))).text()
    expect(await run()).toBe("v1")
    expect(await run()).toBe("v1")
    await handler.invalidate("http://c.com/x")
    expect(await run()).toBe("v2")
    await handler.expire("http://c.com/x")
    expect(await run()).toBe("v3")
  })
})

describe("a cache's invalidate while the tenant source fails", () => {
  test("clears the entry of the tenant this instance last had for the host, and of a listed or a base host", async () => {
    const { get, stamp, fail } = serve()
    const start = Date.now()
    setSystemTime(new Date(start))
    const hosts = ["a.com", "c.com", "x.com", "example.com"]
    for (const [i, host] of hosts.entries()) expect((await get(`http://${host}/api/stamp`)).text).toBe(`stamp ${i + 1}`)
    setSystemTime(new Date(start + 31_000))
    fail(true)
    for (const host of hosts) await stamp.invalidate(`http://${host}/api/stamp`)
    fail(false)
    for (const [i, host] of hosts.entries()) expect((await get(`http://${host}/api/stamp`)).text).toBe(`stamp ${i + 5}`)
  })

  test("rejects with the source's error for a host this instance never had", async () => {
    const { get, stamp, fail } = serve()
    expect((await get("http://a.com/api/stamp")).text).toBe("stamp 1")
    fail(true)
    await expect(stamp.invalidate("http://e.com/api/stamp")).rejects.toThrow("source down")
    await expect(stamp.expire("http://e.com/api/stamp")).rejects.toThrow("source down")
    await expect(stamp.resolveKeys("http://e.com/api/stamp")).rejects.toThrow("source down")
  })
})
