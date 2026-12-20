import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, setSystemTime, test } from "bun:test"
import { appGrant } from "@hamur/content/db"
import { AsyncLocalStorage } from "node:async_hooks"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createAppHandler } from "../../../hamur/src/runtime/handler.ts"
import type { RequestStore } from "../../../hamur/src/server/context.ts"
import { createEvent, eventInternals } from "../../../hamur/src/server/event.ts"
import { linkRequest } from "../../../hamur/src/server/telemetry/request-id.ts"
import { siteBase, type SiteConfig, type SiteTenant } from "../../../hamur/src/shared/site.ts"
import { markPrerender } from "../../../hamur/src/shared/prerender.ts"
import { setTenantResolver, siteOfTenant } from "../../../hamur/src/server/tenant-source.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { mockAuthTemplates } from "../../../auth/test/oauth.ts"
import { useCmsPolicies } from "../../../../tests/utils/cms-policies.ts"
import { setDbStore } from "../../../content/src/runtime/server-store.ts"
import { createStore } from "../../../content/src/runtime/store.ts"
import { createQuery, queryStore } from "../../../content/src/runtime/query.ts"
import {
  defineMiddleware,
  revalidateTag,
  useEvent,
  useSession,
  useSiteConfig,
  type HamurEvent,
  type SessionOptions,
  type TenantSource,
} from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { mediaTag, settingsTag } from "./cache-tags.ts"
import { createCollection, createCollectionReader, listCollections, updateCollection } from "./collections.ts"
import { createContentApi } from "./content-api.ts"
import { createEntriesApi } from "./entries-api.ts"
import { createEntryStore } from "./entries.ts"
import { previewLink, readPreviewLink } from "./preview.ts"
import { setAuthz } from "../../../hamur/src/server/authz/define.ts"
import { answerAdminApi } from "./admin/api.ts"
import { makePrimary } from "./admin/domains.ts"
import type { AdminDeps } from "./admin/types.ts"
import { tenantBlobPath, tenantMailFrom, tenantTopic } from "./keys.ts"
import { createOutputs } from "./outputs.ts"
import { createGate, createRequestStep, DOMAIN_CHECK, redirectRowProblem, SUSPENDED, UNOWNED } from "./request.ts"
import { createCmsTenantSource, isSuspended } from "./tenants.ts"

const sessionOptions: SessionOptions = {}
mockAuthTemplates()
mock.module("#hamur/auth/options", () => ({ session: sessionOptions }))
mock.module("#hamur/auth/single-use", () => ({ singleUse: { preset: "bun" } }))
mock.module("#hamur/auth/access-tokens", () => ({
  accessTokens: {
    loadDb: async () => ({ useDatabase: () => db }),
    loadUser: async () => ({ default: async (id: string) => ({ id }) }),
  },
}))
mock.module("#hamur/auth/atproto", () => ({ routes: [], hostFetch: undefined }))
mock.module("#hamur/auth/email", () => ({ email: undefined, siteUrl: null, templates: [], loadMail: undefined }))
mock.module("#hamur/auth/webauthn", () => ({ webauthn: { used: false, listedHosts: false } }))
const { answerHandoff, handoffURL, HANDOFF } = await import("./handoff.ts")
const { clearUserSession, createAccessToken, createAuthToken, getUserSession, replaceUserSession } =
  await import("@hamur/auth/server")
const { asToken } = await import("./as-token.ts")
const { requestUser } = await import("./admin/session-user.ts")

const FOREIGN =
  "This link was not opened from your list of sites. Open the site's admin from there, or sign in on this site."
const REFERER = "https://example.com/"
const USED = "This sign-in link is used or expired. Open the site's admin again from your account."
const KEY = Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
const NOW = "2026-12-18T00:00:00.000Z"

const db = createDatabase("default", "sqlite", () =>
  openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
)

