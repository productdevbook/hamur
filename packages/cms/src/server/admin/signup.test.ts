import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { cachedHandler, setCdnPurge, type CdnPurgeState } from "../../../../hamur/src/server/cache.ts"
import { configureAppKey } from "../../../../hamur/src/server/crypto/app-key.ts"
import { createEvent, eventInternals, setServerLogger } from "../../../../hamur/src/server/event.ts"
import { runHandler } from "../../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../../hamur/src/server/storage/drivers/memory.ts"
import { createConsoleSink, createLogger } from "../../../../hamur/src/log/index.ts"
import { mountStorage, unmountStorage, useStorage } from "../../../../hamur/src/server/storage/index.ts"
import { createTenantResolver, setTenantResolver } from "../../../../hamur/src/server/tenant-source.ts"
import { resolveSite, siteBase, type SiteConfig } from "../../../../hamur/src/shared/site.ts"
import openBunSql from "../../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import { migrate, migrationStatus } from "../../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../../db/src/types.ts"
import type { HamurEvent, StandardSchemaV1 } from "hamur/server"
import { MIGRATIONS_DIR } from "../../build/migrations.ts"
import { createCmsTenantSource, createTenantReader, finishSignups, settingsOf } from "../tenants.ts"
import { setAuthz } from "../../../../hamur/src/server/authz/define.ts"
import { useCmsPolicies } from "../../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../../tests/utils/own-database.ts"
import { notePurge, purgeAgain, purgeSite } from "../cdn.ts"
import { runDue } from "../publish.ts"
import { createSiteDatabases, type SiteDatabases } from "../databases.ts"
import { fileExists, removeFile } from "../../site-file.ts"
import { answerAdminApi } from "./api.ts"
import { NO_RESOLVER, type AdminDomain } from "./domains.ts"
import { changeTenant } from "./platform.ts"
import { answerAdminPage } from "./shell.ts"
import { finishSignup } from "./signup.ts"
import type { AdminDeps } from "./types.ts"

const RESOLVER = "https://dns.test/query?ct=json"
const titled: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof (value as { title?: unknown }).title === "string" ? { value } : { issues: [{ message: "Required" }] },
  },
}

let db: Database
/** The TXT records of the fake resolver by name, each as `application/dns-json` gives its data; a `Response` answers as it is. */
let records: Record<string, string[] | Response> = {}
let asked: string[] = []
/** Answers of the resolver beside the records asked for, such as those of a name that is an alias. */
let more: Array<{ name: string; type: number; data: string }> = []

const deps: AdminDeps = {
  admin: {
    path: "/admin",
    baseURL: "/",
    trailingSlash: "ignore",
    assets: { styles: [] },
    collections: [
      { name: "authors", type: "data", schema: {} },
      { name: "docs", type: "page", schema: {} },
      { name: "posts", type: "page", schema: {} },
    ],
  },
  schemas: { posts: titled },
  mixed: { collections: ["docs"], files: async () => [], maxRows: 10 },
  appCollections: ["authors", "docs", "posts"],
  db: () => db,
  user: async (event) => event.request.headers.get("x-user") ?? undefined,
  tenant: (event) => event.request.headers.get("x-tenant") ?? "base",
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
    dnsResolver: RESOLVER,
  },
  handoff: async (_event, tenant) => `https://${tenant}.sites.example.com/admin/handoff?token=t`,
  fetch: async (url) => {
    asked.push(url)
    const name = new URL(url).searchParams.get("name")!
    const found = records[name]
    if (found instanceof Response) return found.clone()
    const answers = (found ?? []).map((data) => ({ name: `${name}.`, type: 16, data }))
    return Response.json({ Status: found ? 0 : 3, Answer: [...answers, ...more] })
  },
}

const silent = { dev: false, warn: () => {} }
beforeAll(async () => {
  configureAppKey(btoa("k".repeat(32)), silent)
  await useCmsPolicies({
    database: () => db,
    user: deps.user,
    tenant: deps.tenant,
    files: { collections: [], files: async () => [] },
  })
})
afterAll(async () => {
  configureAppKey(undefined, silent)
  setAuthz(undefined)
  await unmountStorage("ratelimit")
  await unmountStorage("cache")
  await unmountStorage("signup-answers")
})

function eventOf(path: string, user: string | undefined, tenant: string, method: string, json?: unknown): HamurEvent {
  const headers = new Headers({ "x-tenant": tenant, "sec-fetch-site": "same-origin" })
  if (user) headers.set("x-user", user)
  if (json !== undefined) headers.set("content-type", "application/json")
  return createEvent(
    new Request(`https://example.com${path}`, {
      method,
      headers,
      ...(json === undefined ? {} : { body: JSON.stringify(json) }),
    }),
  )
}

async function call(
  path: string,
  {
    user = "ada",
    tenant = "base",
    method = "POST",
    json = {},
    using = deps,
  }: {
    user?: string
    tenant?: string
    method?: string
    json?: unknown
    using?: AdminDeps
  } = {},
): Promise<[number, any]> {
  const body = method === "GET" ? undefined : json
  const response = await answerAdminApi(eventOf(`/admin/api/${path}`, user, tenant, method, body), using)
  return [response.status, await response.json()]
}

const signup = (slug: unknown, user = "ada", using = deps, name: unknown = "Ada's site") =>
  call("signup", { user, json: { name, slug }, using })

