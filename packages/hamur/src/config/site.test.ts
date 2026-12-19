import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { RenderContext } from "../adapter/types.ts"
import { createAppContext, siteConfigOf, type AppContext } from "../app/app.ts"
import { createHead } from "../app/head.ts"
import { createState } from "../app/state.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { createEvent } from "../server/event.ts"
import { useSiteConfig } from "../server/config.ts"
import { setTenantResolver } from "../server/tenant-source.ts"
import { originCheck } from "../server/origin.ts"
import { upgradeSocket } from "../server/websocket.ts"
import { getRequestURL, sendRedirect } from "../server/utils.ts"
import { siteKey } from "../runtime/handler/cache.ts"
import { markPrerender } from "../shared/prerender.ts"
import {
  bindSite,
  resolveSite,
  siteBase,
  siteFromPayload,
  siteOfConfig,
  tenantHost,
  tenantSites,
} from "../shared/site.ts"
import { loadConfig } from "./load.ts"
import { validateConfig } from "./validate.ts"

const dirs: string[] = []
afterEach(async () => {
  setTenantResolver(undefined)
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function root(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-site-"))
  dirs.push(dir)
  await writeFile(join(dir, "package.json"), JSON.stringify({ dependencies: { "@hamur/adapter-react": "1" } }))
  return dir
}

const route = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})

test("defaults: env is the mode, indexable follows env, no head keys are set, canonicalQuery is empty and headDefaults is on", async () => {
  const dir = await root()
  const build = await loadConfig({ rootDir: dir })
  expect(build.site).toEqual({ env: "production", canonicalQuery: [], headDefaults: true })
  expect(resolveSite(build.site, {}, "bun")).toEqual({
    url: undefined,
    name: undefined,
    description: undefined,
    env: "production",
    indexable: true,
    canonicalQuery: [],
    headDefaults: true,
    tenant: "base",
  })
  const dev = await loadConfig({ rootDir: dir, dev: true })
  expect(dev.site.env).toBe("development")
  expect(resolveSite(dev.site, {}, "bun").indexable).toBe(false)
  const staging = await loadConfig({ rootDir: dir, mode: "staging" })
  expect(staging.site.env).toBe("staging")
  expect(resolveSite(staging.site, {}, "bun").indexable).toBe(false)
})

test("site.indexable overrides the env rule, and site.env sets the env", () => {
  expect(resolveSite(siteBase({ env: "staging", indexable: true }, "production"), {}, "bun")).toMatchObject({
    env: "staging",
    indexable: true,
  })
  expect(resolveSite(siteBase({ indexable: false }, "production"), {}, "bun")).toMatchObject({
    env: "production",
    indexable: false,
  })
})

test("site.url is normalised to an origin without a trailing slash", async () => {
  const dir = await root()
  for (const [value, origin] of [
    ["https://example.com", "https://example.com"],
    ["https://example.com/", "https://example.com"],
    ["https://Example.com/", "https://example.com"],
    ["http://localhost:3000/", "http://localhost:3000"],
  ] as const) {
    expect((await loadConfig({ rootDir: dir, overrides: { site: { url: value } } })).site.url).toBe(origin)
  }
})

test("site.url, name, description, env, indexable, canonicalQuery and headDefaults reach the resolved site", async () => {
  const dir = await root()
  const build = await loadConfig({
    rootDir: dir,
    overrides: {
      site: {
        url: "https://example.com",
        name: "Example",
        description: "Notes",
        canonicalQuery: ["page"],
        headDefaults: false,
      },
    },
  })
  expect(resolveSite(build.site, {}, "bun")).toEqual({
    url: "https://example.com",
    name: "Example",
    description: "Notes",
    env: "production",
    indexable: true,
    canonicalQuery: ["page"],
    headDefaults: false,
    tenant: "base",
  })
})