const before = process.env.HAMUR_KEY
beforeAll(async () => {
  process.env.HAMUR_KEY = KEY
  const dir = join(MIGRATIONS_DIR, "sqlite")
  for (const file of (await readdir(dir)).sort()) await db.exec(await Bun.file(join(dir, file)).text())
  setDbStore(createEntryStore({ database: () => db }))
})
afterAll(async () => {
  if (before === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = before
  await db.close()
})
beforeEach(async () => {
  mountStorage("session", memoryDriver())
  mountStorage("cache", memoryDriver())
  mountStorage("ratelimit", memoryDriver())
  for (const table of [
    "cms_tenants",
    "cms_domains",
    "cms_memberships",
    "cms_menus",
    "cms_redirects",
    "cms_entries",
    "cms_collections",
    "cms_usage",
  ])
    await db.exec(`delete from ${table}`)
  outputs = siteOutputs()
})
afterEach(async () => {
  setSystemTime()
  delete sessionOptions.idleTimeout
  delete sessionOptions.storage
  setTenantResolver(undefined)
  await unmountStorage("session")
  await unmountStorage("cache")
  await unmountStorage("ratelimit")
})

async function tenant(
  id: string,
  hosts: Array<{ host: string; primary?: boolean; verified?: boolean }>,
  { status = "active", settings = {} }: { status?: string; settings?: Record<string, unknown> } = {},
) {
  await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at)
    values (${id}, ${id}, ${id.toUpperCase()}, 'free', ${status}, ${JSON.stringify(settings)}, ${NOW})`
  for (const { host, primary = false, verified = true } of hosts)
    await db.run`insert into cms_domains (host, tenant_id, verify_token, verified_at, is_primary)
      values (${host}, ${id}, 'token', ${verified ? NOW : null}, ${primary ? 1 : 0})`
}

async function entry(tenant: string, id: string, path: string, status: string, title: string) {
  const publishedAt = status === "published" ? NOW : null
  await db.run`insert into cms_entries (tenant_id, id, collection, path, status, data, published_at, created_at, updated_at)
    values (${tenant}, ${id}, 'posts', ${path}, ${status}, ${JSON.stringify({ title })}, ${publishedAt}, ${NOW}, ${NOW})`
}

const entries = createEntryStore({ database: () => db })

/** The title of the posts entry at the request's path, as a visitor or the request's preview link reads it. */
async function titleHere(): Promise<string> {
  const path = useEvent().url.pathname
  if (path === "/list") {
    const [posts, authors] = (await Promise.all(
      ["posts", "authors"].map((name) => entries.query(appGrant(name), { order: [["id", "ASC"]] })),
    )) as Array<Array<{ title: string }>>
    return `<h1>${[...posts!, ...authors!].map(({ title }) => title).join(",")}</h1>`
  }
  if (path !== "/hello") return ""
  const [found] = (await entries.query(appGrant("posts"), {
    where: [{ join: "AND", field: "path", operator: "=", value: path }],
    limit: 1,
  })) as Array<{ title?: string }>
  return found ? `<h1>${found.title}</h1>` : ""
}

const source = (more: Partial<TenantSource> = {}): TenantSource => ({
  ...createCmsTenantSource({ database: () => db }),
  ...more,
})

describe("the tenant source over cms_domains and cms_tenants", () => {
  test("answers a verified host of an active or suspended tenant with its primary host's url, its name and settings.indexable", async () => {
    await tenant("c", [{ host: "c.sites.example.com", primary: true }, { host: "c.com" }])
    await tenant("d", [{ host: "d.sites.example.com", primary: true }], {
      status: "suspended",
      settings: { indexable: false },
    })
    const { lookup } = source()
    expect(await lookup("c.com")).toEqual({
      id: "c",
      hosts: ["c.com"],
      url: "https://c.sites.example.com",
      name: "C",
      indexable: true,
    })
    expect(await lookup("d.sites.example.com")).toEqual({
      id: "d",
      hosts: ["d.sites.example.com"],
      url: "https://d.sites.example.com",
      name: "D",
      indexable: false,
    })
  })

  test("answers nothing for an unverified host or a tenant that is provisioning or deleting", async () => {
    await tenant("c", [
      { host: "c.sites.example.com", primary: true },
      { host: "c.com", verified: false },
    ])
    await tenant("p", [{ host: "p.sites.example.com", primary: true }], { status: "provisioning" })
    await tenant("x", [{ host: "x.sites.example.com", primary: true }], { status: "deleting" })
    const { lookup, byId } = source()
    expect(await lookup("c.com")).toBeUndefined()
    expect(await lookup("p.sites.example.com")).toBeUndefined()
    expect(await lookup("x.sites.example.com")).toBeUndefined()
    expect(await lookup("nobody.test")).toBeUndefined()
    expect(await byId!("p")).toBeUndefined()
    expect(await byId!("x")).toBeUndefined()
  })

  test("byId answers a tenant by its primary verified host", async () => {
    await tenant("c", [{ host: "c.com" }, { host: "c.sites.example.com", primary: true }])
    await tenant("u", [{ host: "u.sites.example.com", primary: true, verified: false }])
    const { byId } = source()
    expect(await byId!("c")).toEqual({
      id: "c",
      hosts: ["c.sites.example.com"],
      url: "https://c.sites.example.com",
      name: "C",
      indexable: true,
    })
    expect(await byId!("u")).toBeUndefined()
    expect(await byId!("nobody")).toBeUndefined()
  })
})

const pages = createStore({ posts: { type: "page", expose: true, store: "db" } }, { cache: false })
const collections = createCollectionReader(() => db, ["posts"])
const entriesApi = createEntriesApi({ store: pages, collections, baseURL: "/" })
const contentApi = createContentApi({
  deps: {
    admin: {
      path: "/admin",
      baseURL: "/",
      trailingSlash: "ignore",
      assets: { styles: [] },
      collections: [{ name: "posts", type: "page", schema: {} }],
    },
    schemas: {},
    appCollections: ["posts"],
    db: () => db,
    user: requestUser,
    tenant: (event) => useSiteConfig(event).tenant,
    site: () => ({ name: "Site" }),
    login: "/login",
    announce: async () => {},
  },
  visitor: entriesApi,
  asToken,
  baseURL: "/",
  collections,
  orderOf: () => undefined,
})
const siteOutputs = () =>
  createOutputs({
    pages: ["posts"],
    collections,
    baseURL: "/",
    adminPath: "/admin",
    llms: { raw: true, title: "Site", description: undefined, sections: [{ title: "Posts", collection: "posts" }] },
    llmsFull: {},
    database: () => db,
    query: (event, name) => createQuery((query) => queryStore(pages, name, query, event)),
    granted: async (_event, name) => appGrant(name),
  })
let outputs = siteOutputs()

/** A collection `tenant` made in its admin, and the one entry of it that is live. */
async function made(tenant: string, name: string, type: "page" | "data", id: string, title: string) {
  await createCollection({ db, tenant, user: "ada", app: ["posts"] }, name, {
    type,
    singleton: false,
    schema: { type: "object", properties: { title: { type: "string" } } },
  })
  await db.run`insert into cms_entries (tenant_id, id, collection, path, status, data, body, published_at, hidden, created_at, updated_at)
    values (${tenant}, ${id}, ${name}, ${type === "page" ? `/${name}/${id}` : null}, 'published', ${JSON.stringify({ title })},
      ${JSON.stringify(["root", {}, ["p", {}, title]])}, ${NOW}, 0, ${NOW}, ${NOW})`
}

async function post(tenant: string, id: string, words: string) {
  await db.run`insert into cms_entries (tenant_id, id, collection, path, status, data, body, published_at, hidden, created_at, updated_at)
    values (${tenant}, ${id}, 'posts', ${`/${id}`}, 'published', ${JSON.stringify({ title: words })},
      ${JSON.stringify(["root", {}, ["p", {}, words]])}, ${NOW}, 0, ${NOW}, ${NOW})`
}

const handoffStep = defineMiddleware(({ event }) =>
  event.request.method === "GET" ? answerHandoff(event, "/admin") : undefined,
)

const adminDeps: AdminDeps = {
  admin: { path: "/admin", baseURL: "/", trailingSlash: "ignore", assets: { styles: [] }, collections: [] },
  schemas: {},
  appCollections: ["posts"],
  db: () => db,
  user: async (event) => ((await getUserSession(event)).user as { id: string } | undefined)?.id,
  tenant: (event) => useSiteConfig(event).tenant,
  site: () => ({ name: "Example" }),
  login: "/login",
  announce: async () => {},
  tenancy: {
    baseDomain: "sites.example.com",
    signup: true,
    plan: "free",
    plans: { free: "rows" },
    isolation: "rows",
    graceDays: 30,
  },
  handoff: (event, id) => handoffURL(event, id, "/admin"),
}

/** The base site's prerendered page `/pricing` and its payload, as the build writes them. */
const FILES: Record<string, string> = {
  "pricing/index.html": "<p>prerendered pricing</p>",
  "pricing/_payload.json": '{"data":{}}',
  "landing.html": "<p>public landing</p>",
}

/**
 * An app handler with the CMS's source, its gate and request list, the base site's prerendered `/pricing`, the page `/` cached
 * a minute, a route rule's redirect, a middleware of the app, and test steps for the session.
 */
function serve(
  options: {
    tenancy?: boolean
    origin?: string
    tenantSource?: TenantSource
    tenants?: SiteTenant[]
    routeRules?: Record<string, unknown>
  } = {},
) {
  let renders = 0
  const step = createRequestStep({ database: () => db, baseURL: "/", adminPath: "/admin", mayRead: async () => true })
  const tenancy = options.tenancy ?? true
  const tenantSource =
    options.tenantSource ??
    (tenancy
      ? source({
          maxAge: 0,
          missMaxAge: 0,
          gate: createGate({ baseURL: "/", adminPath: "/admin" }),
        })
      : undefined)
  const warnings: string[] = []
  const handler = createAppHandler({
    routes: [
      { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) },
      { name: "post", path: "/hello", children: [], component: async () => ({ default: "post" }) },
      { name: "list", path: "/list", children: [], component: async () => ({ default: "list" }) },
    ],
    adapter: {
      render: async ({ payload }: { payload: Record<string, unknown> }) => ({
        body: `<p>render ${++renders}</p>${await titleHere()}<i>${"draft" in payload}</i>`,
      }),
    },
    rootId: "r",
    runtime: { name: "bun" },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    site: siteBase(
      { url: "https://example.com", name: "Example", ...(options.tenants ? { tenants: options.tenants } : {}) },
      "production",
    ),
    siteEnv: {},
    ...(tenantSource ? { tenantSource } : {}),
    routeRules: {
      "/": { cache: { maxAge: 60 } },
      "/hello": { swr: 60 },
      "/ruled": { redirect: "/" },
      ...options.routeRules,
    },
    server: { logLevel: "warn", cache: { statusHeader: true } },
    writeLine: (_level: string, line: string) => void warnings.push(line),
    files: {
      read: async (path: string) =>
        path in FILES ? { open: () => FILES[path]!, size: FILES[path]!.length, mtimeMs: 0 } : undefined,
    },
    ...(options.origin ? { origin: options.origin } : {}),
    serverRoot: [
      {
        door: ".hamur/cms/server/door.ts",
        kind: "module",
        server: {
          middleware: [
            { route: "/app-step", handler: defineMiddleware(() => new Response("app step")) },
            defineMiddleware(({ event }) => step(event)),
            {
              route: "/_sitemap",
              handler: defineMiddleware(async ({ event }) =>
                Response.json(await outputs.sitemap(event, { offset: 0, limit: 100 })),
              ),
            },
            { route: "/api/_cms/**", handler: defineMiddleware(({ event }) => contentApi(event)) },
            {
              route: "/api/events",
              handler: defineMiddleware(async ({ event }) =>
                Response.json(
                  await queryStore(pages, "events", { select: ["title"] }, event).catch(({ message }) => ({ message })),
                ),
              ),
            },
            defineMiddleware(({ event }) => outputs.answer(event)),
            { route: "/admin/handoff", handler: handoffStep },
            { route: "/admin/api/**", handler: defineMiddleware(({ event }) => answerAdminApi(event, adminDeps)) },
            {
              route: "/login",
              handler: defineMiddleware(async ({ event }) => {
                await replaceUserSession(event, { user: { id: "u1" } } as never)
                return new Response("in")
              }),
            },
            {
              route: "/go",
              handler: defineMiddleware(async ({ event }) =>
                Response.json({ url: await handoffURL(event, event.url.searchParams.get("to")!, "/admin") }),
              ),
            },
            {
              route: "/me",
              handler: defineMiddleware(async ({ event }) => Response.json(await getUserSession(event))),
            },
            {
              route: "/logout",
              handler: defineMiddleware(async ({ event }) => {
                await clearUserSession(event)
                return new Response("out")
              }),
            },
            {
              route: "/token",
              handler: defineMiddleware(async ({ event }) =>
                Response.json(await createAccessToken(event, { name: "t" })),
              ),
            },
            {
              route: "/legacy",
              handler: defineMiddleware(async ({ event }) => {
                await (await useSession(event)).update({ user: { id: "u0" } })
                return new Response("old")
              }),
            },
          ],
        },
      },
    ],
  } as unknown as Parameters<typeof createAppHandler>[0])
  const get = (url: string, init: RequestInit = {}) =>
    handler.fetch(new Request(url, { ...init, headers: { accept: "text/html", ...init.headers } }))
  return { get, fetch: (request: Request) => handler.fetch(request), warnings }
}

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ")

describe("the tenant source's gate", () => {
  test("a suspended tenant's site answers 503 before the cache, the route rules and the middleware, its admin aside", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve()
    expect(await (await get("http://c.com/")).text()).toContain("render 1")
    expect(await (await get("http://c.com/")).text()).toContain("render 1")
    await db.run`update cms_tenants set status = 'suspended' where id = 'c'`
    const suspended = await get("http://c.com/")
    expect(suspended.status).toBe(503)
    expect(suspended.headers.get("content-type")).toBe("text/plain; charset=utf-8")
    expect(suspended.headers.get("retry-after")).toBe("3600")
    expect(await suspended.text()).toBe(SUSPENDED)
    for (const path of ["/ruled", "/app-step", "/pricing", "/landing.html"])
      expect((await get(`http://c.com${path}`)).status).toBe(503)
    expect((await get("http://c.com/_hamur/cms/media/x.1.png")).status).toBe(503)
    expect((await get("http://c.com/_hamur/cms/media/x", { method: "PUT", body: "x" })).status).not.toBe(503)
    expect((await get("http://c.com/pricing", { method: "PUT", body: "x" })).status).toBe(503)
    expect((await get("http://c.com/admin")).status).not.toBe(503)
    expect((await get("http://c.com/admin/x")).status).not.toBe(503)
    expect((await get("http://example.com/")).status).toBe(200)
  })

  test("a host that is neither a tenant's nor the base site's answers 404 before prerendered files, payloads, route rules and middleware", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve({ origin: "https://public.test" })
    expect(await (await get("http://example.com/pricing")).text()).toBe("<p>prerendered pricing</p>")
    expect((await get("http://example.com/pricing/_payload.json")).status).toBe(200)
    expect(await (await get("http://example.com/landing.html")).text()).toBe("<p>public landing</p>")
    expect((await get("http://example.com/ruled")).status).toBe(307)
    expect(await (await get("http://example.com/app-step")).text()).toBe("app step")
    for (const path of ["/", "/pricing", "/pricing/_payload.json", "/landing.html", "/ruled", "/app-step", "/admin"]) {
      const unowned = await get(`http://nobody.test${path}`)
      expect(unowned.status, path).toBe(404)
      expect(await unowned.text(), path).toBe(UNOWNED)
    }
    expect((await get("http://example.com/")).status).toBe(200)
    expect((await get("http://public.test/")).status).toBe(200)
    expect((await get("http://c.com/")).status).toBe(200)
  })

  test("without cms.tenancy the app has no tenants and a host nobody owns gets the base site", async () => {
    const { get } = serve({ tenancy: false })
    expect((await get("http://nobody.test/")).status).toBe(200)
    expect(await (await get("http://nobody.test/pricing")).text()).toBe("<p>prerendered pricing</p>")
  })

  test("the gate answers before every stage, but never a prerender's request", async () => {
    const { get, fetch } = serve({ tenantSource: source({ gate: () => new Response("gated", { status: 418 }) }) })
    for (const path of ["/", "/pricing", "/ruled", "/app-step"])
      expect((await get(`http://example.com${path}`)).status).toBe(418)
    const prerender = markPrerender(new Request("http://example.com/", { headers: { accept: "text/html" } }))
    expect((await fetch(prerender)).status).toBe(200)
  })

  test("a CMS row with the base site's id is dropped and never suspends the base site", async () => {
    await tenant("base", [{ host: "b.com", primary: true }], { status: "suspended" })
    const { get, warnings } = serve()
    expect((await get("http://b.com/")).status).toBe(404)
    expect(isSuspended("base")).toBe(false)
    expect((await get("http://example.com/")).status).toBe(200)
    expect(warnings.some((line) => line.includes('answered.id \\"base\\" names the base site'))).toBe(true)
  })

  test("a CMS row with an id site.tenants lists is dropped and never suspends that tenant", async () => {
    await tenant("c", [{ host: "c.com", primary: true }], { status: "suspended" })
    const { get } = serve({ tenants: [{ id: "c", hosts: ["c.listed"], url: "https://c.listed" }] })
    expect((await get("http://c.com/")).status).toBe(404)
    expect(isSuspended("c")).toBe(false)
    expect((await get("http://c.listed/")).status).toBe(200)
  })

  test("a suspended status is kept past 10,000 other tenants, as long as the resolver keeps the site", async () => {
    let row: { id: string; status: string } = { id: "s", status: "suspended" }
    const fake = { first: async () => ({ ...row, name: row.id, settings: "{}", primary_host: `${row.id}.com` }) }
    const { lookup } = createCmsTenantSource({ database: () => fake as never })
    await lookup("s.com")
    for (let i = 0; i < 10_001; i++) {
      row = { id: `t${i}`, status: "active" }
      await lookup(`t${i}.com`)
    }
    expect(isSuspended("s")).toBe(true)
    row = { id: "s", status: "active" }
    await lookup("s.com")
    expect(isSuspended("s")).toBe(false)
  })
})

