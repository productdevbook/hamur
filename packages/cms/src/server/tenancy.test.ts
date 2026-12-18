import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, setSystemTime, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createAppHandler } from "../../../hamur/src/runtime/handler.ts"
import { siteBase } from "../../../hamur/src/shared/site.ts"
import { setTenantResolver, siteOfTenant } from "../../../hamur/src/server/tenant-source.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { mockAuthTemplates } from "../../../auth/test/oauth.ts"
import { defineMiddleware, type HamurEvent, type TenantSource } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { tenantBlobPath, tenantMailFrom, tenantRateKey, tenantTopic } from "./keys.ts"
import { createRequestStep, SUSPENDED, UNOWNED } from "./request.ts"
import { createCmsTenantSource } from "./tenants.ts"

mockAuthTemplates()
mock.module("#hamur/auth/options", () => ({ session: {} }))
mock.module("#hamur/auth/single-use", () => ({ singleUse: { preset: "bun" } }))
mock.module("#hamur/auth/access-tokens", () => ({ accessTokens: undefined }))
mock.module("#hamur/auth/atproto", () => ({ routes: [], hostFetch: undefined }))
mock.module("#hamur/auth/email", () => ({ email: undefined, siteUrl: null, templates: [], loadMail: undefined }))
mock.module("#hamur/auth/webauthn", () => ({ webauthn: { used: false, listedHosts: false } }))
const { answerHandoff, handoffURL, HANDOFF } = await import("./handoff.ts")
const { createAuthToken, getUserSession, replaceUserSession } = await import("@hamur/auth/server")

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
})
afterAll(async () => {
  if (before === undefined) delete process.env.HAMUR_KEY
  else process.env.HAMUR_KEY = before
  await db.close()
})
beforeEach(async () => {
  mountStorage("session", memoryDriver())
  for (const table of ["cms_tenants", "cms_domains", "cms_redirects"]) await db.exec(`delete from ${table}`)
})
afterEach(async () => {
  setSystemTime()
  setTenantResolver(undefined)
  await unmountStorage("session")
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

const handoffStep = defineMiddleware(({ event }) =>
  event.request.method === "GET" ? answerHandoff(event, "/admin") : undefined,
)

/** An app handler with the CMS's source and request list, the page `/` cached a minute, and test steps for the session. */
function serve(options: { tenancy?: boolean; origin?: string; tenantSource?: TenantSource } = {}) {
  let renders = 0
  const step = createRequestStep({
    database: () => db,
    tenancy: options.tenancy ?? true,
    baseURL: "/",
    adminPath: "/admin",
  })
  const handler = createAppHandler({
    routes: [{ name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }],
    adapter: { render: async () => ({ body: `<p>render ${++renders}</p>` }) },
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase({ url: "https://example.com", name: "Example" }, "production"),
    siteEnv: {},
    tenantSource: options.tenantSource ?? source({ maxAge: 0, missMaxAge: 0 }),
    routeRules: { "/": { cache: { maxAge: 60 } } },
    server: { logLevel: "silent" },
    ...(options.origin ? { origin: options.origin } : {}),
    serverRoot: [
      {
        door: ".hamur/cms/server/door.ts",
        kind: "module",
        server: {
          middleware: [
            defineMiddleware(({ event }) => step(event)),
            { route: "/admin/handoff", handler: handoffStep },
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
          ],
        },
      },
    ],
  } as unknown as Parameters<typeof createAppHandler>[0])
  const get = (url: string, init: RequestInit = {}) =>
    handler.fetch(new Request(url, { ...init, headers: { accept: "text/html", ...init.headers } }))
  return { get }
}

const cookieOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .join("; ")

describe("the CMS's request step", () => {
  test("a suspended tenant's site answers 503 before the cache, its admin aside", async () => {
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
    expect((await get("http://c.com/admin")).status).not.toBe(503)
    expect((await get("http://c.com/admin/x")).status).not.toBe(503)
    expect((await get("http://example.com/")).status).toBe(200)
  })

  test("a cms_redirects row of the path answers its status to to_path with the query, never cached; other methods pass", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
      values ('c', '/old', '/new', 301, 'slug', ${NOW}), ('base', '/moved', '/', 308, 'manual', ${NOW})`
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

  test("with cms.tenancy a host that is neither a tenant's nor the base site's answers 404 word for word", async () => {
    await tenant("c", [{ host: "c.com", primary: true }])
    const { get } = serve({ origin: "https://public.test" })
    const unowned = await get("http://nobody.test/")
    expect(unowned.status).toBe(404)
    expect(await unowned.text()).toBe(UNOWNED)
    expect((await get("http://nobody.test/admin")).status).toBe(404)
    expect((await get("http://example.com/")).status).toBe(200)
    expect((await get("http://public.test/")).status).toBe(200)
    expect((await get("http://c.com/")).status).toBe(200)
  })

  test("without cms.tenancy a host nobody owns gets the base site", async () => {
    const { get } = serve({ tenancy: false })
    expect((await get("http://nobody.test/")).status).toBe(200)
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
  test("a session cookie of A sent to B is the 401 and a set-cookie that clears it", async () => {
    await tenant("a", [{ host: "a.com", primary: true }])
    await tenant("b", [{ host: "b.com", primary: true }])
    const { get } = serve()
    const cookie = cookieOf(await get("http://a.com/login"))
    const refused = await get("http://b.com/me", { headers: { cookie, accept: "application/json" } })
    expect(refused.status).toBe(401)
    expect(await refused.json()).toMatchObject({ message: "This session is not valid for this site" })
    const [cleared] = refused.headers.getSetCookie()
    expect(cleared).toStartWith(`${cookie.split("=")[0]}=;`)
    expect(cleared).toContain("Max-Age=0")
    const own = await get("http://a.com/me", { headers: { cookie, accept: "application/json" } })
    expect(own.status).toBe(200)
    expect(await own.json()).toMatchObject({ user: { id: "u1" } })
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
    const opened = await get(`http://c.com/admin/handoff${link.search}`)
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
    expect((await get(`http://c.com/admin/handoff${kept}`)).status).toBe(303)
    setSystemTime(new Date(start + 61_000))
    const expired = await get(`http://c.com/admin/handoff${late}`, json)
    expect(expired.status).toBe(400)
    expect(await expired.json()).toMatchObject({ message: USED })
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

  test("rate-limit keys start with <tenant>:", () => {
    expect(tenantRateKey("a", "ip:1.2.3.4")).toBe("a:ip:1.2.3.4")
  })

  test("the mail sender is the tenant's settings.mailFrom, else the app's", async () => {
    await tenant("a", [{ host: "a.com", primary: true }], { settings: { mailFrom: "Site A <a@a.com>" } })
    await tenant("b", [{ host: "b.com", primary: true }])
    expect(await tenantMailFrom(db, "a")).toBe("Site A <a@a.com>")
    expect(await tenantMailFrom(db, "b")).toBeUndefined()
    expect(await tenantMailFrom(db, "nobody")).toBeUndefined()
  })
})