test("every site error has its message", () => {
  const problems = (site: unknown) => validateConfig({ site } as never)
  expect(problems("x")).toEqual(['site must be an object (got "x")'])
  expect(problems({ trailingSlash: true })).toEqual(["site.trailingSlash is not an option"])
  expect(problems({ url: "example.com" })).toEqual([
    'site.url "example.com" must be an origin such as "https://example.com" (app.baseURL adds the path)',
  ])
  expect(problems({ url: "https://example.com/blog" })).toEqual([
    'site.url "https://example.com/blog" must be an origin such as "https://example.com" (app.baseURL adds the path)',
  ])
  expect(problems({ url: "ftp://example.com" })).toEqual([
    'site.url "ftp://example.com" must be an origin such as "https://example.com" (app.baseURL adds the path)',
  ])
  expect(problems({ url: "https://example.com?a=1" })).toEqual([
    'site.url "https://example.com?a=1" must be an origin such as "https://example.com" (app.baseURL adds the path)',
  ])
  expect(problems({ name: 3 })).toEqual(["site.name must be a non-empty string (got 3)"])
  expect(problems({ description: "" })).toEqual(['site.description must be a non-empty string (got "")'])
  expect(problems({ env: "" })).toEqual(['site.env must be a non-empty string (got "")'])
  expect(problems({ indexable: "yes" })).toEqual(['site.indexable must be a boolean (got "yes")'])
  expect(problems({ headDefaults: 1 })).toEqual(["site.headDefaults must be a boolean (got 1)"])
  expect(problems({ canonicalQuery: "utm" })).toEqual([
    'site.canonicalQuery must be an array of query parameter names (got "utm")',
  ])
  expect(problems({ canonicalQuery: ["page", ""] })).toEqual([
    "site.canonicalQuery must be an array of query parameter names (got an array)",
  ])
  expect(problems({ url: "https://example.com", name: "Example", canonicalQuery: ["page"] })).toEqual([])
})

test("site.url failing at load names the config file", async () => {
  const dir = await root()
  await expect(loadConfig({ rootDir: dir, overrides: { site: { url: "example.com" } } })).rejects.toThrow(
    'site.url "example.com" must be an origin such as "https://example.com"',
  )
})

test("a runtimeConfig key named like a site variable is a key like any other, since no key reads HAMUR_<KEY>", () => {
  expect(
    validateConfig({ runtimeConfig: { siteUrl: "x", siteName: "y", siteEnv: "z", public: { siteUrl: "x" } } } as never),
  ).toEqual([])
})

test("env overrides: HAMUR_SITE_URL, HAMUR_SITE_NAME and HAMUR_SITE_ENV win over the config, an empty value is unset", () => {
  const base = siteBase({ url: "https://example.com", name: "Example", env: "staging" }, "production")
  expect(
    resolveSite(
      base,
      { HAMUR_SITE_URL: "https://env.example.com/", HAMUR_SITE_NAME: "Env", HAMUR_SITE_ENV: "production" },
      "bun",
    ),
  ).toMatchObject({ url: "https://env.example.com", name: "Env", env: "production", indexable: true })
  expect(resolveSite(base, { HAMUR_SITE_URL: "", HAMUR_SITE_NAME: "", HAMUR_SITE_ENV: "" }, "bun")).toMatchObject({
    url: "https://example.com",
    name: "Example",
    env: "staging",
  })
})

test("a HAMUR_SITE_URL that is not an origin throws", () => {
  expect(() => resolveSite(siteBase({}, "production"), { HAMUR_SITE_URL: "example.com" }, "bun")).toThrow(
    'HAMUR_SITE_URL "example.com" must be an origin such as "https://example.com"',
  )
})

test("the platform variable sets env on its preset after HAMUR_SITE_ENV and before site.env", () => {
  const base = siteBase({ env: "production" }, "production")
  expect(resolveSite(base, { VERCEL_ENV: "preview" }, "vercel")).toMatchObject({ env: "preview", indexable: false })
  expect(resolveSite(base, { VERCEL_ENV: "preview" }, "bun").env).toBe("production")
  expect(resolveSite(base, { VERCEL_ENV: "preview", HAMUR_SITE_ENV: "production" }, "vercel")).toMatchObject({
    env: "production",
    indexable: true,
  })
  expect(resolveSite(base, { CONTEXT: "deploy-preview" }, "netlify").env).toBe("preview")
  expect(resolveSite(base, { CONTEXT: "dev" }, "netlify").env).toBe("development")
  expect(resolveSite(base, { CONTEXT: "branch-deploy" }, "netlify").env).toBe("branch-deploy")
  expect(resolveSite(base, { CONTEXT: "production" }, "netlify")).toMatchObject({ env: "production", indexable: true })
})

test("the resolved site is frozen", () => {
  const site = resolveSite(siteBase({ canonicalQuery: ["page"] }, "production"), {}, "bun")
  expect(Object.isFrozen(site)).toBe(true)
  expect(Object.isFrozen(site.canonicalQuery)).toBe(true)
})