describe("the CMS's request step", () => {
  test("a cms_redirects row of the path answers its status to to_path with the query, never cached; other methods pass", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
      values ('c', '/old', '/new', 301, 'manual', ${NOW}), ('base', '/moved', '/', 308, 'manual', ${NOW})`
    const { get } = serve()
    const moved = await get("http://c.com/old?x=1")
    expect(moved.status).toBe(301)
    expect(moved.headers.get("location")).toBe("/new?x=1")
    expect(moved.headers.get("cache-control")).toBe("no-store")
    expect((await get("http://c.com/moved")).status).toBe(404)
    expect((await get("http://example.com/old")).status).toBe(404)
    expect((await get("http://example.com/moved")).headers.get("location")).toBe("/")
    expect((await get("http://c.com/old", { method: "POST" })).status).not.toBe(301)
  })

  test("a redirect answers before a cached page of its path and is itself never cached", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve()
    const page = await (await get("http://c.com/")).text()
    await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
      values ('c', '/', '/new', 301, 'manual', ${NOW})`
    expect((await get("http://c.com/")).headers.get("location")).toBe("/new")
    await db.run`update cms_redirects set to_path = '/newer' where tenant_id = 'c'`
    expect((await get("http://c.com/")).headers.get("location")).toBe("/newer")
    await db.run`delete from cms_redirects`
    expect(await (await get("http://c.com/")).text()).toBe(page)
  })

  test("the request's query goes before the target's fragment, and a target with its own query keeps it", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
      values ('c', '/frag', '/new#section', 301, 'manual', ${NOW}), ('c', '/q', '/new?y=2#s', 302, 'manual', ${NOW}),
        ('c', '/odd', '/new#a?b', 307, 'manual', ${NOW})`
    const { get } = serve()
    expect((await get("http://c.com/frag?x=1")).headers.get("location")).toBe("/new?x=1#section")
    expect((await get("http://c.com/frag")).headers.get("location")).toBe("/new#section")
    expect((await get("http://c.com/q?x=1")).headers.get("location")).toBe("/new?y=2#s")
    expect((await get("http://c.com/odd?x=1")).headers.get("location")).toBe("/new?x=1#a?b")
  })

  test("a row is refused when written unless to_path is a path on this site", async () => {
    const insert = async (to: string) =>
      await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
        values ('c', ${`/from${to}`}, ${to}, 301, 'manual', ${NOW})`
    for (const to of ["//evil.test", "/\\evil.test", "https://evil.test", "evil.test", ""])
      await expect(insert(to), to).rejects.toThrow("cms_redirects.to_path must be a path on this site")
    await insert("/")
    await insert("/a//b?x=1")
    await expect(
      (async () =>
        await db.run`update cms_redirects set to_path = '//evil.test' where tenant_id = 'c' and to_path = '/'`)(),
    ).rejects.toThrow("cms_redirects.to_path must be a path on this site")
    await expect(
      (async () =>
        await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
          values ('c', '/s', '/t', 200, 'manual', ${NOW})`)(),
    ).rejects.toThrow()
  })

  test("a stored row whose target leaves the site is skipped and logged once", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    await db.exec("drop trigger cms_redirects_to_path_insert")
    try {
      await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
        values ('c', '/away', '//evil.test', 301, 'manual', ${NOW}), ('c', '/far', 'https://evil.test', 302, 'manual', ${NOW})`
    } finally {
      const dir = join(MIGRATIONS_DIR, "sqlite")
      await db.exec("drop trigger cms_redirects_to_path_update")
      await db.exec(await Bun.file(join(dir, "0005_redirect_target.sql")).text())
    }
    const { get, warnings } = serve()
    for (const path of ["/away", "/away", "/far"]) {
      const answer = await get(`http://c.com${path}`)
      expect(answer.status, path).toBe(404)
      expect(answer.headers.get("location"), path).toBeNull()
    }
    const skipped = warnings.filter((line) => line.includes("cms_redirects row"))
    expect(skipped).toHaveLength(2)
    expect(skipped[0]).toContain(
      'cms: the cms_redirects row of c from \\"/away\\" is skipped: to_path must be a path on this site, one \\"/\\" first and never \\"//\\" or a scheme (got \\"//evil.test\\")',
    )
  })

  test("the check of a row reads the target and the status", () => {
    expect(redirectRowProblem("/new", 301)).toBeUndefined()
    expect(redirectRowProblem("/new", "308")).toBeUndefined()
    expect(redirectRowProblem("/", 302)).toBeUndefined()
    for (const to of [
      "//evil.test",
      "/\\evil.test",
      "https://evil.test",
      "javascript:alert(1)",
      "",
      "/a\r\nset-cookie: x",
      null,
    ])
      expect(redirectRowProblem(to, 301), String(to)).toStartWith("to_path must be a path on this site")
    for (const status of [200, 303, 404, 999, "x"])
      expect(redirectRowProblem("/new", status)).toBe(
        `status must be 301, 302, 307 or 308 (got ${JSON.stringify(status)})`,
      )
  })
})