async function migrationsOf(dialect: Dialect) {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

const TABLES = ["tenants", "domains", "memberships", "menus", "entries", "revisions", "audit", "usage"].map(
  (name) => `cms_${name}`,
)
const taken = (slug: string): [number, unknown] => [409, { message: `The address ${slug}.sites.example.com is taken` }]
const statusOf = async (id: string) =>
  (await db.first<{ status: string }>`select status from cms_tenants where id = ${id}`)?.status

const countsOf = async (id: string) =>
  Object.fromEntries(
    (
      await db.sql<{
        metric: string
        value: number | string
      }>`select metric, value from cms_usage where tenant_id = ${id}`
    ).map(({ metric, value }) => [metric, Number(value)]),
  )

function suite(
  name: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  { skip, exec }: { skip?: string; exec?: boolean } = {},
) {
  describe.skipIf(skip !== undefined)(skip ? `${name} (skipped: ${skip})` : name, () => {
    const drop = async () => {
      const tables = (await migrationsOf(dialect)).flatMap(({ sql }) =>
        [...sql.matchAll(/^create table (\w+)/gm)].map((m) => m[1]!),
      )
      for (const table of [...tables, "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }
    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const files = await migrationsOf(dialect)
      if (exec) for (const file of files) await db.exec(file.sql)
      else await migrate(db, files)
    })
    afterAll(async () => {
      if (dialect !== "sqlite") await drop()
      await db.close()
    })
    beforeEach(async () => {
      mountStorage("ratelimit", memoryDriver())
      mountStorage("cache", memoryDriver())
      mountStorage("signup-answers", memoryDriver())
      records = {}
      asked = []
      more = []
      for (const table of TABLES) await db.exec(`delete from ${table}`)
    })

    describe("signup", () => {
      test("makes the site, its verified primary domain, its admin, a first page and the main menu, active, and answers the handoff", async () => {
        const announced: unknown[] = []
        const using = { ...deps, announce: async (one: unknown) => void announced.push(one) }
        expect(await signup("ada", "u1", using, "  Ada's site ")).toEqual([
          201,
          { tenant: "ada", url: "https://ada.sites.example.com/admin/handoff?token=t" },
        ])
        const [site] = await db.sql<Record<string, unknown>>`select * from cms_tenants`
        expect(site).toMatchObject({ id: "ada", slug: "ada", name: "Ada's site", plan: "free", status: "active" })
        expect(settingsOf(site!.settings)).toEqual({})
        const [domain, ...others] = await db.sql<Record<string, unknown>>`select * from cms_domains`
        expect([domain!.host, domain!.tenant_id, Number(domain!.is_primary), others]).toEqual([
          "ada.sites.example.com",
          "ada",
          1,
          [],
        ])
        expect(domain!.verified_at).not.toBeNull()
        expect(await db.sql`select tenant_id, user_id, role from cms_memberships`).toEqual([
          { tenant_id: "ada", user_id: "u1", role: "admin" },
        ])
        expect(await db.sql`select tenant_id, collection, id, path, status, version from cms_entries`).toMatchObject([
          { tenant_id: "ada", collection: "posts", id: "index", path: "/", status: "published" },
        ])
        expect(await db.sql`select entry_id from cms_revisions where tenant_id = 'ada'`).toEqual([
          { entry_id: "index" },
        ])
        expect(announced).toEqual([{ tenant: "ada", collection: "posts", id: "index", version: 1 }])
        expect(await call("menus", { user: "u1", tenant: "ada", method: "GET" })).toMatchObject([
          200,
          { items: [{ name: "main", version: 1, items: [{ label: "Home", entry: "posts/index" }] }] },
        ])
        expect(await countsOf("ada")).toEqual({ entries: 1, users: 1 })
        const entry = await call("c/posts/index", { user: "u1", tenant: "ada", method: "GET" })
        expect(entry).toMatchObject([200, { entry: { data: { title: "Ada's site" } } }])
        expect(await createCmsTenantSource({ database: () => db }).lookup("ada.sites.example.com")).toMatchObject({
          id: "ada",
          url: "https://ada.sites.example.com",
        })
      })

      test("without a page collection that takes a title alone the menu links / and no page is made", async () => {
        const strict: StandardSchemaV1 = {
          "~standard": { version: 1, vendor: "test", validate: () => ({ issues: [{ message: "author: Required" }] }) },
        }
        expect((await signup("ada", "u1", { ...deps, schemas: { posts: strict } }))[0]).toBe(201)
        expect(await db.sql`select id from cms_entries`).toEqual([])
        expect(await countsOf("ada")).toEqual({ entries: 0, users: 1 })
        expect((await call("menus", { user: "u1", tenant: "ada", method: "GET" }))[1].items[0].items).toEqual([
          { label: "Home", url: "/" },
        ])
      })

      test("a taken address is the 409 and a reserved one the 422, and neither writes a row", async () => {
        expect((await signup("a", "u1"))[0]).toBe(201)
        expect(await signup("a", "u2")).toEqual(taken("a"))
        for (const slug of ["www", "admin", "api", "mail", "base"])
          expect(await signup(slug, `r-${slug}`)).toEqual([
            422,
            { message: `${slug} is reserved; choose another address` },
          ])
        expect(await db.sql`select id from cms_tenants`).toEqual([{ id: "a" }])
        expect(await db.sql`select user_id from cms_memberships`).toEqual([{ user_id: "u1" }])
      })

      test("a slug that is no host label, looks like another or is not ASCII is a 422, and a name without a letter a 400", async () => {
        const slugs = [
          "",
          "A",
          "-a",
          "a-",
          "a.b",
          "a/b",
          "a_b",
          "xn--80ak6aa92e",
          "ab--c",
          "\u0430da",
          "ada\n",
          "a".repeat(64),
          7,
          { toString: null },
        ]
        for (const [index, slug] of slugs.entries()) {
          const [status, { message }] = await signup(slug, `s${index}`)
          expect([slug, status]).toEqual([slug, 422])
          expect(message).toStartWith("slug must be 1 to 63 of a-z")
        }
        for (const name of ["", "  ", "a\nb", "a".repeat(101), 1, undefined])
          expect((await call("signup", { json: { slug: "ok", name } }))[0]).toBe(400)
        expect(await db.sql`select id from cms_tenants`).toEqual([])
      })

      test("of signups of one address at once one makes the site, and its rows are its own", async () => {
        const answers = await Promise.all(["u1", "u2", "u3", "u4"].map((user) => signup("ada", user)))
        expect(answers.map(([status]) => status).sort()).toEqual([201, 409, 409, 409])
        for (const answer of answers) if (answer[0] === 409) expect(answer).toEqual(taken("ada"))
        const winner = ["u1", "u2", "u3", "u4"][answers.findIndex(([status]) => status === 201)]!
        expect(await db.sql`select user_id from cms_memberships`).toEqual([{ user_id: winner }])
        expect(await db.sql`select host from cms_domains`).toHaveLength(1)
        expect(await statusOf("ada")).toBe("active")
      })

      test("a batch that fails leaves nothing of the site", async () => {
        await db.run`insert into cms_menus (tenant_id, id, name, items, version, updated_at) values ('ada', 'main', 'main', '[]', 1, ${new Date()})`
        await expect(signup("ada", "u1")).rejects.toThrow()
        expect(
          await db.sql`select id from cms_tenants union all select host from cms_domains union all select user_id from cms_memberships union all select id from cms_entries`,
        ).toEqual([])
      })

      test("the user who made an active site gets its link again for the same address, and nobody else does", async () => {
        const made = await signup("ada", "u1")
        const rows = async () => [
          await db.sql`select * from cms_tenants`,
          await db.sql`select * from cms_entries`,
          await db.sql`select * from cms_audit`,
        ]
        const before = await rows()
        expect(made[0]).toBe(201)
        expect(await signup("ada", "u1", deps, "Other")).toEqual([200, made[1]])
        expect(await rows()).toEqual(before)
        await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('ada', 'u2', 'admin', ${new Date()})`
        expect(await signup("ada", "u2")).toEqual(taken("ada"))
        await db.run`update cms_memberships set role = 'editor' where user_id = 'u1'`
        expect(await signup("ada", "u1")).toEqual(taken("ada"))
      })

      test("a site whose sign-in link cannot be made is made, says so, and gives the link to the next signup", async () => {
        const using: AdminDeps = { ...deps, handoff: () => Promise.reject(new Error("no session mount")) }
        const url = "https://ada.sites.example.com/admin"
        expect(await signup("ada", "u1", using)).toEqual([
          201,
          {
            tenant: "ada",
            url,
            notice: `Your site is ready, but you could not be signed in there. Press "Create site" again, or sign in at ${url}`,
          },
        ])
        expect((await signup("ada", "u1"))[1]).not.toHaveProperty("notice")
      })

      test("a signup cut short after its batch is finished by its owner, by nobody else, and by the sweep", async () => {
        await signup("ada", "u1")
        await db.run`update cms_tenants set status = 'provisioning'`
        expect(await signup("ada", "u2")).toEqual(taken("ada"))
        expect(await statusOf("ada")).toBe("provisioning")
        expect((await signup("ada", "u1"))[0]).toBe(201)
        expect(await statusOf("ada")).toBe("active")
        await db.run`update cms_tenants set status = 'provisioning'`
        const errors: unknown[] = []
        await finishSignups(db, { error: (error) => void errors.push(error) })
        expect([await statusOf("ada"), errors]).toEqual(["active", []])
        await db.run`update cms_tenants set status = 'suspended'`
        await finishSignups(db, { error: (error) => void errors.push(error) })
        expect(await statusOf("ada")).toBe("suspended")
        expect(await signup("ada", "u1")).toEqual(taken("ada"))
      })

      test("a batch that is written but whose answer is lost makes the site", async () => {
        const lossy = new Proxy(db, {
          get: (target, key) =>
            key === "batch"
              ? async (statements: Parameters<Database["batch"]>[0]) => {
                  await target.batch(statements)
                  throw new Error("connection lost")
                }
              : Reflect.get(target, key),
        })
        expect((await signup("ada", "u1", { ...deps, db: () => lossy }))[0]).toBe(201)
        expect(await statusOf("ada")).toBe("active")
      })

      test("needs a session, the base host and cms.tenancy.signup", async () => {
        const body = { json: { name: "A", slug: "ada" } }
        expect(await call("signup", { ...body, user: "" })).toEqual([401, { message: "Unauthorized" }])
        expect((await call("signup", { ...body, tenant: "other" }))[0]).toBe(403)
        expect((await signup("ada", "u1", { ...deps, tenancy: { ...deps.tenancy!, signup: false } }))[0]).toBe(403)
        const foreign = eventOf("/admin/api/signup", "u1", "base", "POST", body.json)
        foreign.request.headers.set("sec-fetch-site", "cross-site")
        expect((await answerAdminApi(foreign, deps)).status).toBe(403)
        expect(await db.sql`select id from cms_tenants`).toEqual([])
      })

      test("one user asks for ten addresses an hour, whatever the answers", async () => {
        await signup("gone", "u0")
        for (let at = 0; at < 10; at++) expect((await signup("gone", "u1"))[0]).toBe(409)
        expect((await signup("free", "u1"))[0]).toBe(429)
        expect((await signup("free", "u2"))[0]).toBe(201)
      })

      test("useTenant in a cached page shows the status once the site is active", async () => {
        await signup("ada", "u1")
        await db.run`update cms_tenants set status = 'provisioning'`
        const useTenant = createTenantReader({ database: () => db })
        const page = cachedHandler(async (event) => (await useTenant(event))!.status, {
          maxAge: 600,
          base: "signup-answers",
        })
        const read = async () => {
          const event = createEvent(new Request("https://ada.sites.example.com/page"))
          eventInternals(event).tenant = { tenant: "ada" } as SiteConfig
          return (await runHandler(page, event)).text()
        }
        expect(await read()).toBe("provisioning")
        expect(await read()).toBe("provisioning")
        await signup("ada", "u1")
        expect(await read()).toBe("active")
      })

      test("the page is open to any signed-in user of the base host and leads through the sign-in", async () => {
        const page = (user: string | undefined, tenant: string, using = deps) =>
          answerAdminPage(eventOf("/admin/signup", user, tenant, "GET"), using)
        const out = await page(undefined, "base")
        expect([out.status, out.headers.get("location")]).toEqual([302, "/admin/sign-in?redirect=%2Fadmin%2Fsignup"])
        const shown = await page("new", "base")
        expect(shown.status).toBe(200)
        const html = await shown.text()
        expect(html).toContain("<title>Create a site</title>")
        expect(html).toContain('<meta name="referrer" content="strict-origin-when-cross-origin">')
        expect(html).toContain('{"base":"/admin","signup":{"baseDomain":"sites.example.com"}}')
        expect((await page("new", "other")).status).toBe(403)
        const { tenancy: _, ...single } = deps
        expect((await page("new", "base", single)).status).toBe(403)
      })
    })

    describe("signup into a database of the site's own", () => {
      let dir: string
      let opened: Map<string, Database>
      let sites: SiteDatabases
      let lines: string[]
      beforeEach(async () => {
        dir = await mkdtemp(join(tmpdir(), "cms-signup-"))
        opened = new Map()
        lines = []
        const log = { error: (...args: unknown[]) => void lines.push(String(args.at(-1))) }
        const files = await migrationsOf("sqlite")
        sites = createSiteDatabases({
          shared: () => db,
          open(name, connection) {
            if (connection.connector === "bun-sql") throw new Error("a file was expected")
            const { path } = connection
            const known = opened.get(name)
            if (known) return known
            const own = createDatabase(name, "sqlite", () => openBunSqlite({ name, dialect: "sqlite", path }))
            const { close } = own
            own.close = () => {
              opened.delete(name)
              return close()
            }
            opened.set(name, own)
            return own
          },
          target: { kind: "file", connector: "bun-sqlite", dir },
          isolated: true,
          migrations: async () => files,
          apply: false,
          migrate,
          migrationStatus,
          fileExists,
          removeFile,
          log: () => log,
        })
      })
      afterEach(async () => {
        for (const own of opened.values()) await own.close()
        await rm(dir, { recursive: true, force: true })
      })

      const own = (databases: AdminDeps["databases"] = sites): AdminDeps => ({
        ...deps,
        databases: databases!,
        tenancy: { ...deps.tenancy!, isolation: "database" },
      })
      /** The databases, of which the first one made fails: before it is made, or at the batch of what the site shows. */
      const failing = (at: "make" | "fill"): AdminDeps["databases"] => {
        let failed = false
        const once = () => {
          if (failed) return
          failed = true
          throw new Error("postgres://app:secret@db.example.com is down")
        }
        return {
          isTaken: (tenant) => sites.isTaken(tenant),
          use: (tenant, run) => sites.use(tenant, run),
          async prepare(tenant) {
            if (at === "make") once()
            const made = await sites.prepare(tenant)
            return new Proxy(made, {
              get: (target, key) =>
                key === "batch"
                  ? async (statements: Parameters<Database["batch"]>[0]) => {
                      if (at === "fill") once()
                      return target.batch(statements)
                    }
                  : Reflect.get(target, key),
            })
          },
        }
      }
      const contentOf = async (from: Database, id: string) => ({
        entries: await from.sql`select id, path, status from cms_entries where tenant_id = ${id}`,
        menus: await from.sql`select id from cms_menus where tenant_id = ${id}`,
        revisions: await from.sql`select entry_id from cms_revisions where tenant_id = ${id}`,
      })
      const NONE = { entries: [], menus: [], revisions: [] }
      const FILLED = {
        entries: [{ id: "index", path: "/", status: "published" }],
        menus: [{ id: "main" }],
        revisions: [{ entry_id: "index" }],
      }
      const NOT_READY: [number, unknown] = [
        503,
        {
          message:
            'ada.sites.example.com is yours, but the site is not ready yet. Press "Create site" again in a few minutes.',
        },
      ]

      test("the site has its database, migrated and with its first page, before it is active", async () => {
        const announced: unknown[] = []
        const using = { ...own(), announce: async (one: unknown) => void announced.push(one) }
        expect(await signup("ada", "u1", using)).toEqual([
          201,
          { tenant: "ada", url: "https://ada.sites.example.com/admin/handoff?token=t" },
        ])
        expect(await db.sql`select id, status, isolation from cms_tenants`).toEqual([
          { id: "ada", status: "active", isolation: "database" },
        ])
        expect([await contentOf(db, "ada"), await contentOf(await sites.get("ada"), "ada")]).toEqual([NONE, FILLED])
        expect(announced).toEqual([{ tenant: "ada", collection: "posts", id: "index", version: 1 }])
        expect(await countsOf("ada")).toEqual({ users: 1 })
        expect((await signup("ada", "u1", using))[0]).toBe(200)
        expect(await signup("ada", "u2", using)).toEqual(taken("ada"))
      })

      test("a name whose file is there without a site is taken, and the file stays as it was", async () => {
        const path = join(dir, "ada.sqlite")
        const app = createDatabase("app", "sqlite", () => openBunSqlite({ name: "app", dialect: "sqlite", path }))
        await app.exec("create table customers (id text)")
        expect(await signup("ada", "u1", own())).toEqual(taken("ada"))
        expect(await db.sql`select id from cms_tenants`).toEqual([])
        expect(await app.sql`select name from sqlite_master`).toEqual([{ name: "customers" }])
        await app.close()
      })

      test.each(["make", "fill"] as const)(
        "a signup whose database fails to %s is not active, says so without the reason, and the next one finishes it",
        async (at) => {
          const using = own(failing(at))
          expect(await signup("ada", "u1", using)).toEqual(NOT_READY)
          expect(await statusOf("ada")).toBe("provisioning")
          expect(await createCmsTenantSource({ database: () => db }).lookup("ada.sites.example.com")).toBeUndefined()
          expect(await signup("ada", "u2", using)).toEqual(taken("ada"))
          expect((await signup("ada", "u1", using, "Another name"))[0]).toBe(201)
          expect([await statusOf("ada"), await contentOf(await sites.get("ada"), "ada")]).toEqual(["active", FILLED])
          const page = await sites.of("ada").first<{ data: string }>`select data from cms_entries`
          expect(JSON.parse(page!.data)).toEqual({ title: "Ada's site" })
        },
      )

      test.each(["make", "fill"] as const)("the sweep finishes a signup whose database failed to %s", async (at) => {
        const using = own(failing(at))
        expect(await signup("ada", "u1", using)).toEqual(NOT_READY)
        const errors: string[] = []
        const sweep = () =>
          finishSignups(db, { error: (_error, line) => void errors.push(line) }, (id) => finishSignup(using, id))
        await sweep()
        expect([await statusOf("ada"), await contentOf(await sites.get("ada"), "ada")]).toEqual(["active", FILLED])
        const author = await sites.of("ada").first<{ author: string }>`select author from cms_entries`
        expect([author, errors, lines]).toEqual([{ author: "u1" }, [], []])
      })

      test("a plan of a site whose database is not there changes, and the answer leaves out what the site uses", async () => {
        await signup("ada", "u1", own())
        for (const one of [...opened.values()]) await one.close()
        await rm(join(dir, "ada.sqlite"))
        const using: AdminDeps = {
          ...own(),
          limits: { free: {}, pro: {} },
          tenancy: { ...deps.tenancy!, isolation: "database", plans: { free: "database", pro: "database" } },
        }
        const event = eventOf("/admin/api/platform/ada", "op", "base", "PATCH")
        expect(await changeTenant(event, using, "op", "ada", { plan: "pro" })).toEqual({
          id: "ada",
          plan: "pro",
          status: "active",
        })
        expect(await db.sql`select plan from cms_tenants where id = 'ada'`).toEqual([{ plan: "pro" }])
      })

      test("a signup cut short after its first page is finished without a second one", async () => {
        await signup("ada", "u1", own())
        await db.run`update cms_tenants set status = 'provisioning'`
        await finishSignup(own(), "ada")
        await db.run`update cms_tenants set status = 'provisioning'`
        expect((await signup("ada", "u1", own()))[0]).toBe(201)
        expect([await statusOf("ada"), await contentOf(await sites.get("ada"), "ada")]).toEqual(["active", FILLED])
      })
    })

    describe("domains", () => {
      const domains = (path: string, init: Parameters<typeof call>[1] = {}) =>
        call(`domains${path}`, { user: "ada", tenant: "a", ...init })
      const add = (host: unknown, init: Parameters<typeof call>[1] = {}) => domains("", { json: { host }, ...init })
      const check = (host: string, init: Parameters<typeof call>[1] = {}) => domains(`/${host}/check`, init)
      const grace = { user: "grace", tenant: "b" }
      const { lookup } = createCmsTenantSource({ database: () => db })
      const publish = ({ record }: AdminDomain, data = `"${record!.value}"`) => {
        const before = records[record!.name]
        records[record!.name] = [...(Array.isArray(before) ? before : []), data]
      }
      const verified = async (host: string, init: Parameters<typeof call>[1] = {}) => {
        publish((await add(host, init))[1])
        expect((await check(host, init))[0]).toBe(200)
      }

      /** What the instance keeps of the tenant source, as requests read it. */
      const instance = (maxAge?: number) => {
        const resolver = createTenantResolver({
          site: resolveSite(siteBase({ url: "https://example.com", name: "Example" }, "production"), {}, "bun"),
          tenants: new Map(),
          source: { lookup, ...(maxAge === undefined ? {} : { maxAge }) },
          baseHosts: () => ["example.com"],
          warn() {},
          error() {},
        })
        setTenantResolver(resolver)
        return async (host: string) => (await resolver.answered(host))?.url
      }
      /** The database, whose reads after the next batch fail, or whose answer to that batch is lost. */
      const failing = (what: "read" | "answer"): AdminDeps => {
        let committed = false
        const broken = new Proxy(db, {
          get: (target, key) => {
            if (key === "batch")
              return async (statements: Parameters<Database["batch"]>[0]) => {
                const answer = await target.batch(statements)
                committed = true
                if (what === "answer") throw new Error("connection lost")
                return answer
              }
            if (key === "sql" && committed && what === "read") return () => Promise.reject(new Error("connection lost"))
            return Reflect.get(target, key)
          },
        })
        return { ...deps, db: () => broken }
      }
      afterEach(() => setTenantResolver(undefined))

      const HELD =
        "shop.com is the domain of another site, whose TXT record is still at _hamur.shop.com; remove that record from the DNS, then check again"
      const MOVED = "Another site verified shop.com during the check; check again"
      const primaries = async () =>
        (await db.sql<{ host: string }>`select host from cms_domains where is_primary = 1 order by host`).map(
          ({ host }) => host,
        )

      beforeEach(async () => {
        await signup("a", "ada")
        await signup("b", "grace")
      })

      test("a domain serves the site only once its TXT record holds the token of its row", async () => {
        const [status, added] = await add("www.shop.com")
        expect(status).toBe(201)
        expect(added).toEqual({
          host: "www.shop.com",
          verified: false,
          primary: false,
          record: {
            name: "_hamur.www.shop.com",
            type: "TXT",
            value: expect.stringMatching(/^hamur-verify=[\w-]{43}$/),
          },
        })
        expect(await lookup("www.shop.com")).toBeUndefined()
        const none: [number, unknown] = [
          409,
          {
            message: `No TXT record "${added.record.value}" at _hamur.www.shop.com yet; a change of DNS can take a while to show`,
          },
        ]
        expect(await check("www.shop.com")).toEqual(none)
        for (const wrong of [
          '"hamur-verify="',
          '"hamur-verify=other"',
          `"x ${added.record.value}"`,
          `"${added.record.value}x"`,
        ])
          publish(added, wrong)
        more = [{ name: "other.test.", type: 16, data: `"${added.record.value}"` }]
        expect(await check("www.shop.com")).toEqual(none)
        more = [{ name: "_hamur.www.shop.com.", type: 5, data: added.record.value }]
        expect(await check("www.shop.com")).toEqual(none)
        more = []
        expect(await lookup("www.shop.com")).toBeUndefined()
        publish(added)
        expect(await check("www.shop.com")).toEqual([
          200,
          { host: "www.shop.com", verified: true, primary: false, record: added.record },
        ])
        expect(asked.at(-1)).toBe("https://dns.test/query?ct=json&name=_hamur.www.shop.com&type=TXT")
        expect(await lookup("www.shop.com")).toMatchObject({ id: "a", url: "https://a.sites.example.com" })
        const questions = asked.length
        expect((await check("www.shop.com"))[0]).toBe(200)
        expect(asked).toHaveLength(questions)
        expect((await domains("", { method: "GET" }))[1]).toEqual({
          items: [
            { host: "a.sites.example.com", verified: true, primary: true },
            { host: "www.shop.com", verified: true, primary: false, record: added.record },
          ],
        })
      })

      test("a record in several strings, or without quotes, is read whole", async () => {
        const [, one] = await add("one.com")
        publish(one, `"${one.record.value.slice(0, 9)}" "${one.record.value.slice(9)}"`)
        expect((await check("one.com"))[0]).toBe(200)
        const [, two] = await add("two.com")
        publish(two, two.record.value)
        expect((await check("two.com"))[0]).toBe(200)
        const [, three] = await add("three.com")
        publish(three, `"\\104\\amur${three.record.value.slice(5)}"`)
        expect((await check("three.com"))[0]).toBe(200)
      })

      test("a resolver that fails is a 502 and verifies nothing", async () => {
        await add("www.shop.com")
        const own = { name: "_hamur.www.shop.com.", type: 16 }
        for (const answer of [
          Response.json({ Status: 0, TC: "yes", Answer: [] }),
          Response.json({ Status: 0, Answer: [own] }),
          new Response("down", { status: 500 }),
          new Response("<html>"),
          Response.json({ Status: 2 }),
          Response.json({ Status: 0, TC: true, Answer: [] }),
          Response.json({ Status: 0, Answer: "none" }),
          Response.redirect("https://evil.test", 302),
        ]) {
          records["_hamur.www.shop.com"] = answer
          expect(await check("www.shop.com")).toEqual([
            502,
            {
              message:
                "The check could not be completed: the DNS resolver gave no answer for _hamur.www.shop.com. Nothing changed; try again",
            },
          ])
        }
        expect(await lookup("www.shop.com")).toBeUndefined()
      })

      test("two sites may claim a domain; each needs its own token, and the first verified has it while its record stands", async () => {
        const [, mine] = await add("shop.com")
        const [status, theirs] = await add("shop.com", grace)
        expect(status).toBe(201)
        expect(theirs.record.value).not.toBe(mine.record.value)
        publish(mine)
        expect((await check("shop.com", grace))[0]).toBe(409)
        expect((await check("shop.com"))[0]).toBe(200)
        publish(theirs)
        expect(await check("shop.com", grace)).toEqual([409, { message: HELD }])
        expect((await domains("", { ...grace, method: "GET" }))[1].items[1]).not.toHaveProperty("lostAt")
        expect(await lookup("shop.com")).toMatchObject({ id: "a" })
        expect(await domains("/shop.com", { method: "DELETE" })).toEqual([200, { host: "shop.com" }])
        expect(await lookup("shop.com")).toBeUndefined()
        expect((await check("shop.com", grace))[0]).toBe(200)
        expect(await lookup("shop.com")).toMatchObject({ id: "b" })
      })

      test("a domain whose holder's record is gone goes to the site that proves it, primary or not, with an audit row on both", async () => {
        await verified("shop.com")
        await verified("www.shop.com")
        expect((await domains("/shop.com", { method: "PATCH", json: { primary: true } }))[0]).toBe(200)
        records = {}
        expect(await lookup("shop.com")).toMatchObject({ id: "a" })
        for (const host of ["shop.com", "www.shop.com"]) publish((await add(host, grace))[1])
        expect((await check("shop.com", grace))[1]).toMatchObject({ host: "shop.com", verified: true, primary: false })
        expect(await lookup("shop.com")).toMatchObject({ id: "b", url: "https://b.sites.example.com" })
        expect(await lookup("www.shop.com")).toMatchObject({ id: "a", url: "https://a.sites.example.com" })
        expect((await domains("", { method: "GET" }))[1].items).toMatchObject([
          { host: "a.sites.example.com", verified: true, primary: true },
          { host: "shop.com", verified: false, primary: false, lostAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) },
          { host: "www.shop.com", verified: true, primary: false },
        ])
        expect((await check("www.shop.com", grace))[0]).toBe(200)
        expect(await primaries()).toEqual(["a.sites.example.com", "b.sites.example.com"])
        const notes = await db.sql<{ tenant_id: string; user_id: string | null; detail: unknown }>`
          select tenant_id, user_id, detail from cms_audit where action = 'domain'`
        const last = notes
          .map(({ tenant_id, user_id, detail }) => [tenant_id, user_id, settingsOf(detail)] as const)
          .filter(
            ([tenant, , { host, change }]) =>
              host === "shop.com" && change !== "add" && (tenant === "b" || change === "lost"),
          )
        expect(last.sort(([one], [two]) => one.localeCompare(two))).toEqual([
          ["a", null, { host: "shop.com", change: "lost" }],
          ["b", "grace", { host: "shop.com", change: "verify" }],
        ])
        publish((await domains("", { method: "GET" }))[1].items[1])
        expect(await check("shop.com")).toEqual([409, { message: HELD }])
        records = {}
        publish((await domains("", { method: "GET" }))[1].items[1])
        const [status, back] = await check("shop.com")
        expect([status, back]).toMatchObject([200, { host: "shop.com", verified: true, primary: false }])
        expect(back).not.toHaveProperty("lostAt")
        expect(await lookup("shop.com")).toMatchObject({ id: "a" })
      })

      test("a site without a first address whose last domain goes has no address, which is logged", async () => {
        await verified("shop.com")
        await db.run`delete from cms_domains where host = 'a.sites.example.com'`
        await db.run`update cms_domains set is_primary = 1 where host = 'shop.com'`
        records = {}
        publish((await add("shop.com", grace))[1])
        const logged: string[] = []
        setServerLogger(createLogger({ sink: { write: (record) => void logged.push(JSON.stringify(record)) } }))
        try {
          expect((await check("shop.com", grace))[0]).toBe(200)
        } finally {
          setServerLogger(createLogger({ sink: createConsoleSink("json") }))
        }
        expect(logged.map((line) => JSON.parse(line).msg)).toEqual([
          'cms: site "a" lost shop.com, its last verified domain, and has no address',
        ])
        expect(await lookup("shop.com")).toMatchObject({ id: "b" })
        expect(await primaries()).toEqual(["b.sites.example.com"])
      })

      describe("the copies a CDN keeps", () => {
        const purges: string[][] = []
        let failure: Error | undefined
        let state: CdnPurgeState
        const at = new Date("2026-12-18T10:00:00.000Z").getTime()
        const primary = { method: "PATCH", json: { primary: true } }
        beforeEach(() => {
          mountStorage("data", memoryDriver())
          purges.length = 0
          failure = undefined
          state = "ready"
          setCdnPurge(
            async (tags, _mode, fail) => {
              const own = tags.filter((tag) => tag.startsWith("hamur:"))
              if (own.length) purges.push(own)
              if (failure) fail(failure)
            },
            () => state,
          )
        })
        afterEach(async () => {
          setSystemTime()
          setCdnPurge(undefined)
          await unmountStorage("data")
        })

        test("another primary domain, a lost and a removed one purge their site's, at once and once by cms:due 35 seconds after each", async () => {
          for (const host of ["shop.com", "www.shop.com"]) await verified(host)
          expect(purges).toEqual([])
          setSystemTime(new Date(at))
          expect((await domains("/shop.com", primary))[1]).not.toHaveProperty("notice")
          expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
          setSystemTime(new Date(at + 20_000))
          expect((await domains("/shop.com", primary))[0]).toBe(200)
          expect(purges).toEqual([])
          expect((await domains("/www.shop.com", { method: "DELETE" }))[0]).toBe(200)
          expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
          setSystemTime(new Date(at + 54_000))
          await runDue(db)
          await runDue(db)
          expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
          expect(await useStorage("data").getKeys("cms:cdn:")).not.toEqual([])
          setSystemTime(new Date(at + 55_000))
          await runDue(db)
          await runDue(db)
          expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
          expect(await useStorage("data").getKeys("cms:cdn:")).toEqual([])
          records = {}
          publish((await add("shop.com", grace))[1])
          expect((await check("shop.com", grace))[0]).toBe(200)
          expect(purges).toEqual([["hamur:tenant:a"]])
        })

        test("without credentials the change is made and the answer says what the CDN may serve; with no CDN it does not", async () => {
          state = "no-credentials"
          await verified("shop.com")
          expect((await domains("/shop.com", primary))[1]).toMatchObject({
            primary: true,
            notice:
              "The CDN could not be purged, since server.cdnPurge has no credentials: it may go on serving copies made before this change until they expire.",
          })
          state = "none"
          expect((await domains("/a.sites.example.com", primary))[1]).not.toHaveProperty("notice")
          expect([purges, await useStorage("data").getKeys("cms:cdn:")]).toEqual([[], []])
        })

        test("a purge that fails leaves the change, and the sweep tries again", async () => {
          await verified("shop.com")
          failure = new Error("Vercel answered 500")
          setSystemTime(new Date(at))
          expect((await domains("/shop.com", primary))[0]).toBe(200)
          expect(await primaries()).toContain("shop.com")
          setSystemTime(new Date(at + 35_000))
          await runDue(db)
          expect(await useStorage("data").getKeys("cms:cdn:")).not.toEqual([])
          failure = undefined
          await runDue(db)
          await runDue(db)
          expect(purges).toEqual([["hamur:tenant:a"], ["hamur:tenant:a"], ["hamur:tenant:a"]])
          expect(await useStorage("data").getKeys("cms:cdn:")).toEqual([])
        })

        test("a purge noted while cms:due purges the site stays for the next", async () => {
          await verified("shop.com")
          setSystemTime(new Date(at))
          expect((await domains("/shop.com", primary))[0]).toBe(200)
          setSystemTime(new Date(at + 35_000))
          let changed: Promise<unknown> | undefined
          setCdnPurge(
            async () => void (await (changed ??= domains("/a.sites.example.com", primary))),
            () => state,
          )
          await runDue(db)
          const left = await useStorage("data").getKeys("cms:cdn:")
          expect(left).not.toEqual([])
          expect(left.every((key) => key.startsWith("cms:cdn:a:"))).toBe(true)
        })

        test("the second purge waits for the maxAge of the tenant source and the time of a lookup", async () => {
          await verified("shop.com")
          instance(120)
          setSystemTime(new Date(at))
          expect((await domains("/shop.com", primary))[0]).toBe(200)
          purges.length = 0
          setSystemTime(new Date(at + 124_000))
          await runDue(db)
          expect(purges).toEqual([])
          setSystemTime(new Date(at + 125_000))
          await runDue(db)
          expect(purges).toEqual([["hamur:tenant:a"]])
        })

        test("a change whose purge cannot be kept is not written; once it is written the change stands", async () => {
          for (const host of ["shop.com", "www.shop.com"]) await verified(host)
          records = {}
          publish((await add("shop.com", grace))[1])
          let kept = 0
          const driver = memoryDriver()
          mountStorage("data", {
            ...driver,
            setItem: async (...given: Parameters<typeof driver.setItem>) => {
              if (kept-- <= 0) throw new Error("storage down")
              return driver.setItem(...given)
            },
          })
          const before = await db.sql`select * from cms_domains order by tenant_id, host`
          const refused = {
            message:
              "Nothing changed: the purge of the CDN's copies could not be kept in the data storage mount. Try again",
          }
          expect(await domains("/shop.com", primary)).toEqual([503, refused])
          expect(await domains("/www.shop.com", { method: "DELETE" })).toEqual([503, refused])
          expect(await check("shop.com", grace)).toEqual([503, refused])
          expect(await db.sql`select * from cms_domains order by tenant_id, host`).toEqual(before)
          expect(purges).toEqual([])
          kept = 1
          expect((await check("shop.com", grace))[0]).toBe(200)
          expect(purges).toEqual([["hamur:tenant:a"]])
          expect(await useStorage("data").getKeys("cms:cdn:")).toHaveLength(1)
        })

        test("a purge of cms:due that ran before the write is committed does not end the purges after it", async () => {
          await verified("shop.com")
          setSystemTime(new Date(at))
          const driver = memoryDriver()
          const { setItem } = driver
          let down = false
          // The driver itself and not a copy, which no lock accepts.
          driver.setItem = async (...given) => {
            if (down && given[0].includes("cdn")) throw new Error("storage down")
            return setItem.apply(driver, given)
          }
          mountStorage("data", driver)
          const using: AdminDeps = {
            ...deps,
            db: () =>
              new Proxy(db, {
                get: (target, key) =>
                  key === "batch"
                    ? async (statements: Parameters<Database["batch"]>[0]) => {
                        setSystemTime(new Date(at + 40_000))
                        await runDue(db)
                        expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
                        down = true
                        return target.batch(statements)
                      }
                    : Reflect.get(target, key),
              }),
          }
          const left = async () => (await useStorage("data").getKeys("cms:cdn:")).length
          expect((await domains("/shop.com", { ...primary, using }))[0]).toBe(200)
          expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
          setSystemTime(new Date(at + 75_000))
          await runDue(db)
          expect([purges.splice(0), await left()]).toEqual([[["hamur:tenant:a"]], 1])
          setSystemTime(new Date(at + 3_635_000))
          await runDue(db)
          expect([purges.splice(0), await left()]).toEqual([[["hamur:tenant:a"]], 0])
        })

        test("a transfer refused since the holder verified the domain again says so and leaves no purge of its own", async () => {
          await verified("shop.com")
          records = {}
          publish((await add("shop.com", grace))[1])
          const using: AdminDeps = {
            ...deps,
            fetch: async (url, init) => {
              const answer = await deps.fetch!(url, init)
              await domains("/shop.com", { method: "DELETE" })
              await verified("shop.com")
              return answer
            },
          }
          expect(await check("shop.com", { ...grace, using })).toEqual([409, { message: MOVED }])
          expect(await lookup("shop.com")).toMatchObject({ id: "a" })
          expect(purges).toEqual([["hamur:tenant:a"]])
          expect(await useStorage("data").getKeys("cms:cdn:")).toHaveLength(1)
        })

        test("a long queue of purges gets shorter at each sweep, however slow a purge is", async () => {
          setSystemTime(new Date(at))
          const event = eventOf("/admin/api/domains", "ada", "a", "POST")
          for (let site = 0; site < 20; site++) await notePurge(event, `w${site}`)
          for (let site = 0; site < 40; site++) await purgeSite(event, `s${site}`, undefined)
          const sizes: number[] = []
          setCdnPurge(
            async (tags) => {
              sizes.push(tags.length)
              setSystemTime(new Date(Date.now() + 30_000))
            },
            () => state,
          )
          const log = { error() {} }
          const left = async () => (await useStorage("data").getKeys("cms:cdn:")).length
          setSystemTime(new Date(at + 35_000))
          await purgeAgain({ until: Date.now() + 50_000, log })
          expect([sizes, await left()]).toEqual([[16, 16], 28])
          await purgeAgain({ until: Date.now() + 50_000, log })
          expect([sizes, await left()]).toEqual([[16, 16, 16, 12], 20])
        })

        test("a holder that lost the domain is purged also when the site that took it removes and adds it again at once", async () => {
          await verified("shop.com")
          records = {}
          publish((await add("shop.com", grace))[1])
          const using: AdminDeps = {
            ...deps,
            db: () =>
              new Proxy(db, {
                get: (target, key) =>
                  key === "batch"
                    ? async (statements: Parameters<Database["batch"]>[0]) => {
                        const answer = await target.batch(statements)
                        expect((await domains("/shop.com", { ...grace, method: "DELETE" }))[0]).toBe(200)
                        expect((await add("shop.com", grace))[0]).toBe(201)
                        return answer
                      }
                    : Reflect.get(target, key),
              }),
          }
          expect((await check("shop.com", { ...grace, using }))[0]).toBe(409)
          expect(purges).toContainEqual(["hamur:tenant:a"])
        })

        test("a change the database does not tell of after its batch purges its site at once and by cms:due", async () => {
          for (const host of ["shop.com", "www.shop.com", "old.shop.com"]) await verified(host)
          records = {}
          publish((await add("shop.com", grace))[1])
          const urlOf = instance()
          let now = at
          for (const [act, host] of [
            [() => domains("/shop.com", { ...primary, using: failing("read") }), "shop.com"],
            [() => check("shop.com", { ...grace, using: failing("read") }), "a.sites.example.com"],
            [() => domains("/www.shop.com", { ...primary, using: failing("answer") }), "www.shop.com"],
            [() => domains("/old.shop.com", { method: "DELETE", using: failing("read") }), "www.shop.com"],
          ] as const) {
            setSystemTime(new Date((now += 60_000)))
            await urlOf("a.sites.example.com")
            await act().catch(() => {})
            expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
            expect(await urlOf("a.sites.example.com")).toBe(`https://${host}`)
            setSystemTime(new Date((now += 35_000)))
            await runDue(db)
            expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
            expect(await useStorage("data").getKeys("cms:cdn:")).toEqual([])
          }
        })
      })

      test("a lookup of the holder's record that gives no definite answer changes nothing", async () => {
        await verified("shop.com")
        records = {}
        publish((await add("shop.com", grace))[1])
        const before = await db.sql`select * from cms_domains order by tenant_id, host`
        const own = { name: "_hamur.shop.com.", type: 16 }
        const proof = {
          ...own,
          data: records["_hamur.shop.com"] instanceof Response ? "" : records["_hamur.shop.com"]![0],
        }
        const broken = [
          null,
          own,
          { ...own, data: 5 },
          { ...own, data: '"hamur-verify=cut' },
          { ...own, data: 'hamur-verify="cut"' },
          { ...own, data: '"\\256"' },
          { ...own, data: '"\\10"' },
          { ...own, name: undefined, data: "x" },
          { ...own, type: "TXT", data: "x" },
        ]
        const answers = [
          ...broken.map((record) => () => Response.json({ Status: 0, Answer: [proof, record] })),
          () => Response.json({ Status: 3, Answer: [proof] }),
          () => new Response("down", { status: 503 }),
          () => Response.json({ Status: 2 }),
          () => Response.json({ Status: 0, TC: true, Answer: [] }),
          () => {
            throw new DOMException("The operation timed out.", "TimeoutError")
          },
        ]
        for (const second of answers) {
          mountStorage("ratelimit", memoryDriver())
          let questions = 0
          const using: AdminDeps = {
            ...deps,
            fetch: async () => (questions++, second()),
          }
          expect(await check("shop.com", { ...grace, using })).toEqual([
            502,
            {
              message:
                "The check could not be completed: the DNS resolver gave no answer for _hamur.shop.com. Nothing changed; try again",
            },
          ])
          expect(questions).toBe(1)
        }
        expect(await db.sql`select * from cms_domains order by tenant_id, host`).toEqual(before)
        expect(await lookup("shop.com")).toMatchObject({ id: "a" })
        const questions = asked.length
        expect((await check("shop.com", grace))[0]).toBe(200)
        expect(asked).toHaveLength(questions + 1)
      })

      test("an answer read before the holder lost the domain and verified it again takes nothing from it", async () => {
        await signup("c", "cleo")
        const cleo = { user: "cleo", tenant: "c" }
        const mine = (await add("shop.com"))[1]
        publish(mine)
        expect((await check("shop.com"))[0]).toBe(200)
        records = {}
        publish((await add("shop.com", grace))[1])
        const using: AdminDeps = {
          ...deps,
          fetch: async (url, init) => {
            const answer = await deps.fetch!(url, init)
            await Bun.sleep(5)
            records = {}
            publish((await add("shop.com", cleo))[1])
            expect((await check("shop.com", cleo))[0]).toBe(200)
            records = {}
            publish(mine)
            expect((await check("shop.com"))[0]).toBe(200)
            return answer
          },
        }
        expect(await check("shop.com", { ...grace, using })).toEqual([409, { message: MOVED }])
        expect(await lookup("shop.com")).toMatchObject({ id: "a" })
        expect(await primaries()).toEqual(["a.sites.example.com", "b.sites.example.com", "c.sites.example.com"])
        const notes = await db.sql<{ tenant_id: string; detail: unknown }>`
          select tenant_id, detail from cms_audit where action = 'domain'`
        const lost = notes.filter(({ detail }) => settingsOf(detail).change === "lost")
        expect(lost.map(({ tenant_id }) => tenant_id).sort()).toEqual(["a", "c"])
      })

      test("a site that loses its primary domain has its new url at each domain at once, one verified meanwhile too", async () => {
        for (const host of ["shop.com", "old.com"]) await verified(host)
        expect((await domains("/shop.com", { method: "PATCH", json: { primary: true } }))[0]).toBe(200)
        records = {}
        publish((await add("shop.com", grace))[1])
        const urlOf = instance()
        const using: AdminDeps = {
          ...deps,
          fetch: async (url, init) => {
            const answer = await deps.fetch!(url, init)
            await verified("new.com")
            for (const host of ["old.com", "new.com"]) expect(await urlOf(host)).toBe("https://shop.com")
            return answer
          },
        }
        expect((await check("shop.com", { ...grace, using }))[0]).toBe(200)
        expect(await urlOf("shop.com")).toBe("https://b.sites.example.com")
        for (const host of ["old.com", "new.com"]) expect(await urlOf(host)).toBe("https://a.sites.example.com")
      })

      test("of two claimants of a domain whose holder's record is gone one has it, and every site keeps one primary", async () => {
        await signup("c", "cleo")
        const cleo = { user: "cleo", tenant: "c" }
        for (let round = 0; round < 6; round++) {
          mountStorage("ratelimit", memoryDriver())
          const host = `shop${round}.com`
          await verified(host)
          await domains(`/${host}`, { method: "PATCH", json: { primary: true } })
          records = {}
          for (const init of [grace, cleo]) publish((await add(host, init))[1])
          const answers = await Promise.all([check(host, grace), check(host, cleo)])
          expect(answers.map(([status]) => status).sort()).toEqual([200, 409])
          const winner = answers[0]![0] === 200 ? "b" : "c"
          expect(
            await db.sql`select tenant_id from cms_domains where host = ${host} and verified_at is not null`,
          ).toEqual([{ tenant_id: winner }])
          expect(await primaries()).toEqual(["a.sites.example.com", "b.sites.example.com", "c.sites.example.com"])
        }
      })

      test("a holder that makes the domain primary, removes it or adds it again meanwhile leaves one holder and one primary", async () => {
        for (const [round, act] of [
          (host: string) => domains(`/${host}`, { method: "PATCH", json: { primary: true } }),
          (host: string) => domains(`/${host}`, { method: "DELETE" }),
          async (host: string) => {
            await domains(`/${host}`, { method: "DELETE" })
            await add(host)
          },
        ].entries()) {
          mountStorage("ratelimit", memoryDriver())
          const host = `shop${round}.com`
          await verified(host)
          records = {}
          publish((await add(host, grace))[1])
          const [[status]] = await Promise.all([check(host, grace), act(host)])
          expect(status).toBe(200)
          expect(await lookup(host)).toMatchObject({ id: "b" })
          expect(await primaries()).toEqual(["a.sites.example.com", "b.sites.example.com"])
        }
      })

      test("two sites whose records both stand verify at once: one has the domain", async () => {
        publish((await add("shop.com"))[1])
        publish((await add("shop.com", grace))[1])
        const answers = await Promise.all([check("shop.com"), check("shop.com", grace)])
        expect(answers.map(([status]) => status).sort()).toEqual([200, 409])
        expect(
          await db.sql`select tenant_id from cms_domains where host = 'shop.com' and verified_at is not null`,
        ).toHaveLength(1)
      })

      test("a domain added again after its removal has a new token, which the old record does not verify", async () => {
        const [, first] = await add("shop.com")
        publish(first)
        await check("shop.com")
        await domains("/shop.com", { method: "DELETE" })
        const [, again] = await add("shop.com")
        expect(again.record.value).not.toBe(first.record.value)
        expect((await check("shop.com"))[0]).toBe(409)
        expect(await lookup("shop.com")).toBeUndefined()
      })

      test("a domain removed and added again while the resolver answers stays unverified", async () => {
        const [, first] = await add("shop.com")
        publish(first)
        const using: AdminDeps = {
          ...deps,
          fetch: async (url, init) => {
            const answer = await deps.fetch!(url, init)
            await domains("/shop.com", { method: "DELETE" })
            await add("shop.com")
            return answer
          },
        }
        expect(await check("shop.com", { using })).toEqual([
          409,
          {
            message: "shop.com was added to this site again during the check; add its new TXT record, then check again",
          },
        ])
        expect(await lookup("shop.com")).toBeUndefined()
      })

      test("a check does not answer for a domain added again meanwhile that another check verified", async () => {
        const [, first] = await add("shop.com")
        publish(first)
        const using: AdminDeps = {
          ...deps,
          fetch: async (url, init) => {
            const answer = await deps.fetch!(url, init)
            await domains("/shop.com", { method: "DELETE" })
            await verified("shop.com")
            return answer
          },
        }
        expect((await check("shop.com", { using }))[0]).toBe(409)
        expect(await lookup("shop.com")).toMatchObject({ id: "a" })
      })

      test("a check whose batch the database broke as a deadlock runs it again, whichever field the client puts the code in", async () => {
        const broken = [{ code: "40P01" }, { errno: "40001" }, { errno: 1213, code: "ER_LOCK_DEADLOCK" }]
        const flaky = new Proxy(db, {
          get: (target, key) =>
            key === "batch"
              ? async (statements: Parameters<Database["batch"]>[0]) => {
                  const error = broken.shift()
                  if (error) throw Object.assign(new Error("deadlock detected"), error)
                  return target.batch(statements)
                }
              : Reflect.get(target, key),
        })
        publish((await add("shop.com"))[1])
        expect((await check("shop.com", { using: { ...deps, db: () => flaky } }))[0]).toBe(200)
        expect(broken).toEqual([])
      })

      test("a host that can never be public is refused, unless the service runs under such a name itself", async () => {
        const labels = ["alt", "arpa", "example", "internal", "invalid", "local", "localhost", "onion", "test"]
        for (const label of labels)
          expect(await add(`shop.${label}`)).toEqual([
            422,
            {
              message: `shop.${label} can never be a public domain: .${label} is reserved; add a domain of your own`,
            },
          ])
        for (const [baseDomain, host] of [
          ["sites.localhost", "shop.corp.internal"],
          ["sites.test", "shop.internal"],
          ["sites.internal", "shop.test"],
        ] as const) {
          const using: AdminDeps = { ...deps, tenancy: { ...deps.tenancy!, baseDomain } }
          expect([host, (await add(host, { using }))[0]]).toEqual([host, 201])
          expect((await add("shop", { using }))[0]).toBe(422)
        }
      })

      test("a domain is kept in lower case as punycode, and one that is no domain is a 422", async () => {
        expect((await add("WWW.Shop.COM."))[1].host).toBe("www.shop.com")
        expect(await add("www.shop.com")).toEqual([409, { message: "www.shop.com is a domain of this site already" }])
        expect((await add("M\u00dcnchen.example.org"))[1].host).toBe("xn--mnchen-3ya.example.org")
        for (const host of [
          "",
          "com",
          "*.shop.com",
          "https://shop.com",
          "shop.com:443",
          "shop.com/a",
          "u@shop.com",
          " shop.com",
          "127.0.0.1",
          "0x7f.1",
          "[::1]",
          "localhost",
          "a.localhost",
          "printer.local",
          "shop..com",
          "%61.com",
          "a".repeat(64) + ".com",
          null,
          ["shop.com"],
        ]) {
          mountStorage("ratelimit", memoryDriver())
          expect([host, (await add(host))[0]]).toEqual([host, 422])
        }
        expect(await add("shop")).toEqual([
          422,
          { message: 'host must be a domain such as "www.example.com" (got "shop")' },
        ])
      })

      test("the base domain and every name below it are refused", async () => {
        for (const host of [
          "sites.example.com",
          "b.sites.example.com",
          "new.sites.example.com",
          "x.b.sites.example.com",
          "SITES.example.com.",
        ])
          expect([host, (await add(host))[0]]).toEqual([host, 422])
        expect((await add("notsites.example.com"))[0]).toBe(201)
      })

      test("one verified domain is primary, and neither it nor the site's first address is removed", async () => {
        await verified("shop.com")
        await add("www.shop.com")
        const primary = (host: string, init = {}) =>
          domains(`/${host}`, { method: "PATCH", json: { primary: true }, ...init })
        expect(await primary("www.shop.com")).toEqual([
          409,
          { message: "www.shop.com is not verified yet; check its TXT record first" },
        ])
        expect(await primary("shop.com")).toMatchObject([200, { host: "shop.com", verified: true, primary: true }])
        expect(await db.sql`select host from cms_domains where tenant_id = 'a' and is_primary = 1`).toEqual([
          { host: "shop.com" },
        ])
        expect(await db.sql`select host from cms_domains where tenant_id = 'b' and is_primary = 1`).toEqual([
          { host: "b.sites.example.com" },
        ])
        expect(await lookup("a.sites.example.com")).toMatchObject({ url: "https://shop.com" })
        expect((await primary("shop.com", { json: {} }))[0]).toBe(400)
        await verified("other.com")
        await verified("third.com")
        for (let round = 0; round < 5; round++) {
          const both = await Promise.all([primary("other.com"), primary("third.com")])
          expect(both.map(([status]) => status)).toEqual([200, 200])
        }
        expect(await db.sql`select host from cms_domains where tenant_id = 'a' and is_primary = 1`).toHaveLength(1)
        expect((await primary("shop.com"))[0]).toBe(200)
        const remove = (host: string) => domains(`/${host}`, { method: "DELETE" })
        expect(await remove("shop.com")).toEqual([
          409,
          { message: "shop.com is the primary domain; make another one primary first" },
        ])
        expect(await remove("a.sites.example.com")).toEqual([
          409,
          { message: "a.sites.example.com is the first address of this site and stays" },
        ])
        expect((await remove("www.shop.com"))[0]).toBe(200)
        expect((await primary("a.sites.example.com"))[0]).toBe(200)
        expect((await remove("shop.com"))[0]).toBe(200)
        const notes = await db.sql<{
          detail: unknown
        }>`select detail from cms_audit where tenant_id = 'a' and action = 'domain'`
        expect(
          notes
            .map(({ detail }) => settingsOf(detail))
            .filter(({ host }) => host === "shop.com")
            .map(({ change }) => change)
            .sort(),
        ).toEqual(["add", "primary", "primary", "remove", "verify"])
      })

      test("another site's domain is not found, and only a member who may change the settings sees or writes one", async () => {
        await add("shop.com")
        const none: [number, unknown] = [404, { message: 'no domain "shop.com" on this site' }]
        expect(await check("shop.com", grace)).toEqual(none)
        expect(await domains("/shop.com", { ...grace, method: "DELETE" })).toEqual(none)
        expect(await domains("/shop.com", { ...grace, method: "PATCH", json: { primary: true } })).toEqual(none)
        await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'dee', 'contributor', ${new Date()})`
        for (const user of ["dee", "grace"])
          for (const [path, method] of [
            ["", "GET"],
            ["", "POST"],
            ["/shop.com", "DELETE"],
            ["/shop.com", "PATCH"],
            ["/shop.com/check", "POST"],
          ] as const)
            expect([
              user,
              path,
              method,
              (await domains(path, { user, method, json: { host: "x.com", primary: true } }))[0],
            ]).toEqual([user, path, method, 403])
      })

      test("a site asks the resolver at most ten times a minute", async () => {
        await add("shop.com")
        for (let at = 0; at < 9; at++) expect((await check("shop.com"))[0]).toBe(409)
        expect((await check("shop.com"))[0]).toBe(429)
        expect(asked).toHaveLength(9)
        expect((await add("other.com", grace))[0]).toBe(201)
      })

      test("without cms.tenancy.dnsResolver no domain is added or checked, and the list says so", async () => {
        const { dnsResolver: _, ...tenancy } = deps.tenancy!
        const using = { ...deps, tenancy }
        await add("shop.com")
        expect((await domains("", { method: "GET", using }))[1]).toMatchObject({ noResolver: NO_RESOLVER })
        expect(await add("www.shop.com", { using })).toEqual([501, { message: NO_RESOLVER }])
        expect(await check("shop.com", { using })).toEqual([501, { message: NO_RESOLVER }])
        await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('base', 'ada', 'admin', ${new Date()})`
        expect((await domains("", { method: "GET", tenant: "base" }))[0]).toBe(404)
      })
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
suite(
  "d1 (fake env.DB over bun:sqlite)",
  "sqlite",
  () => openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
  { exec: true },
)
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_signup")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_signup")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