test("on a bun build the site is resolved at start from the env the entry read, and useSiteConfig() and useSiteConfig(event) return it", async () => {
  const renders: RenderContext[] = []
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async (ctx) => (renders.push(ctx), { body: "" }) },
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase({ url: "https://example.com", name: "Example" }, "production"),
    siteEnv: { HAMUR_SITE_URL: "https://env.example.com/", HAMUR_SITE_ENV: "staging" },
  })
  const site = useSiteConfig()
  expect(site).toEqual({
    url: "https://env.example.com",
    name: "Example",
    description: undefined,
    env: "staging",
    indexable: false,
    canonicalQuery: [],
    headDefaults: true,
    tenant: "base",
  })
  await handler.fetch(new Request("http://localhost/"))
  const app = renders[0]!.app as AppContext
  expect(siteConfigOf(app)).toEqual(site)
  expect(siteConfigOf(app)).toBe(siteConfigOf(app))
  expect(JSON.parse(JSON.stringify(renders[0]!.payload.config)).site).toEqual({
    url: "https://env.example.com",
    name: "Example",
    env: "staging",
  })
})

test("on a cloudflare build the site is resolved from the first request's env, and useSiteConfig() throws before it", async () => {
  const renders: RenderContext[] = []
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async (ctx) => (renders.push(ctx), { body: "" }) },
    rootId: "r",
    runtime: { name: "cloudflare" },
    lifetime: "request",
    startup: "request",
    runtimeConfig: { public: {} },
    site: siteBase({ url: "https://example.com", name: "Example" }, "production"),
  })
  expect(() => useSiteConfig()).toThrow(
    "useRuntimeConfig() needs the event before the first request on the cloudflare preset",
  )
  await handler.fetch(new Request("http://localhost/"), {
    env: { HAMUR_SITE_URL: "https://worker.example.com", HAMUR_SITE_NAME: "Worker", HAMUR_SITE_ENV: "preview", DB: {} },
  })
  expect(useSiteConfig()).toMatchObject({
    url: "https://worker.example.com",
    name: "Worker",
    env: "preview",
    indexable: false,
  })
  const app = renders[0]!.app as AppContext
  expect(siteConfigOf(app)).toMatchObject({ url: "https://worker.example.com", name: "Worker", env: "preview" })
})

test("siteConfigOf of a client app context reads config.site from the payload and fills the defaults of a missing one", () => {
  const context = (site: unknown) =>
    createAppContext({
      state: createState(),
      config: { public: {}, ...(site === undefined ? {} : { site: site as never }) },
      head: createHead(),
    })
  const read = siteConfigOf(
    context(
      JSON.parse(
        JSON.stringify(
          resolveSite(
            siteBase({ url: "https://example.com", name: "Example", canonicalQuery: ["page"] }, "production"),
            {},
            "bun",
          ),
        ),
      ),
    ),
  )
  expect(read).toEqual({
    url: "https://example.com",
    name: "Example",
    description: undefined,
    env: "production",
    indexable: true,
    canonicalQuery: ["page"],
    headDefaults: true,
    tenant: "base",
  })
  expect(Object.isFrozen(read)).toBe(true)
  expect(siteConfigOf(context(undefined))).toEqual(siteFromPayload({}))
  expect(siteConfigOf(context(undefined))).toMatchObject({
    url: undefined,
    env: "production",
    indexable: true,
    canonicalQuery: [],
    headDefaults: true,
    tenant: "base",
  })
})

test("useSiteConfig(event) reads the site bound to the event's runtime config", () => {
  const config = { public: {} }
  const site = resolveSite(siteBase({ name: "Example" }, "production"), { HAMUR_SITE_ENV: "preview" }, "bun")
  bindSite(config, site)
  expect(useSiteConfig(createEvent(new Request("http://localhost/"), { runtimeConfig: config }))).toBe(site)
})

const TENANTS = [
  { hosts: ["a.com", "www.a.com"], url: "https://a.com/", name: "A" },
  { hosts: ["b.com"], url: "https://b.com", indexable: false },
]