describe("preview links", () => {
  test("the draft shows with the link and not without, answered private, no-store with no cookie and no draft in the payload", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await entry("a", "hello", "/hello", "draft", "Draft title")
    const { get } = serve()
    const visitor = await get("http://a.com/hello")
    expect(await visitor.text()).not.toContain("Draft title")
    const link = await previewLink("/hello", { tenant: "a", collection: "posts", id: "hello" })
    const preview = await get(`http://a.com${link}`)
    const body = await preview.text()
    expect(body).toContain("<h1>Draft title</h1>")
    expect(body).toContain("<i>false</i>")
    expect(preview.headers.get("cache-control")).toBe("private, no-store")
    expect(preview.headers.getSetCookie()).toEqual([])
  })

  test("a page under an swr rule with a stored entry is neither read nor written, and the next request without the link gets the stored entry", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await entry("a", "hello", "/hello", "published", "Published title")
    const { get } = serve()
    const stored = await get("http://a.com/hello")
    expect(await stored.text()).toContain("<p>render 1</p><h1>Published title</h1>")
    await db.run`update cms_entries set status = 'draft', data = ${JSON.stringify({ title: "Edited title" })} where id = 'hello'`
    const link = await previewLink("/hello", { tenant: "a", collection: "posts", id: "hello" })
    const preview = await get(`http://a.com${link}`)
    expect(await preview.text()).toContain("<p>render 2</p><h1>Edited title</h1>")
    expect(preview.headers.get("x-hamur-cache")).toBe("BYPASS")
    expect(await (await get(`http://a.com${link}`)).text()).toContain("<p>render 3</p>")
    const after = await get("http://a.com/hello")
    expect(await after.text()).toContain("<p>render 1</p><h1>Published title</h1>")
    expect(after.headers.get("x-hamur-cache")).toBe("HIT")
  })

  test("a link to a list page shows the draft in it, and one to the page of a data entry without a path its draft", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await entry("a", "hello", "/hello", "draft", "Draft title")
    await entry("a", "pub", "/pub", "published", "Published title")
    await db.run`insert into cms_entries (tenant_id, id, collection, status, data, created_at, updated_at)
      values ('a', 'ada', 'authors', 'draft', '{"title":"Ada draft"}', ${NOW}, ${NOW})`
    const { get } = serve()
    const at = async (collection: string, id: string) => {
      const link = await previewLink("/list", { tenant: "a", collection, id })
      return (await get(`http://a.com${link}`)).text()
    }
    expect(await at("posts", "hello")).toContain("<h1>Draft title,Published title</h1>")
    expect(await at("authors", "ada")).toContain("<h1>Published title,Ada draft</h1>")
    expect(await (await get("http://a.com/list")).text()).toContain("<h1>Published title</h1>")
  })

  test("a redirect at the path of a draft sends a visitor on and leaves its preview link alone", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await entry("a", "hello", "/hello", "draft", "Draft title")
    await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, created_at)
      values ('a', '/hello', '/list', 301, ${NOW})`
    const { get } = serve()
    const visitor = await get("http://a.com/hello", { redirect: "manual" })
    expect([visitor.status, visitor.headers.get("location")]).toEqual([301, "/list"])
    const link = await previewLink("/hello", { tenant: "a", collection: "posts", id: "hello" })
    const preview = await get(`http://a.com${link}`)
    expect([preview.status, await preview.text()]).toEqual([200, expect.stringContaining("<h1>Draft title</h1>")])
  })

  test("an invalid, expired or another entry's link reads as a visitor, with no error", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await entry("a", "hello", "/hello", "draft", "Draft title")
    await entry("a", "other", "/other", "draft", "Other title")
    const { get } = serve()
    const link = await previewLink("/hello", { tenant: "a", collection: "posts", id: "hello" })
    const tampered = link.replace(/signature=./, (match) => `${match.slice(0, -1)}${match.endsWith("A") ? "B" : "A"}`)
    const renamed = link.replace("posts%2Fhello", "posts%2Fother")
    const moved = link.replace("/hello?", "/list?")
    for (const path of [tampered, renamed, moved, "/hello?expires=1&signature=x"]) {
      const answer = await get(`http://a.com${path}`)
      expect(answer.status, path).toBe(200)
      expect(await answer.text(), path).not.toMatch(/Draft title|Other title/)
    }
    setSystemTime(new Date(Date.now() + 86_401_000))
    const expired = await get(`http://a.com${link}`)
    expect([expired.status, (await expired.text()).includes("Draft title")]).toEqual([200, false])
  })

  test("tenant B's host refuses tenant A's link to the same path: B's page reads as a visitor", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await tenant("b", [{ host: "b.com", primary: true }])
    await entry("a", "hello", "/hello", "draft", "A draft")
    await entry("b", "hello", "/hello", "draft", "B draft")
    const { get } = serve()
    const link = await previewLink("/hello", { tenant: "a", collection: "posts", id: "hello" })
    expect(await (await get(`http://a.com${link}`)).text()).toContain("<h1>A draft</h1>")
    const refused = await get(`http://b.com${link}`)
    expect(refused.status).toBe(200)
    const body = await refused.text()
    expect(body).not.toContain("A draft")
    expect(body).not.toContain("B draft")
    expect(refused.headers.get("cache-control")).not.toBe("private, no-store")
  })

  test("the request and its in-process calls read that one entry's latest row, the other entries as a visitor", async () => {
    await entry("a", "café", "/café", "draft", "Opened")
    await entry("a", "other", "/other", "draft", "Other draft")
    await entry("a", "pub", "/pub", "published", "Published")
    const onTenantA = (request: Request) => {
      const event = createEvent(request)
      eventInternals(event).tenant = { tenant: "a" } as SiteConfig
      return event
    }
    const ids = async (event: HamurEvent) =>
      ((await entries.query(appGrant("posts"), { order: [["id", "ASC"]] }, event)) as Array<{ id: string }>).map(
        ({ id }) => id,
      )
    const link = await previewLink("/café/", { tenant: "a", collection: "posts", id: "café" })
    const opened = onTenantA(new Request(`http://a.com${link}`))
    expect(await ids(opened)).toEqual(["pub"])
    await readPreviewLink(opened)
    expect(await ids(opened)).toEqual(["café", "pub"])
    const inner = onTenantA(new Request("http://a.com/api/posts"))
    linkRequest(inner.request, opened)
    expect(await ids(inner)).toEqual(["café", "pub"])
    const post = onTenantA(new Request(`http://a.com${link}`, { method: "POST" }))
    await readPreviewLink(post)
    expect(await ids(post)).toEqual(["pub"])
    await db.run`update cms_entries set trashed_at = ${NOW} where id = 'café'`
    expect(await ids(opened)).toEqual(["pub"])
  })
})