test("every site.tenants error has its message", () => {
  const problems = (tenants: unknown) => validateConfig({ site: { tenants } } as never)
  expect(problems({})).toEqual(["site.tenants must be an array (got {})"])
  expect(problems(["a.com"])).toEqual(['site.tenants[0] must be an object with hosts and url (got "a.com")'])
  expect(problems([{ hosts: ["a.com"] }])).toEqual([
    'site.tenants[0] must be an object with hosts and url (got {"hosts":["a.com"]})',
  ])
  expect(problems([{ hosts: ["a.com"], url: "https://a.com", label: "x" }])).toEqual([
    "site.tenants[0].label is not an option",
  ])
  expect(problems([{ hosts: [], url: "https://a.com" }])).toEqual([
    "site.tenants[0].hosts must be a non-empty array of host names (got [])",
  ])
  expect(problems([{ hosts: Object.assign(new Array<string>(2), { 1: "a.com" }), url: "https://a.com" }])).toEqual([
    "site.tenants[0].hosts[0] undefined must be a host name in lower case, without a port or wildcard",
  ])
  for (const host of ["*.a.com", "A.com", "a.com:8080", "a.com.", "a.com/x", "[::1]", ""]) {
    expect(problems([{ hosts: ["a.com", host], url: "https://a.com" }])).toEqual([
      `site.tenants[0].hosts[1] ${JSON.stringify(host)} must be a host name in lower case, without a port or wildcard`,
    ])
  }
  expect(
    problems([
      { hosts: ["a.com"], url: "https://a.com" },
      { hosts: ["b.com", "a.com"], url: "https://b.com" },
    ]),
  ).toEqual(['site.tenants: host "a.com" is listed twice'])
  expect(
    problems([
      { hosts: ["a.com"], url: "https://a.com" },
      { hosts: ["b.com"], url: "b.com" },
    ]),
  ).toEqual(['site.tenants[1].url "b.com" must be an origin such as "https://b.com"'])
  expect(problems([{ hosts: ["b.com"], url: "https://b.com/blog" }])).toEqual([
    'site.tenants[0].url "https://b.com/blog" must be an origin such as "https://b.com"',
  ])
  expect(problems([{ hosts: ["a.com"], url: "https://a.com", name: 3 }])).toEqual([
    "site.tenants[0].name must be a non-empty string (got 3)",
  ])
  expect(problems([{ hosts: ["a.com"], url: "https://a.com", indexable: "yes" }])).toEqual([
    'site.tenants[0].indexable must be a boolean (got "yes")',
  ])
  expect(problems(TENANTS)).toEqual([])
})

test("every site.tenants id error has its message", () => {
  const problems = (tenants: unknown) => validateConfig({ site: { tenants } } as never)
  expect(problems([{ id: "A B", hosts: ["a.com"], url: "https://a.com" }])).toEqual([
    'site.tenants[0].id must match /^[a-z0-9][a-z0-9-]{0,62}$/ (got "A B")',
  ])
  for (const id of ["-a", "", "a".repeat(64), 3])
    expect(problems([{ id, hosts: ["a.com"], url: "https://a.com" }])).toEqual([
      `site.tenants[0].id must match /^[a-z0-9][a-z0-9-]{0,62}$/ (got ${JSON.stringify(id)})`,
    ])
  expect(
    problems([
      { id: "a", hosts: ["a.com"], url: "https://a.com" },
      { id: "a", hosts: ["b.com"], url: "https://b.com" },
    ]),
  ).toEqual(['site.tenants: id "a" is used twice'])
  expect(
    problems([
      { hosts: ["a.com"], url: "https://a.com" },
      { id: "a-com", hosts: ["b.com"], url: "https://b.com" },
    ]),
  ).toEqual(['site.tenants: id "a-com" is used twice'])
  expect(problems([{ id: "base", hosts: ["a.com"], url: "https://a.com" }])).toEqual([
    'site.tenants[0].id "base" names the base site; choose another',
  ])
  expect(problems([{ hosts: ["base"], url: "https://a.com" }])).toEqual([
    'site.tenants[0].id "base" names the base site; choose another',
  ])
  expect(problems([{ id: "a", hosts: ["a.com"], url: "https://a.com" }, ...TENANTS.slice(1)])).toEqual([])
})

test("a tenant's id defaults to its first host with every character outside a-z, 0-9 and - as -", () => {
  expect(
    siteBase(
      { tenants: [...TENANTS, { id: "own", hosts: ["c.com"], url: "https://c.com" }] },
      "production",
    ).tenants!.map((tenant) => tenant.id),
  ).toEqual(["a-com", "b-com", "own"])
  expect(siteBase({ tenants: [{ hosts: ["bücher.de"], url: "https://b.de" }] }, "production").tenants![0]!.id).toBe(
    "xn--bcher-kva-de",
  )
})