describe("the CMS's outputs per tenant", () => {
  test("<path>.md, the sitemap, llms.txt, llms-full.txt and a feed answer each site's own published pages, cached per tenant", async () => {
    const settings = { feeds: [{ path: "/feed.xml", collections: ["posts"] }] }
    await tenant("a", [{ host: "a.com", primary: true }], { settings })
    await tenant("b", [{ host: "b.com", primary: true }], { settings })
    await post("a", "hello", "A says hello")
    await post("a", "only", "A alone")
    await post("b", "hello", "B says hello")
    const { get } = serve()
    const sitemapOf = async (host: string) =>
      ((await (await get(`http://${host}/_sitemap`)).json()) as { entries: Array<{ loc: string }> }).entries.map(
        ({ loc }) => loc,
      )
    for (let round = 0; round < 2; round++) {
      expect(await (await get("http://a.com/hello.md")).text()).toContain("A says hello")
      expect(await (await get("http://b.com/hello.md")).text()).toContain("B says hello")
      expect((await get("http://b.com/only.md")).status).toBe(404)
      expect((await get("http://example.com/hello.md")).status).toBe(404)
      expect(await sitemapOf("a.com")).toEqual(["/hello", "/only"])
      expect(await sitemapOf("b.com")).toEqual(["/hello"])
      expect(await sitemapOf("example.com")).toEqual([])
      for (const path of ["/llms.txt", "/llms-full.txt", "/feed.xml"]) {
        const [ofA, ofB] = [
          await (await get(`http://a.com${path}`)).text(),
          await (await get(`http://b.com${path}`)).text(),
        ]
        expect(ofA, path).toContain("A alone")
        expect(ofA, path).not.toContain("B says hello")
        expect(ofB, path).toContain("B says hello")
        expect(ofB, path).not.toMatch(/A alone|A says hello|a\.com/)
      }
      expect((await get("http://example.com/feed.xml")).status).toBe(404)
      expect(await (await get("http://example.com/llms.txt")).text()).not.toContain("hello")
    }
  })

  test("a change of the media library drops the cached <path>.md and llms-full.txt of its site, also when the read tagged nothing", async () => {
    const id = "0b6f2f5e-31a0-4d52-9d5b-1c1e6c1a0001"
    let alt = "Before"
    setDbStore(
      createEntryStore({
        database: () => db,
        media: () => ({
          baseURL: "/",
          read: async () => new Map([[id, { url: "/cat.png", alt, type: "image/png", position: "50% 50%" }]]),
        }),
      }),
    )
    try {
      await tenant("a", [{ host: "a.com", primary: true }])
      await post("a", "hello", "Hello")
      const body = ["root", {}, ["p", {}, ["img", { src: `/_hamur/cms/media/${id}`, alt: "" }]]]
      await db.run`update cms_entries set body = ${JSON.stringify(body)} where id = 'hello'`
      const { get } = serve()
      const shown = async (text: string) => {
        for (const path of ["/hello.md", "/llms-full.txt"])
          expect(await (await get(`http://a.com${path}`)).text(), path).toContain(`![${text}](/cat.png)`)
      }
      await shown("Before")
      alt = "After"
      await shown("Before")
      await revalidateTag(mediaTag("b"), { mode: "expire" })
      await shown("Before")
      await revalidateTag(mediaTag("a"), { mode: "expire" })
      await shown("After")
    } finally {
      setDbStore(createEntryStore({ database: () => db }))
    }
  })
})

describe("collections made in the admin, per tenant", () => {
  test("GET /api/_cms/<collection> and /<id> and a server query read the request's site, and another site answers 404", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await tenant("b", [{ host: "b.com", primary: true }])
    await made("a", "events", "page", "fair", "The fair")
    await made("b", "secrets", "data", "one", "Of b")
    await post("a", "hello", "A says hello")
    const { get } = serve()
    const read = async (path: string) => {
      const answer = await get(path)
      return [answer.status, await answer.json()]
    }
    const fair = {
      id: "fair",
      collection: "events",
      path: "/events/fair",
      title: "The fair",
      locale: "",
      body: ["root", {}, ["p", {}, "The fair"]],
      stem: "fair",
      extension: "",
      description: "The fair",
      seo: { title: "The fair", description: "The fair" },
      navigation: true,
      draft: false,
      excerpt: ["root", {}, ["p", {}, "The fair"]],
      headings: [],
      toc: [],
      readingTime: 1,
    }
    const no = (message: string) => [404, { message }]
    for (let round = 0; round < 2; round++) {
      expect(await read("http://a.com/api/_cms/events")).toEqual([200, [fair]])
      expect(await read("http://a.com/api/_cms/events/fair")).toEqual([200, fair])
      expect(await read("http://a.com/api/events")).toEqual([200, [{ id: "fair", title: "The fair" }]])
      expect(await read("http://a.com/api/_cms/posts/hello")).toMatchObject([200, { title: "A says hello" }])
      expect(await read("http://b.com/api/_cms/events")).toEqual(no('no collection "events" on this site'))
      expect(await read("http://b.com/api/_cms/events/fair")).toEqual(no('no collection "events" on this site'))
      expect(await read("http://a.com/api/_cms/secrets")).toEqual(no('no collection "secrets" on this site'))
      expect(await read("http://b.com/api/events")).toEqual([200, { message: 'unknown collection "events"' }])
      expect(await read("http://b.com/api/_cms/posts")).toEqual([200, []])
      expect(await read("http://b.com/api/_cms/posts/hello")).toEqual(
        no('no entry "hello" in collection "posts" on this site'),
      )
      expect(await read("http://example.com/api/_cms/events")).toEqual(no('no collection "events" on this site'))
    }
  })

  test("the query string is the one of /api/_content: where, order, limit, skip, and its 400s", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await made("a", "events", "data", "a", "One")
    for (const [id, status, hidden] of [
      ["b", "published", 0],
      ["draft", "draft", 0],
      ["hidden", "published", 1],
    ] as const)
      await db.run`insert into cms_entries (tenant_id, id, collection, status, data, published_at, hidden, created_at, updated_at)
        values ('a', ${id}, 'events', ${status}, '{"title":"Two"}', ${status === "draft" ? null : NOW}, ${hidden}, ${NOW}, ${NOW})`
    const { get } = serve()
    const ids = async (query: string) =>
      ((await (await get(`http://a.com/api/_cms/events?${query}`)).json()) as Array<{ id: string }>).map(({ id }) => id)
    expect(await ids("order=title:desc")).toEqual(["b", "a"])
    expect(await ids("where[title]=One")).toEqual(["a"])
    expect(await ids(`where[title][IN]=${encodeURIComponent('["One","Two"]')}&order=id&skip=1&limit=1`)).toEqual(["b"])
    const refused = async (query: string) => {
      const answer = await get(`http://a.com/api/_cms/events?${query}`, { headers: { accept: "application/json" } })
      return [answer.status, ((await answer.json()) as { message: string }).message]
    }
    expect(await refused("limit=x")).toEqual([400, "limit must be a non-negative integer"])
    expect(await refused("page=1")).toEqual([
      400,
      'unknown query parameter "page"; use where[field], where[field][operator], order, limit and skip',
    ])
    expect(await refused("where[status]=draft")).toEqual([
      400,
      'queryCollection("events"): "status" is not a field of the collection',
    ])
  })

  test("a page an access rule protects stays out of /api/_cms when its collection becomes data", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await made("a", "members", "page", "one", "For members")
    await made("a", "facts", "data", "open", "For all")
    const { get } = serve({
      routeRules: { "/members/**": { basicAuth: { username: "admin", password: "secret" } } },
    })
    const read = async (path: string) => (await get(`http://a.com/api/_cms/${path}`)).json()
    expect(await read("members")).toEqual([])
    const [, members] = await listCollections(db, "a")
    await updateCollection({ db, tenant: "a", user: "ada", app: ["posts"] }, members!, 1, {
      ...members!,
      type: "data",
    })
    expect(await read("members")).toEqual([])
    expect(await read("members/one")).toEqual({ message: 'no entry "one" in collection "members" on this site' })
    expect(await read("facts")).toMatchObject([{ title: "For all" }])
  })

  test("the outputs hold a site's own page collections; one that is gone is the skipped line", async () => {
    const settings = { feeds: [{ path: "/feed.xml", collections: ["events"] }] }
    await tenant("a", [{ host: "a.com", primary: true }], { settings })
    await tenant("b", [{ host: "b.com", primary: true }], { settings })
    await made("a", "events", "page", "fair", "The fair")
    await made("a", "notes", "data", "n", "A note")
    const { get, warnings } = serve()
    const missing = (tenant: string) =>
      warnings.filter((line) =>
        line.includes(
          `cms: feed /feed.xml of site ${tenant} lists collection \\"events\\", which this site does not have`,
        ),
      )
    expect(await (await get("http://a.com/feed.xml")).text()).toContain("<title>The fair</title>")
    expect(await (await get("http://a.com/events/fair.md")).text()).toContain("The fair")
    expect((await get("http://b.com/events/fair.md")).status).toBe(404)
    expect((await (await get("http://a.com/_sitemap")).json()).entries).toEqual([{ loc: "/events/fair", lastmod: NOW }])
    expect(missing("a")).toEqual([])
    expect(await (await get("http://b.com/feed.xml")).text()).not.toContain("The fair")
    expect(missing("b")).toHaveLength(1)
    await db.run`delete from cms_collections where tenant_id = 'a'`
    await revalidateTag(settingsTag("a"), { mode: "expire" })
    expect(await (await get("http://a.com/feed.xml")).text()).not.toContain("The fair")
    expect((await get("http://a.com/events/fair.md")).status).toBe(404)
    expect(missing("a")).toHaveLength(1)
  })
})

describe("a preview link of an output", () => {
  test("<path>.md, the sitemap, llms.txt, llms-full.txt and a feed show no draft, in the request context too", async () => {
    await tenant("a", [{ host: "a.com", primary: true }], {
      settings: { feeds: [{ path: "/feed.xml", collections: ["posts"] }] },
    })
    await post("a", "open", "Open words")
    await post("a", "secret", "Secret words")
    await db.run`update cms_entries set status = 'draft', published_at = null where id = 'secret'`
    const { get } = serve()
    const linked = async (path: string) =>
      get(`http://a.com${await previewLink(path, { tenant: "a", collection: "posts", id: "secret" })}`)
    expect(await (await linked("/list")).text()).toContain("Secret words")
    for (const path of ["/open.md", "/_sitemap", "/llms.txt", "/llms-full.txt", "/feed.xml"]) {
      const answer = await linked(path)
      expect([path, answer.status]).toEqual([path, 200])
      const text = await answer.text()
      expect(text, path).toMatch(/open/i)
      expect(text, path).not.toMatch(/Secret|\/secret/)
    }
    expect((await linked("/secret.md")).status).toBe(404)
  })
})