test("useSiteConfig(event).tenant is the tenant's id, \"base\" for the base site, and the payload carries a tenant's", async () => {
  const config = { public: {} }
  const base = siteBase(
    { url: "https://example.com", tenants: [...TENANTS, { id: "c", hosts: ["c.com"], url: "https://c.com" }] },
    "production",
  )
  const site = resolveSite(base, {}, "bun")
  bindSite(config, site, tenantSites(site, base.tenants))
  const tenantOf = (url: string) => useSiteConfig(createEvent(new Request(url), { runtimeConfig: config })).tenant
  expect([tenantOf("http://www.a.com/"), tenantOf("http://c.com/"), tenantOf("http://evil.test/")]).toEqual([
    "a-com",
    "c",
    "base",
  ])
  expect(useSiteConfig().tenant).toBe("base")
  const renders: RenderContext[] = []
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async (ctx) => (renders.push(ctx), { body: "" }) },
    rootId: "r",
    runtime: { name: "bun" },
    site: base,
    siteEnv: {},
  })
  const payloadSiteOf = async (url: string) => {
    await (await handler.fetch(new Request(url, { headers: { accept: "text/html" } }))).text()
    return JSON.parse(JSON.stringify(renders.at(-1)!.payload.config)).site as Record<string, unknown>
  }
  const a = await payloadSiteOf("http://a.com/")
  expect(a.tenant).toBe("a-com")
  expect(siteFromPayload(a).tenant).toBe("a-com")
  const other = await payloadSiteOf("http://evil.test/")
  expect(other.tenant).toBeUndefined()
  expect(siteFromPayload(other).tenant).toBe("base")
})

test("a tenant host is kept in its URL form, an IDN as punycode", () => {
  expect(tenantHost("a.com")).toBe("a.com")
  expect(tenantHost("bücher.de")).toBe("xn--bcher-kva.de")
  expect(tenantHost("127.0.0.1")).toBe("127.0.0.1")
  expect(
    siteBase(
      { url: "https://example.com", tenants: [{ hosts: ["bücher.de"], url: "https://xn--bcher-kva.de/" }] },
      "production",
    ).tenants,
  ).toEqual([{ id: "xn--bcher-kva-de", hosts: ["xn--bcher-kva.de"], url: "https://xn--bcher-kva.de" }])
})

test("each tenant is the base site with its url, name and indexable over it, frozen, one object per tenant; HAMUR_SITE_URL sets the base only", () => {
  const base = siteBase(
    { url: "https://example.com", name: "Example", description: "Notes", canonicalQuery: ["page"], tenants: TENANTS },
    "production",
  )
  const site = resolveSite(base, { HAMUR_SITE_URL: "https://env.example.com", HAMUR_SITE_NAME: "Env" }, "bun")
  const hosts = tenantSites(site, base.tenants)
  expect(hosts.get("a.com")).toEqual({ ...site, url: "https://a.com", name: "A", tenant: "a-com" })
  expect(hosts.get("www.a.com")).toBe(hosts.get("a.com")!)
  expect(hosts.get("b.com")).toEqual({ ...site, url: "https://b.com", name: "Env", indexable: false, tenant: "b-com" })
  expect(Object.isFrozen(hosts.get("b.com"))).toBe(true)
  expect(site.url).toBe("https://env.example.com")
})

describe("useSiteConfig(event) with tenants", () => {
  const config = { public: {} }
  const base = siteBase({ url: "https://example.com", name: "Example", tenants: TENANTS }, "production")
  const site = resolveSite(base, {}, "bun")
  bindSite(config, site, tenantSites(site, base.tenants))
  const read = (
    url: string,
    options: { headers?: Record<string, string>; trustProxy?: boolean; allowedHosts?: string[] | true } = {},
  ) =>
    useSiteConfig(
      createEvent(new Request(url, { headers: options.headers }), {
        runtimeConfig: config,
        trustProxy: options.trustProxy,
        allowedHosts: options.allowedHosts,
      }),
    )

  test("the request host, lower-cased, without its port or a trailing dot, picks the tenant", () => {
    expect(read("http://a.com/x")).toMatchObject({ url: "https://a.com", name: "A" })
    expect(read("http://WWW.A.com:8080/")).toBe(read("http://a.com/"))
    expect(read("https://b.com./")).toMatchObject({ url: "https://b.com", name: "Example", indexable: false })
  })

  test("an unlisted, look-alike or IP host, and no host, give the base site", () => {
    for (const url of [
      "http://localhost/",
      "http://evil.test/",
      "http://a.com.evil.test/",
      "http://sub.a.com/",
      "http://127.0.0.1/",
    ])
      expect(read(url)).toBe(site)
    expect(siteOfConfig(config)).toBe(site)
  })

  test("X-Forwarded-Host is read only under trustProxy, and only for a host server.allowedHosts lists", () => {
    const forwarded = { "x-forwarded-host": "b.com" }
    expect(read("http://a.com/", { headers: forwarded })).toMatchObject({ url: "https://a.com" })
    expect(read("http://evil.test/", { headers: forwarded })).toBe(site)
    expect(read("http://localhost/", { headers: forwarded, trustProxy: true, allowedHosts: ["b.com"] })).toMatchObject({
      url: "https://b.com",
    })
    expect(read("http://localhost/", { headers: forwarded, trustProxy: true, allowedHosts: ["a.com"] })).toBe(site)
    expect(
      read("http://localhost/", {
        headers: { "x-forwarded-host": "b.com, a.com" },
        trustProxy: true,
        allowedHosts: ["b.com"],
      }),
    ).toMatchObject({ url: "https://b.com" })
    expect(read("http://localhost/", { headers: { "x-forwarded-host": "b.com/x" }, trustProxy: true })).toBe(site)
  })

  test("a prerender request reads the base site", () => {
    const event = createEvent(markPrerender(new Request("http://a.com/")), { runtimeConfig: config })
    expect(useSiteConfig(event)).toBe(site)
  })
})