describe("a tenant made by signup, outside a request", () => {
  test("siteOfTenant reads it in an instance that served no request of it, as a task or a queued mail does", async () => {
    serve()
    await tenant("c", [{ host: "c.sites.example.com", primary: true }, { host: "c.com" }])
    expect(await siteOfTenant("c")).toMatchObject({ url: "https://c.sites.example.com", name: "C", tenant: "c" })
    expect(await siteOfTenant("nobody")).toBeUndefined()
  })
})

describe("sessions per tenant", () => {
  test("a session cookie of A sent to B is a signed-out request that keeps the cookie", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await tenant("b", [{ host: "b.com", primary: true }])
    const { get } = serve()
    const cookie = cookieOf(await get("http://a.com/login"))
    const other = await get("http://b.com/me", { headers: { cookie, accept: "application/json" } })
    expect([other.status, other.headers.getSetCookie()]).toEqual([200, []])
    const guest = (await other.json()) as { id: string }
    expect(guest).toEqual({ id: expect.any(String) })
    const own = await get("http://a.com/me", { headers: { cookie, accept: "application/json" } })
    expect(own.status).toBe(200)
    const session = (await own.json()) as { id: string }
    expect(session).toMatchObject({ user: { id: "u1" } })
    expect(guest.id).not.toBe(session.id)
  })

  test.each([["a cookie"], ["the session store"]])(
    "an idle session of A in %s is renewed on A alone: B answers no cookie to a read or a logout",
    async (kept) => {
      sessionOptions.idleTimeout = 1000
      if (kept === "the session store") sessionOptions.storage = "session"
      await tenant("a", [{ host: "a.com", primary: true }])
      await tenant("b", [{ host: "b.com", primary: true }])
      const { get } = serve()
      const start = Date.now()
      setSystemTime(new Date(start))
      const cookie = cookieOf(await get("http://a.com/login"))
      const json = { headers: { cookie, accept: "application/json" } }
      setSystemTime(new Date(start + 600_000))
      for (const path of ["/me", "/logout"]) {
        const other = await get(`http://b.com${path}`, json)
        expect([other.status, other.headers.getSetCookie()]).toEqual([200, []])
      }
      const own = await get("http://a.com/me", json)
      expect(own.headers.getSetCookie()).toHaveLength(1)
      expect(await own.json()).toMatchObject({ user: { id: "u1" } })
      setSystemTime(new Date(start + 1_500_000))
      const later = await get("http://a.com/me", { headers: { ...json.headers, cookie: cookieOf(own) } })
      expect(await later.json()).toMatchObject({ user: { id: "u1" } })
    },
  )

  test("a session written before the app had tenants is the base site's: read there, signed out on a tenant", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    const { get } = serve()
    const cookie = cookieOf(await get("http://example.com/legacy"))
    const json = { headers: { cookie, accept: "application/json" } }
    const base = await get("http://example.com/me", json)
    expect(base.status).toBe(200)
    expect(base.headers.getSetCookie()).toEqual([])
    expect(await base.json()).toMatchObject({ user: { id: "u0" } })
    const other = await get("http://a.com/me", json)
    expect([other.status, other.headers.getSetCookie()]).toEqual([200, []])
    expect(await other.json()).toEqual({ id: expect.any(String) })
    expect(await (await get("http://example.com/me", json)).json()).toMatchObject({ user: { id: "u0" } })
  })
})