describe("tenants under a public origin", () => {
  const config = { public: {} }
  const base = siteBase({ url: "https://example.com", name: "Example", tenants: TENANTS }, "production")
  const site = resolveSite(base, {}, "bun")
  bindSite(config, site, tenantSites(site, base.tenants))
  const origin = "https://example.com"
  const at = (
    url: string,
    options: {
      headers?: Record<string, string>
      method?: string
      trustProxy?: boolean
      allowedHosts?: string[] | true
    } = {},
  ) =>
    createEvent(new Request(url, { method: options.method, headers: options.headers }), {
      runtimeConfig: config,
      origin,
      trustProxy: options.trustProxy,
      allowedHosts: options.allowedHosts,
    })

  test("the tenant of the request's own host is read before the public origin replaces it", () => {
    expect(useSiteConfig(at("http://a.com/x"))).toMatchObject({ url: "https://a.com", name: "A" })
    expect(useSiteConfig(at("http://WWW.A.com:8080/"))).toBe(useSiteConfig(at("http://a.com/")))
    expect(useSiteConfig(at("http://b.com./"))).toMatchObject({ url: "https://b.com", indexable: false })
    expect(useSiteConfig(at("http://evil.test/"))).toBe(site)
  })

  test("getRequestURL of a tenant's request has the tenant url's origin; any other host keeps the public origin", () => {
    expect(getRequestURL(at("http://a.com/p?q=1")).href).toBe("https://a.com/p?q=1")
    expect(getRequestURL(at("http://www.a.com:8080/p")).href).toBe("https://a.com/p")
    expect(getRequestURL(at("http://b.com/p")).origin).toBe("https://b.com")
    expect(getRequestURL(at("http://evil.test/p")).origin).toBe(origin)
    expect(getRequestURL(at("http://127.0.0.1:3000//evil.test/x")).href).toBe("https://example.com//evil.test/x")
  })

  test("X-Forwarded-Host picks the tenant only under trustProxy and for a host server.allowedHosts admits", () => {
    const headers = { "x-forwarded-host": "b.com" }
    expect(getRequestURL(at("http://localhost/", { headers })).origin).toBe(origin)
    expect(getRequestURL(at("http://localhost/", { headers, trustProxy: true })).origin).toBe("https://b.com")
    expect(getRequestURL(at("http://localhost/", { headers, trustProxy: true, allowedHosts: ["b.com"] })).origin).toBe(
      "https://b.com",
    )
    expect(getRequestURL(at("http://localhost/", { headers, trustProxy: true, allowedHosts: ["a.com"] })).origin).toBe(
      origin,
    )
  })

  test("a prerender request keeps the public origin", () => {
    const event = createEvent(markPrerender(new Request("http://a.com/")), { runtimeConfig: config, origin })
    expect(getRequestURL(event).origin).toBe(origin)
  })

  test("the origin check takes the tenant's origin and refuses the base site's", () => {
    const post = (origin: string) =>
      at("http://a.com/submit", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin },
      })
    expect(() => originCheck(post("https://a.com"), {}, { allow: [] })).not.toThrow()
    expect(() => originCheck(post("https://example.com"), {}, { allow: [] })).toThrow("Cross-origin request blocked")
  })

  test("the origin check takes each host of the tenant on that host, under the scheme of its url, and no other site's", () => {
    const passes = (host: string, origin: string) => {
      const event = at(`http://${host}/submit`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", origin },
      })
      try {
        originCheck(event, {}, { allow: [] })
        return true
      } catch {
        return false
      }
    }
    expect(passes("www.a.com", "https://www.a.com")).toBe(true)
    expect(passes("www.a.com", "https://a.com")).toBe(true)
    for (const [host, origin] of [
      ["a.com", "https://www.a.com"],
      ["www.a.com", "http://www.a.com"],
      ["www.a.com", "https://www.a.com:8443"],
      ["www.a.com", "https://b.com"],
      ["www.a.com", "https://example.com"],
      ["www.a.com", "null"],
      ["b.com", "https://www.a.com"],
      ["evil.test", "https://evil.test"],
    ] as const)
      expect([host, origin, passes(host, origin)]).toEqual([host, origin, false])
  })

  test("a WebSocket opens on each host of the tenant from that host, and from no sibling host or other site", async () => {
    const opens = (host: string, from: string) =>
      upgradeSocket(
        createEvent(
          new Request(`http://${host}/ws`, { headers: { upgrade: "websocket", connection: "Upgrade", origin: from } }),
          { runtimeConfig: config, origin, upgrade: () => true },
        ),
        {},
        "same",
      ).then(
        (response) => response.status,
        (error: { status?: number }) => error.status,
      )
    expect(await opens("www.a.com", "https://www.a.com")).toBe(204)
    expect(await opens("www.a.com", "https://a.com")).toBe(204)
    expect(await opens("a.com", "https://www.a.com")).toBe(403)
    expect(await opens("www.a.com", "https://b.com")).toBe(403)
  })

  test("sendRedirect treats the tenant's origin as local and the public origin as external", () => {
    const original = console.error
    console.error = () => {}
    try {
      expect(sendRedirect(at("http://a.com/x"), "https://a.com/y").headers.get("location")).toBe("https://a.com/y")
      expect(() => sendRedirect(at("http://a.com/x"), "https://example.com/y")).toThrow(
        "Redirect to another origin needs sendRedirect(event, to, { external: true })",
      )
    } finally {
      console.error = original
    }
  })
})

describe("tenants without a public origin", () => {
  const config = { public: {} }
  const base = siteBase({ url: "https://example.com", name: "Example", tenants: TENANTS }, "production")
  const site = resolveSite(base, {}, "bun")
  bindSite(config, site, tenantSites(site, base.tenants))
  const at = (url: string, method = "GET", headers: Record<string, string> = {}) =>
    createEvent(new Request(url, { method, headers }), { runtimeConfig: config })

  test("a tenant's request keeps its own origin, scheme and port included", () => {
    expect(useSiteConfig(at("http://www.a.com:3000/")).url).toBe("https://a.com")
    expect(getRequestURL(at("http://www.a.com:3000/p?q=1")).href).toBe("http://www.a.com:3000/p?q=1")
    expect(getRequestURL(at("http://evil.test/p")).origin).toBe("http://evil.test")
  })

  test("the origin check compares the request's own host, not the tenant's url", () => {
    const post = (url: string, origin: string) =>
      at(url, "POST", { "content-type": "application/x-www-form-urlencoded", origin })
    expect(() => originCheck(post("http://a.com:3000/submit", "http://a.com:3000"), {}, { allow: [] })).not.toThrow()
    expect(() => originCheck(post("http://a.com:3000/submit", "https://a.com:3000"), {}, { allow: [] })).not.toThrow()
    expect(() => originCheck(post("http://a.com:3000/submit", "https://b.com"), {}, { allow: [] })).toThrow(
      "Cross-origin request blocked",
    )
  })
})