describe("the write API per tenant", () => {
  test("a session and a token of A read and change A's entries alone, and are the 401 on B, where the user is a member too", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await tenant("b", [{ host: "b.com", primary: true }])
    await db.exec("delete from cms_memberships")
    await db.exec(
      "create table if not exists access_tokens (id text primary key, user_id text, name text, token_hash text, scopes text, expires_at text, last_used_at text, created_at text, tenant_id text)",
    )
    await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at)
      values ('a', 'u1', 'admin', ${NOW}), ('b', 'u1', 'admin', ${NOW})`
    await entry("a", "mine", "/mine", "draft", "Of a")
    await entry("b", "theirs", "/theirs", "draft", "Of b")
    await useCmsPolicies({ database: () => db, user: requestUser, tenant: (event) => useSiteConfig(event).tenant })
    const { get } = serve()
    const cookie = cookieOf(await get("http://a.com/login"))
    const { token } = (await (await get("http://a.com/token", { headers: { cookie } })).json()) as { token: string }
    const rows = () => db.sql`select tenant_id, id, version from cms_entries order by tenant_id, id`
    const before = await rows()
    for (const [message, headers] of [
      ["Unauthorized", { cookie }],
      ["This token is not valid for this site", { authorization: `Bearer ${token}` }],
    ] as const) {
      const ask = async (url: string, method = "GET", json?: unknown) => {
        const answer = await get(url, {
          method,
          headers: { ...headers, accept: "application/json", ...(json ? { "content-type": "application/json" } : {}) },
          ...(json ? { body: JSON.stringify(json) } : {}),
        })
        return [answer.status, await answer.json()]
      }
      const refused = [401, { message }]
      const save = { version: 1, data: { title: "Taken" } }
      expect(await ask("http://a.com/api/_cms/posts?drafts=1")).toMatchObject([
        200,
        [{ entry: { id: "mine" }, version: 1 }],
      ])
      expect((await ask("http://a.com/api/_cms/posts/theirs?drafts=1"))[0]).toBe(404)
      expect((await ask("http://a.com/api/_cms/posts/theirs", "PATCH", save))[0]).toBe(404)
      expect((await ask("http://a.com/api/_cms/posts/theirs/publish", "POST", save))[0]).toBe(404)
      expect((await ask("http://a.com/api/_cms/posts/theirs", "DELETE", save))[0]).toBe(404)
      expect(await ask("http://b.com/api/_cms/posts?drafts=1")).toEqual(refused)
      expect(await ask("http://b.com/api/_cms/posts/theirs?drafts=1")).toEqual(refused)
      expect(await ask("http://b.com/api/_cms/posts", "POST", { data: {} })).toEqual(refused)
      expect(await ask("http://b.com/api/_cms/posts/theirs", "PATCH", save)).toEqual(refused)
      expect(await ask("http://b.com/api/_cms/posts/theirs/publish", "POST", save)).toEqual(refused)
      expect(await ask("http://b.com/api/_cms/posts/theirs/unpublish", "POST", save)).toEqual(refused)
      expect(await ask("http://b.com/api/_cms/posts/theirs", "DELETE", save)).toEqual(refused)
    }
    expect(await rows()).toEqual(before)
  })
})

describe("the handoff", () => {
  test("the base host's link signs the user in on the tenant's host once, with a token of 60 seconds", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve()
    const base = cookieOf(await get("http://example.com/login"))
    const { url } = (await (await get("http://example.com/go?to=c", { headers: { cookie: base } })).json()) as {
      url: string
    }
    const link = new URL(url)
    expect(link.origin + link.pathname).toBe("https://c.com/admin/handoff")
    const opened = await get(`http://c.com/admin/handoff${link.search}`, { headers: { referer: REFERER } })
    expect(opened.status).toBe(303)
    expect(opened.headers.get("location")).toBe("/admin")
    const cookie = cookieOf(opened)
    expect(
      await (await get("http://c.com/me", { headers: { cookie, accept: "application/json" } })).json(),
    ).toMatchObject({
      user: { id: "u1" },
    })
    const again = await get(`http://c.com/admin/handoff${link.search}`, { headers: { accept: "application/json" } })
    expect(again.status).toBe(400)
    expect(await again.json()).toMatchObject({ message: USED })
  })

  test("an expired token, a token of another tenant and no token answer the same 400", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    await tenant("d", [{ host: "d.com", primary: true }])
    const { get } = serve()
    const base = cookieOf(await get("http://example.com/login"))
    const linkTo = async (to: string) =>
      new URL(
        ((await (await get(`http://example.com/go?to=${to}`, { headers: { cookie: base } })).json()) as { url: string })
          .url,
      ).search
    const json = { headers: { accept: "application/json" } }
    const other = await get(`http://d.com/admin/handoff${await linkTo("c")}`, json)
    expect(other.status).toBe(400)
    expect(await other.json()).toMatchObject({ message: USED })
    const none = await get("http://c.com/admin/handoff", json)
    expect(none.status).toBe(400)
    expect(await none.json()).toMatchObject({ message: USED })
    const start = Date.now()
    const [kept, late] = [await linkTo("c"), await linkTo("c")]
    setSystemTime(new Date(start + 59_000))
    expect((await get(`http://c.com/admin/handoff${kept}`, { headers: { referer: REFERER } })).status).toBe(303)
    setSystemTime(new Date(start + 61_000))
    const expired = await get(`http://c.com/admin/handoff${late}`, json)
    expect(expired.status).toBe(400)
    expect(await expired.json()).toMatchObject({ message: USED })
  })

  test("a session of another tenant or from before tenants is replaced, and the link signs in", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve()
    const base = cookieOf(await get("http://example.com/login"))
    const stale = [cookieOf(await get("http://a.com/login")), cookieOf(await get("http://example.com/legacy"))]
    for (const cookie of stale) {
      const { url } = (await (await get("http://example.com/go?to=c", { headers: { cookie: base } })).json()) as {
        url: string
      }
      const opened = await get(`http://c.com/admin/handoff${new URL(url).search}`, {
        headers: { cookie, referer: REFERER },
      })
      expect(opened.status).toBe(303)
      const own = opened.headers.getSetCookie().map((line) => line.split(";")[0]!)
      expect(own).toHaveLength(1)
      const me = await get("http://c.com/me", { headers: { cookie: own[0]!, accept: "application/json" } })
      expect(me.status).toBe(200)
      expect(await me.json()).toMatchObject({ user: { id: "u1" } })
    }
  })

  test("a link is made on the base host only, from its session, and never to the base site", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve()
    const own = cookieOf(await get("http://a.com/login"))
    for (const cookie of [own, ""])
      for (const to of ["c", "a", "base", "gone"]) {
        const refused = await get(`http://a.com/go?to=${to}`, { headers: { cookie, accept: "application/json" } })
        expect([to, refused.status]).toEqual([to, 403])
        expect(await refused.json()).toMatchObject({
          message: "A link that opens a site's admin is made on the base host only",
        })
      }
    const base = cookieOf(await get("http://example.com/login"))
    for (const to of ["base", "gone"])
      expect([to, (await get(`http://example.com/go?to=${to}`, { headers: { cookie: base } })).status]).toEqual([
        to,
        404,
      ])
    expect((await get("http://example.com/go?to=c")).status).toBe(401)
    expect((await get("http://example.com/go?to=c", { headers: { cookie: own } })).status).toBe(401)
  })

  test("a link no page of the base host opened is a 403, is spent, and leaves the visitor's session as it is", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve()
    const base = cookieOf(await get("http://example.com/login"))
    const visitor = cookieOf(await get("http://c.com/login"))
    const referers = [
      undefined,
      "https://c.com/",
      "https://evil.test/",
      "https://example.com.evil.test/",
      "example.com",
    ]
    for (const referer of [...referers, "https://example.com:8443/"]) {
      const { url } = (await (await get("http://example.com/go?to=c", { headers: { cookie: base } })).json()) as {
        url: string
      }
      const open = (from?: string) =>
        get(`http://c.com/admin/handoff${new URL(url).search}`, {
          headers: { cookie: visitor, accept: "application/json", ...(from === undefined ? {} : { referer: from }) },
        })
      const refused = await open(referer)
      expect([referer, refused.status, refused.headers.getSetCookie()]).toEqual([referer, 403, []])
      expect(await refused.json()).toMatchObject({ message: FOREIGN })
      expect((await open(REFERER)).status).toBe(400)
    }
    expect((await get("http://c.com/me", { headers: { cookie: visitor } })).status).toBe(200)
  })

  test("a default port in the base host's Host header is no other host, and any other port is", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    for (const origin of ["https://example.com", undefined]) {
      const { get } = serve(origin === undefined ? {} : { origin })
      const cookie = cookieOf(await get("http://example.com/login"))
      for (const [host, referer, status] of [
        ["example.com:443", "https://example.com/", 303],
        ["example.com:80", "http://example.com/", 303],
        ["example.com:8443", "https://example.com:8443/", 303],
        ["example.com:8443", "https://example.com/", 403],
        ["example.com:443", "http://example.com/", 403],
        ["example.com", "https://example.com:8443/", 403],
        ["example.com", "file://example.com/", 403],
      ] as const) {
        const { url } = (await (await get(`http://${host}/go?to=c`, { headers: { cookie } })).json()) as { url: string }
        const opened = await get(`http://c.com/admin/handoff${new URL(url).search}`, { headers: { referer } })
        expect([origin, host, referer, opened.status]).toEqual([origin, host, referer, status])
      }
    }
  })

  test("a suspended site's link still opens its admin, and a site that is not active yet has none", async () => {
    await tenant("c", [{ host: "c.com", primary: true }], { status: "suspended" })
    await tenant("d", [{ host: "d.com", primary: true }], { status: "provisioning" })
    const { get } = serve()
    const cookie = cookieOf(await get("http://example.com/login"))
    const made = await get("http://example.com/go?to=c", { headers: { cookie } })
    const { url } = (await made.json()) as { url: string }
    const opened = await get(`http://c.com/admin/handoff${new URL(url).search}`, { headers: { referer: REFERER } })
    expect([opened.status, opened.headers.get("location")]).toEqual([303, "/admin"])
    expect((await get("http://example.com/go?to=d", { headers: { cookie } })).status).toBe(404)
  })

  test("a token of another purpose answers the same 400", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve()
    await get("http://example.com/")
    const event = { request: new Request("http://example.com/") } as HamurEvent
    const token = await createAuthToken(event, { purpose: "magic-link", data: { tenant: "c", user: { id: "u1" } } })
    expect(HANDOFF).toBe("cms-handoff")
    const answer = await get(`http://c.com/admin/handoff?token=${encodeURIComponent(token)}`, {
      headers: { accept: "application/json" },
    })
    expect(answer.status).toBe(400)
    expect(await answer.json()).toMatchObject({ message: USED })
  })
})

describe("signup on the base host", () => {
  const signUp = (get: ReturnType<typeof serve>["get"], cookie: string, slug: string, host = "example.com") =>
    get(`http://${host}/admin/api/signup`, {
      method: "POST",
      headers: { cookie, "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify({ name: "C", slug }),
    })

  test("the link it answers signs the owner in on the new host once, and on no other", async () => {
    await tenant("d", [{ host: "d.com", primary: true }])
    const { get } = serve()
    const base = cookieOf(await get("http://example.com/login"))
    const made = await signUp(get, base, "c")
    expect(made.status).toBe(201)
    const { tenant: id, url } = (await made.json()) as { tenant: string; url: string }
    const link = new URL(url)
    expect([id, link.origin + link.pathname]).toEqual(["c", "https://c.sites.example.com/admin/handoff"])
    const open = (host: string, search = link.search) =>
      get(`http://${host}/admin/handoff${search}`, { headers: { referer: REFERER } })
    const opened = await open("c.sites.example.com")
    expect([opened.status, opened.headers.get("location")]).toEqual([303, "/admin"])
    const me = await get("http://c.sites.example.com/me", { headers: { cookie: cookieOf(opened) } })
    expect(await me.json()).toMatchObject({ user: { id: "u1" } })
    expect((await open("c.sites.example.com")).status).toBe(400)
    const other = (await (await signUp(get, base, "e")).json()) as { url: string }
    expect((await open("d.com", new URL(other.url).search)).status).toBe(400)
  })

  test("a host asked before its signup answers the site once the miss window is over", async () => {
    const started = new Date()
    setSystemTime(started)
    const { get } = serve({ tenantSource: source({ gate: createGate({ baseURL: "/", adminPath: "/admin" }) }) })
    const { get: elsewhere } = serve()
    const home = async () => (await get("http://c.sites.example.com/")).status
    expect(await home()).toBe(404)
    expect((await signUp(elsewhere, cookieOf(await elsewhere("http://example.com/login")), "c")).status).toBe(201)
    expect(await home()).toBe(404)
    setSystemTime(new Date(started.getTime() + 5_001))
    expect(await home()).toBe(200)
  })

  test("a host of the base site or of site.tenants and an id of site.tenants are reserved", async () => {
    const { get } = serve({
      origin: "https://app.sites.example.com",
      tenants: [{ id: "shop", hosts: ["store.sites.example.com"], url: "https://store.sites.example.com" }],
    })
    const cookie = cookieOf(await get("http://example.com/login"))
    for (const slug of ["app", "shop", "store"]) {
      const answer = await signUp(get, cookie, slug)
      expect([answer.status, await answer.json()]).toEqual([
        422,
        { message: `${slug} is reserved; choose another address` },
      ])
    }
    expect(await db.sql`select id from cms_tenants`).toEqual([])
  })

  test("a visitor without a session is the 401, and a site's own host signs nobody up", async () => {
    await tenant("d", [{ host: "d.com", primary: true }])
    const { get } = serve()
    expect((await signUp(get, "", "c")).status).toBe(401)
    expect((await signUp(get, cookieOf(await get("http://d.com/login")), "c", "d.com")).status).toBe(403)
    expect(await db.sql`select id from cms_tenants`).toEqual([{ id: "d" }])
  })
})

describe("a cached answer of a site whose primary domain or name changes", () => {
  test("a page has the new canonical on every host at once, though its entry is still fresh", async () => {
    await tenant("c", [{ host: "c.sites.example.com", primary: true }, { host: "shop.com" }])
    await entry("c", "hello", "/hello", "published", "Hello")
    const { get } = serve({ routeRules: { "/hello": { isr: true } } })
    const canonical = async (host: string) =>
      /<link rel="canonical" href="([^"]*)"/.exec(await (await get(`http://${host}/hello`)).text())?.[1]
    const hosts = ["c.sites.example.com", "shop.com"]
    for (const host of hosts) expect(await canonical(host)).toBe("https://c.sites.example.com/hello")
    await makePrimary(createEvent(new Request("http://shop.com/")), db, adminDeps.tenancy!, "c", "u1", "shop.com")
    for (const host of hosts) expect(await canonical(host)).toBe("https://shop.com/hello")
  })

  test("llms.txt and a feed have the new name", async () => {
    await tenant("c", [{ host: "c.sites.example.com", primary: true }], {
      settings: { feeds: [{ path: "/feed.xml", collections: ["posts"] }] },
    })
    await entry("c", "hello", "/hello", "published", "Hello")
    const { get } = serve()
    const heads = async () => [
      (await (await get("http://c.sites.example.com/llms.txt")).text()).split("\n")[0],
      /<title>([^<]*)</.exec(await (await get("http://c.sites.example.com/feed.xml")).text())?.[1],
    ]
    expect(await heads()).toEqual(["# C", "C"])
    await db.run`update cms_tenants set name = 'New' where id = 'c'`
    expect(await heads()).toEqual(["# New", "New"])
  })
})