describe("tenants and the handler under a public origin", () => {
  const handlerOf = (
    tenants: Array<{ hosts: string[]; url: string }>,
    options: { routeRules?: Record<string, unknown>; origin?: string } = {},
  ) => {
    const origin = options.origin ?? "https://example.com"
    const renders: RenderContext[] = []
    let count = 0
    const handler = createAppHandler({
      routes: [route("index", "/")],
      adapter: { render: async (ctx) => (renders.push(ctx), { body: `<p>render ${++count}</p>` }) },
      rootId: "r",
      runtime: { name: "bun" },
      site: siteBase({ url: origin, name: "Example", tenants }, "production"),
      siteEnv: {},
      ...options,
      origin,
    } as Parameters<typeof createAppHandler>[0])
    const get = (url: string) => handler.fetch(new Request(url, { headers: { accept: "text/html" } }))
    return { get, renders }
  }

  test("the default cache key is the tenant's own host under a public origin, else the public origin's", async () => {
    expect(siteKey(createEvent(new Request("http://a.com/p?q=1")))).toBe("a.com/p?q=1")
    const { get } = handlerOf([{ hosts: ["a.com"], url: "https://example.com" }], {
      routeRules: { "/": { cache: { maxAge: 60 } } },
    })
    const text = async (url: string) => (await get(url)).text()
    expect(await text("http://example.com/")).toContain("render 1")
    expect(await text("http://evil.test/")).toContain("render 1")
    expect(await text("http://other.test:8080/")).toContain("render 1")
    expect(await text("http://a.com/")).toContain("render 2")
    expect(await text("http://a.com:9000/")).toContain("render 2")
    expect(await text("http://evil.test/")).toContain("render 1")
  })

  test("two tenants with one url keep their own cache entries", async () => {
    const { get } = handlerOf(
      [
        { hosts: ["one.test"], url: "https://shared.test" },
        { hosts: ["two.test"], url: "https://shared.test" },
      ],
      { routeRules: { "/": { cache: { maxAge: 60 } } }, origin: "https://shared-base.test" },
    )
    expect(await (await get("http://one.test/")).text()).toContain("render 1")
    expect(await (await get("http://two.test/")).text()).toContain("render 2")
    expect(await (await get("http://one.test/")).text()).toContain("render 1")
    expect(await (await get("http://two.test/")).text()).toContain("render 2")
  })

  test("a tenant whose url is the public origin shares no entry with the base site", async () => {
    const { get } = handlerOf([{ hosts: ["own.test"], url: "https://own-base.test" }], {
      routeRules: { "/": { cache: { maxAge: 60 } } },
      origin: "https://own-base.test",
    })
    expect(await (await get("http://own.test/")).text()).toContain("render 1")
    expect(await (await get("http://own-base.test/")).text()).toContain("render 2")
    expect(await (await get("http://own.test/")).text()).toContain("render 1")
  })

  test("a route rule conditioned on the request's own host still fires for a tenant", async () => {
    const { get } = handlerOf([{ hosts: ["a.com", "www.a.com"], url: "https://a.com" }], {
      routeRules: {
        "/": [{ when: { has: [{ type: "host", value: "www\\.a\\.com" }] }, redirect: "https://a.com/" }],
      },
    })
    const www = await get("http://www.a.com/")
    expect(www.status).toBe(307)
    expect(www.headers.get("location")).toBe("https://a.com/")
    expect((await get("http://a.com/")).status).toBe(200)
  })

  test("the payload carries the origin the server used for a tenant's request, the public one for any other", async () => {
    const { get, renders } = handlerOf([{ hosts: ["a.com", "www.a.com"], url: "https://a.com" }])
    const originOf = async (url: string) => {
      await (await get(url)).text()
      return (JSON.parse(JSON.stringify(renders.at(-1)!.payload)) as { origin?: string }).origin
    }
    expect(await originOf("http://www.a.com:3000/")).toBe("https://a.com")
    expect(await originOf("http://evil.test/")).toBe("https://example.com")
  })
})

test("the handler renders each tenant's head, payload site and noindex rule from the request host", async () => {
  const renders: RenderContext[] = []
  const handler = createAppHandler({
    routes: [route("index", "/")],
    adapter: { render: async (ctx) => (renders.push(ctx), { body: "" }) },
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase({ url: "https://example.com", name: "Example", tenants: TENANTS }, "production"),
    siteEnv: {},
  })
  const answer = async (url: string) => {
    const response = await handler.fetch(new Request(url, { headers: { accept: "text/html" } }))
    const ctx = renders.at(-1)!
    await response.text()
    return {
      response,
      html: ctx.head.render().head.join(""),
      payloadSite: JSON.parse(JSON.stringify(ctx.payload.config)).site,
      appSite: siteConfigOf(ctx.app as AppContext),
    }
  }
  const a = await answer("http://a.com/?x=1")
  expect(a.html).toContain('<link rel="canonical" href="https://a.com/" data-hamur-head>')
  expect(a.payloadSite).toMatchObject({ url: "https://a.com", name: "A" })
  expect(a.appSite).toMatchObject({ url: "https://a.com", name: "A" })
  expect(a.response.headers.get("x-robots-tag")).toBeNull()
  const b = await answer("http://b.com/")
  expect(b.html).toContain('<link rel="canonical" href="https://b.com/" data-hamur-head>')
  expect(b.payloadSite).toMatchObject({ url: "https://b.com", name: "Example", indexable: false })
  expect(b.response.headers.get("x-robots-tag")).toBe("noindex, nofollow")
  const other = await answer("http://evil.test/")
  expect(other.html).toContain('<link rel="canonical" href="https://example.com/" data-hamur-head>')
  expect(other.html).not.toContain("evil.test")
  expect(other.payloadSite).toEqual({ url: "https://example.com", name: "Example" })
  expect(JSON.stringify(other.payloadSite)).not.toContain("a.com")
})