describe("a domain that changes hands", () => {
  test("serves its new site, and the old one answers with its own address, on the next request of the instance that checked", async () => {
    await useCmsPolicies({
      database: () => db,
      user: adminDeps.user,
      tenant: adminDeps.tenant,
      files: { collections: [], files: async () => [] },
    })
    adminDeps.tenancy!.dnsResolver = "https://dns.test/"
    adminDeps.fetch = async () =>
      Response.json({ Status: 0, Answer: [{ name: "_hamur.shop.com.", type: 16, data: '"hamur-verify=new"' }] })
    try {
      await tenant("a", [{ host: "a.sites.example.com" }, { host: "shop.com", primary: true }])
      await tenant("b", [{ host: "b.sites.example.com", primary: true }])
      await db.run`insert into cms_domains (host, tenant_id, verify_token, is_primary) values ('shop.com', 'b', 'new', 0)`
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('b', 'u1', 'admin', ${NOW})`
      for (const id of ["a", "b"]) await entry(id, "hello", "/hello", "published", `Site ${id}`)
      const { get } = serve({ tenantSource: source({ gate: createGate({ baseURL: "/", adminPath: "/admin" }) }) })
      const title = async () => (await (await get("http://shop.com/hello")).text()).match(/<h1>(.*)<\/h1>/)?.[1]
      expect(await title()).toBe("Site a")
      expect((await siteOfTenant("a"))?.url).toBe("https://shop.com")
      const cookie = cookieOf(await get("http://b.sites.example.com/login"))
      const checked = await get("http://b.sites.example.com/admin/api/domains/shop.com/check", {
        method: "POST",
        headers: { cookie, "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: "{}",
      })
      expect([checked.status, await checked.json()]).toMatchObject([200, { host: "shop.com", verified: true }])
      expect(await title()).toBe("Site b")
      expect((await siteOfTenant("a"))?.url).toBe("https://a.sites.example.com")
    } finally {
      delete adminDeps.tenancy!.dnsResolver
      delete adminDeps.fetch
      setAuthz(undefined)
    }
  })
})

describe("GET /_hamur/cms/domains/check", () => {
  const ask = async (get: ReturnType<typeof serve>["get"], query: string, init?: RequestInit) => {
    const answer = await get(`http://127.0.0.1:3000${DOMAIN_CHECK}${query}`, init)
    expect([await answer.text(), answer.headers.get("cache-control")]).toEqual(["", "no-store"])
    return answer.status
  }

  test("200 for a verified domain of a site, else 404, with no body, asked on any host", async () => {
    await tenant("c", [
      { host: "c.sites.example.com", primary: true },
      { host: "shop.com" },
      { host: "xn--mnchen-3ya.de" },
      { host: "c.sites.corp.internal" },
      { host: "later.com", verified: false },
    ])
    await tenant("s", [{ host: "s.com", primary: true }], { status: "suspended" })
    await tenant("p", [{ host: "p.com", primary: true }], { status: "provisioning" })
    const { get } = serve()
    for (const host of [
      "c.sites.example.com",
      "shop.com",
      "SHOP.com.",
      "xn--mnchen-3ya.de",
      "m\u00fcnchen.de",
      "s.com",
      "c.sites.corp.internal",
    ])
      expect([host, await ask(get, `?domain=${encodeURIComponent(host)}`)]).toEqual([host, 200])
    for (const host of [
      "later.com",
      "p.com",
      "nobody.com",
      "a.shop.com",
      "example.com",
      "shop.com:443",
      "shop.com/x",
      "*.com",
      "127.0.0.1",
      "%",
      "",
    ])
      expect([host, await ask(get, `?domain=${encodeURIComponent(host)}`)]).toEqual([host, 404])
    expect(await ask(get, "")).toBe(404)
    expect(await ask(get, "?domain=shop.com", { method: "POST" })).toBe(404)
    expect((await get(`http://c.sites.example.com${DOMAIN_CHECK}?domain=shop.com`)).status).toBe(200)
    expect((await get("http://127.0.0.1:3000/")).status).toBe(404)
  })

  test("a host asked again within the source's times reads no row again, and one removed is 404 after maxAge", async () => {
    await tenant("c", [{ host: "c.sites.example.com", primary: true }, { host: "shop.com" }])
    const started = new Date()
    setSystemTime(started)
    const lookups: string[] = []
    const { lookup, ...rest } = createCmsTenantSource({ database: () => db })
    const { get } = serve({
      tenantSource: {
        ...rest,
        lookup: (host) => (lookups.push(host), lookup(host)),
        gate: createGate({ baseURL: "/", adminPath: "/admin" }),
      },
    })
    const answers = await Promise.all([1, 2, 3].map(() => ask(get, "?domain=shop.com")))
    expect(answers).toEqual([200, 200, 200])
    for (let at = 0; at < 3; at++) expect(await ask(get, "?domain=nobody.com")).toBe(404)
    expect(lookups.filter((host) => host !== "127.0.0.1").sort()).toEqual(["nobody.com", "shop.com"])
    await db.run`delete from cms_domains where host = 'shop.com'`
    setSystemTime(new Date(started.getTime() + 30_001))
    expect(await ask(get, "?domain=shop.com")).toBe(404)
    expect((await get("http://shop.com/")).status).toBe(404)
  })

  test("a lookup that fails is 404 and is logged, without its reason in the answer", async () => {
    const { get, warnings } = serve({
      tenantSource: {
        lookup: async (host) => {
          if (host === "shop.com") throw new Error("the database is away")
          return undefined
        },
        gate: createGate({ baseURL: "/", adminPath: "/admin" }),
      },
    })
    expect(await ask(get, "?domain=shop.com")).toBe(404)
    expect(warnings.some((line) => line.includes("the database is away"))).toBe(true)
  })
})

describe("keys of a tenant", () => {
  test("blob paths start with the tenant, each part encoded", () => {
    expect(tenantBlobPath("a", "media", "m1")).toBe("a/media/m1")
    expect(tenantBlobPath("a", "exports", "2026-12-18.tar.gz")).toBe("a/exports/2026-12-18.tar.gz")
    expect(tenantBlobPath("a", "../b", "x")).toBe("a/..%2Fb/x")
  })

  test("topics are cms:<tenant>:…, as the cache tags", () => {
    expect(tenantTopic("a", "presence", "posts/1")).toBe("cms:a:presence:posts%2F1")
    expect(tenantTopic("b", "presence", "posts/1")).not.toBe(tenantTopic("a", "presence", "posts/1"))
  })

  test("the mail sender is the tenant's settings.mailFrom, else the app's", async () => {
    await tenant("a", [{ host: "a.com", primary: true }], { settings: { mailFrom: "Site A <a@a.com>" } })
    await tenant("b", [{ host: "b.com", primary: true }])
    expect(await tenantMailFrom(db, "a")).toBe("Site A <a@a.com>")
    expect(await tenantMailFrom(db, "b")).toBeUndefined()
    expect(await tenantMailFrom(db, "nobody")).toBeUndefined()
  })
})
