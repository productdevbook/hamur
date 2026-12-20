import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { useCmsPolicies } from "../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import { openFsDriver } from "../../../blob/src/drivers/fs.ts"
import { createBlobStore } from "../../../blob/src/runtime/store.ts"
import type { BlobStore } from "../../../blob/src/types.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { setAuthz } from "../../../hamur/src/server/authz/define.ts"
import { cachedHandler, setCdnPurge, type CdnPurgeState } from "../../../hamur/src/server/cache.ts"
import { configureAppKey } from "../../../hamur/src/server/crypto/app-key.ts"
import { createEvent, eventInternals } from "../../../hamur/src/server/event.ts"
import { runHandler } from "../../../hamur/src/server/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage } from "../../../hamur/src/server/storage/index.ts"
import type { SiteConfig } from "../../../hamur/src/shared/site.ts"
import type { HamurEvent } from "hamur/server"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { answerAdminApi } from "./admin/api.ts"
import type { AdminDeps } from "./admin/types.ts"
import { NO_PURGE } from "./cdn.ts"
import { exportName, runExport, type ExportRun, type ListedExports } from "./export.ts"
import { bindJson, readJson, runDue, statement } from "./publish.ts"
import { purgeTenants } from "./purge.ts"
import { UNOWNED } from "./request.ts"
import { SITE_TABLES } from "./site-tables.ts"
import { READ_ONLY, whileActive } from "./site-writes.ts"
import { createTenantReader } from "./tenants.ts"
import type { EntryWebhook } from "./webhooks.ts"

const NOW = new Date("2026-12-18T10:00:00.000Z")
const DAY = 86_400_000
const GRACE = 30
const PICTURE = new Uint8Array([1, 2, 3, 4, 5])
const silent = { dev: false, warn: () => {} }

let db: Database
let store: BlobStore
let dir: string
let asked: ExportRun[] = []
const warnings: string[] = []

const deps: AdminDeps = {
  admin: { path: "/admin", baseURL: "/", trailingSlash: "ignore", assets: { styles: [] }, collections: [] },
  schemas: {},
  appCollections: [],
  db: () => db,
  user: async (event) => event.request.headers.get("x-user") ?? undefined,
  tenant: (event) => event.request.headers.get("x-tenant") ?? "a",
  site: () => ({ name: "Example" }),
  login: "/login",
  announce: async () => {},
  users: async (ids) => ids.map((id) => ({ id, platform: id === "pia" })),
  tenancy: {
    baseDomain: "sites.example.com",
    signup: true,
    plan: "free",
    plans: { free: "rows" },
    isolation: "rows",
    graceDays: GRACE,
  },
  exports: { store: () => store, start: async (run) => void asked.push(run) },
}

const usePolicies = (files: Record<string, string> = {}) =>
  useCmsPolicies(
    { database: () => db, user: deps.user, tenant: deps.tenant, files: { collections: [], files: async () => [] } },
    files,
  )

beforeAll(async () => {
  configureAppKey(btoa("k".repeat(32)), silent)
  await usePolicies()
})
afterAll(() => {
  configureAppKey(undefined, silent)
  setAuthz(undefined)
})

interface Init {
  user?: string
  tenant?: string
  method?: string
  json?: unknown
  using?: AdminDeps
}

function eventOf(path: string, { user = "a-admin", tenant = "a", method = "GET", json = {} }: Init): HamurEvent {
  const headers = new Headers({ "x-tenant": tenant, "x-user": user, "sec-fetch-site": "same-origin" })
  if (method !== "GET") headers.set("content-type", "application/json")
  return createEvent(
    new Request(`https://example.com${path}`, {
      method,
      headers,
      ...(method === "GET" ? {} : { body: JSON.stringify(json) }),
    }),
  )
}

const ask = (path: string, init: Init = {}) => answerAdminApi(eventOf(path, init), init.using ?? deps)

async function call(path: string, init: Init = {}): Promise<[number, any]> {
  const response = await ask(`/admin/api/${path}`, init)
  return [response.status, await response.json()]
}

const platform = (id: string, method: "PATCH" | "DELETE", json: unknown = {}, using = deps) =>
  call(`platform/${id}`, { user: "pia", tenant: "base", method, json, using })

async function migrationsOf(dialect: Dialect) {
  const folder = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(folder)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(folder, file)).text(), checksum: file }
    }),
  )
}

class Json {
  constructor(readonly value: unknown) {}
}
const json = (value: unknown) => new Json(value)

type Cell = string | number | Date | null | Json

const insert = (table: string, row: Record<string, Cell>) =>
  db.run`${statement((bind, dialect) => {
    const quote = dialect === "mysql" ? "`" : '"'
    const columns = Object.keys(row).map((column) => `${quote}${column}${quote}`)
    const values = Object.values(row).map((cell) =>
      cell instanceof Json ? bindJson(bind, dialect, cell.value) : bind(cell),
    )
    return `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${values.join(", ")})`
  })}`

const mediaKey = (id: string) => `${id}/.media/m-${id}.c1.png`

/** A row of site `id` in every table, each with the words only that site has, its picture and a blob of the app's own. */
async function seed(id: string) {
  const mark = `mark-of-${id}`
  const at = NOW
  const site = { tenant_id: id }
  await insert("cms_tenants", {
    id,
    slug: id,
    name: `Site ${id}`,
    plan: "free",
    status: "active",
    settings: json({
      mailFrom: `${id}@example.com`,
      webhooks: [{ id: "w", url: "https://hook.example.com/", secret: `whsec_of-${id}`, events: ["published"] }],
    }),
    created_at: at,
  })
  const rows: Record<string, Record<string, Cell>> = {
    cms_domains: { host: `${id}.sites.example.com`, verify_token: `claim-of-${id}`, verified_at: at, is_primary: 1 },
    cms_memberships: { user_id: `${id}-admin`, role: "admin", created_at: at },
    cms_invites: {
      token_hash: `hash-of-${id}`,
      email: `${mark}@x.com`,
      role: "author",
      invited_by: "u",
      expires_at: at,
    },
    cms_collections: {
      name: `events${id}`,
      schema: json({ type: "object", title: mark }),
      type: "data",
      created_at: at,
      updated_at: at,
    },
    cms_entries: {
      collection: "posts",
      id: "hello",
      path: "/hello",
      status: "published",
      data: json({ title: mark, tags: ["x"] }),
      body: json(["root", {}, ["p", {}, `Words ${mark}`]]),
      published_at: at,
      created_at: at,
      updated_at: at,
    },
    cms_revisions: { collection: "posts", entry_id: "hello", version: 1, entry: json({ title: mark }), created_at: at },
    cms_deletes: { collection: "posts", entry_id: "old", version: 3, announced_version: 3 },
    cms_media: {
      id: `m-${id}`,
      key: mediaKey(id),
      name: "a.png",
      type: "image/png",
      bytes: PICTURE.length,
      status: "ready",
      created_at: at,
    },
    cms_media_uploads: { id: `u-${id}`, key: `${id}/.media/u`, expires_at: new Date(at.getTime() + 900 * DAY) },
    cms_media_usage: { media_id: `m-${id}`, collection: "posts", entry_id: "hello" },
    cms_media_writes: { write_id: mark },
    cms_menus: { id: "main", name: "main", items: json([{ label: mark, url: "/" }]), updated_at: at },
    cms_menu_writes: { write_id: mark },
    cms_redirects: { from_path: "/from", to_path: `/${mark}`, created_at: at },
    cms_redirect_sets: { version: 2 },
    cms_search_asks: { collection: "posts", write_id: mark },
    cms_typing: { collection: "posts", entry_id: "hello", version: 1, doc: mark, changes: json(["root", {}]), form: 1 },
    cms_retries: {
      id: "r",
      what: "webhook",
      body: JSON.stringify({ mark }),
      attempts: 1,
      next_at: new Date(at.getTime() + 900 * DAY),
      created_at: at,
    },
    cms_audit: { id: "one", at, action: "update", detail: json({ mark }) },
    cms_usage: { metric: "entries", value: 1 },
    cms_submissions: { id: "s", form: "contact", data: json({ mark }), created_at: at },
    cms_comments: {
      id: "c",
      collection: "posts",
      entry_id: "hello",
      author_name: mark,
      sender: `sender-of-${id}`,
      body: json([mark]),
      created_at: at,
    },
    cms_comment_authors: { user_id: "ada", name: mark },
  }
  for (const { name } of SITE_TABLES) await insert(name, { ...site, ...rows[name]! })
  await store.put(mediaKey(id), PICTURE)
  await store.put(`${id}/search/posts/x.json`, "{}")
  await store.put(`${id}/own.txt`, "the app's")
  await useStorage("data").setItem(`cms:search:${id}:posts`, { hash: "x" })
}

/** Every row a site has, by table. */
async function rowsOf(id: string): Promise<Record<string, unknown[]>> {
  const tables = SITE_TABLES.map(async ({ name }): Promise<[string, unknown[]]> => [
    name,
    await db.sql`${statement((bind) => `SELECT * FROM ${name} WHERE tenant_id = ${bind(id)}`)}`,
  ])
  return {
    ...Object.fromEntries(await Promise.all(tables)),
    cms_tenants: await db.sql`SELECT * FROM cms_tenants WHERE id = ${id}`,
  }
}

const left = async (id: string) =>
  Object.entries(await rowsOf(id))
    .filter(([, rows]) => rows.length)
    .map(([name]) => name)

const blobs = async (prefix = "") => (await store.list({ prefix })).blobs.map(({ pathname }) => pathname).sort()
const statusOf = async (id: string) =>
  (await db.first<{ status: string }>`SELECT status FROM cms_tenants WHERE id = ${id}`)?.status

const log = { warn: (line: string) => void warnings.push(line) }
const errors: string[] = []
const makeExports = async () => {
  for (const run of asked.splice(0)) await runExport({ db, store, log, read: { posts: "signedIn" } }, run)
}
const purge = (days: number, over: { db?: Database; store?: BlobStore } = {}) =>
  purgeTenants({
    db: over.db ?? db,
    exports: { store: () => over.store ?? store, start: async (run) => void asked.push(run) },
    graceDays: GRACE,
    now: new Date(Date.now() + days * DAY),
    log: { ...log, error: (error, line) => void errors.push(`${line}: ${String(error)}`) },
  })

/** The files of an archive, as the system's tar unpacks them. */
async function unpacked(response: Response): Promise<Record<string, string>> {
  const folder = await mkdtemp(join(dir, "unpacked-"))
  const path = `${folder}.tar.gz`
  await Bun.write(path, await response.bytes())
  const child = Bun.spawn(["tar", "-xzf", path, "-C", folder])
  expect(await child.exited).toBe(0)
  const names = await Array.fromAsync(new Bun.Glob("**/*").scan({ cwd: folder, dot: true }))
  return Object.fromEntries(
    await Promise.all(names.sort().map(async (name) => [name, await Bun.file(join(folder, name)).text()])),
  )
}

test("the tables of a site are every table of the migrations with a tenant_id", async () => {
  const sql = (await migrationsOf("sqlite")).map((file) => file.sql).join("\n")
  const made = [...sql.matchAll(/^create table (\w+) \(([\s\S]*?)^\);/gm)]
    .filter(([, , columns]) => /^\s*tenant_id /m.test(columns!))
    .map(([, name]) => name!.replace(/_next$/, ""))
  expect(SITE_TABLES.map(({ name }) => name).sort()).toEqual([...new Set(made)].sort())
})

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
      dir = await mkdtemp(join(tmpdir(), "cms-lifecycle-"))
      const driver = openFsDriver({ driver: "fs", base: join(dir, "blobs") }, () => undefined)
      store = createBlobStore(async () => driver)
      for (const mount of ["data", "cache", "ratelimit", "lifecycle-answers"]) mountStorage(mount, memoryDriver())
      asked = []
      warnings.length = 0
      errors.length = 0
      for (const table of ["cms_tenants", "cms_removed_tenants", ...SITE_TABLES.map((one) => one.name)])
        await db.exec(`delete from ${table}`)
      await seed("a")
      await seed("b")
    })
    afterEach(async () => {
      setSystemTime()
      for (const mount of ["data", "cache", "ratelimit", "lifecycle-answers"]) await unmountStorage(mount)
      await rm(dir, { recursive: true, force: true })
    })

    describe("suspend", () => {
      const refused: [number, unknown] = [403, { message: READ_ONLY }]

      test("the admin of a suspended site reads and every write is the 403, until the site is active again", async () => {
        expect(READ_ONLY).toBe("This site is suspended; the admin is read-only.")
        expect((await platform("a", "PATCH", { status: "suspended" }))[0]).toBe(200)
        const before = await rowsOf("a")
        expect((await call("menus"))[0]).toBe(200)
        for (const [path, method, body] of [
          ["menus", "POST", { name: "footer", items: [] }],
          [`collections/events${"a"}`, "DELETE", { version: 1 }],
          ["members/a-admin", "DELETE", {}],
          ["settings", "PATCH", { version: 0, feeds: [] }],
          ["c/posts/one/schedule", "POST", { version: 1, until: null }],
          ["c/posts/one/review", "POST", { version: 1, review: "requested" }],
          ["domains", "POST", { host: "shop.com" }],
          ["exports", "POST", {}],
          ["invites/accept", "POST", { token: "x" }],
        ] as const)
          expect([path, await call(path, { method, json: body })]).toEqual([path, refused])
        expect(await rowsOf("a")).toEqual(before)
        expect(
          (
            await call("menus", { tenant: "b", user: "b-admin", method: "POST", json: { name: "footer", items: [] } })
          )[0],
        ).toBe(201)
        expect((await platform("a", "PATCH", { status: "active" }))[0]).toBe(200)
        expect((await call("menus", { method: "POST", json: { name: "footer", items: [] } }))[0]).toBe(201)
      })

      test("a write whose checks ran before the suspend is refused by its batch, and leaves nothing", async () => {
        const racing: AdminDeps = {
          ...deps,
          tenancy: deps.tenancy!,
          announce: async () => {},
          db: () => ({
            ...db,
            batch: (async (queries: Parameters<Database["batch"]>[0]) => {
              await db.run`UPDATE cms_tenants SET status = 'suspended' WHERE id = 'a'`
              return db.batch(queries)
            }) as Database["batch"],
          }),
        }
        expect(await call("menus", { method: "POST", json: { name: "footer", items: [] }, using: racing })).toEqual(
          refused,
        )
        expect(await db.sql`SELECT name FROM cms_menus WHERE tenant_id = 'a'`).toEqual([{ name: "main" }])
      })

      test("a batch and a single write go through on an active site with their own results, and no row of the check stays", async () => {
        const guarded = whileActive(db, "a")
        const add = (id: string) => guarded.run`INSERT INTO cms_usage (tenant_id, metric, value) VALUES ('a', ${id}, 1)`
        expect((await add("one")).changes).toBe(1)
        const rows = guarded.sql<{ metric: string }>`SELECT metric FROM cms_usage WHERE tenant_id = 'a' ORDER BY metric`
        const [{ changes }, read, ...more] = await guarded.batch([add("two"), rows])
        expect([changes, read.map(({ metric }) => metric), more]).toEqual([1, ["entries", "one", "two"], []])
        expect(await db.sql`SELECT user_id FROM cms_memberships WHERE tenant_id = 'a'`).toEqual([
          { user_id: "a-admin" },
        ])
        await expect((async () => add("two"))()).rejects.not.toMatchObject({ status: 403 })
        await db.run`UPDATE cms_tenants SET status = 'deleting' WHERE id = 'a'`
        await expect((async () => add("three"))()).rejects.toMatchObject({ status: 404, message: UNOWNED })
        await expect(guarded.batch([add("three")])).rejects.toMatchObject({ status: 404 })
        await db.run`DELETE FROM cms_tenants WHERE id = 'a'`
        await db.run`INSERT INTO cms_removed_tenants (id, removed_at) VALUES ('a', ${NOW})`
        await expect((async () => add("three"))()).rejects.toMatchObject({ status: 404, message: UNOWNED })
        expect(await db.sql`SELECT metric FROM cms_usage WHERE tenant_id = 'a' AND metric = 'three'`).toEqual([])
      })

      test("a scheduled entry of a suspended site is published once the site is active again", async () => {
        await db.run`UPDATE cms_entries SET status = 'scheduled'`
        await platform("a", "PATCH", { status: "suspended" })
        const statuses = async () =>
          (await db.sql<{ status: string }>`SELECT status FROM cms_entries ORDER BY tenant_id`).map(
            ({ status }) => status,
          )
        await runDue(db)
        expect(await statuses()).toEqual(["scheduled", "published"])
        await platform("a", "PATCH", { status: "active" })
        await runDue(db)
        expect(await statuses()).toEqual(["published", "published"])
      })

      test.each([["suspended"], ["deleting"]])(
        "a site that is %s after the sweep read its scheduled entry gets no publish, revision, audit row or event until it is active again",
        async (status) => {
          await db.run`UPDATE cms_entries SET status = 'scheduled', announced_version = version`
          const events: unknown[][] = []
          const webhooks = {
            send: async ({ type, site, version }: EntryWebhook) => void events.push([site, type, version]),
            again: async () => {},
          }
          const before = await rowsOf("a")
          const racing: Database = {
            ...db,
            batch: (async (queries: Parameters<Database["batch"]>[0]) => {
              await db.run`UPDATE cms_tenants SET status = ${status} WHERE id = 'a'`
              return db.batch(queries)
            }) as Database["batch"],
          }
          await runDue(racing, undefined, undefined, { webhooks })
          const after = await rowsOf("a")
          for (const table of ["cms_entries", "cms_revisions", "cms_audit"])
            expect([table, after[table]]).toEqual([table, before[table]])
          expect(await db.sql`SELECT status FROM cms_entries WHERE tenant_id = 'b'`).toEqual([{ status: "published" }])
          expect(events.splice(0)).toEqual([["b", "cms.published", 2]])
          await db.run`UPDATE cms_tenants SET status = 'active' WHERE id = 'a'`
          await runDue(db, undefined, undefined, { webhooks })
          expect(events).toEqual([["a", "cms.published", 2]])
        },
      )

      test("useTenant in a cached page shows each status once its change is written", async () => {
        const useTenant = createTenantReader({ database: () => db })
        const page = cachedHandler(async (event) => (await useTenant(event))!.status, {
          maxAge: 600,
          base: "lifecycle-answers",
        })
        const read = async () => {
          const event = createEvent(new Request("https://a.sites.example.com/page"))
          eventInternals(event).tenant = { tenant: "a" } as SiteConfig
          return (await runHandler(page, event)).text()
        }
        expect(await read()).toBe("active")
        await platform("a", "PATCH", { status: "suspended" })
        expect(await read()).toBe("suspended")
        await platform("a", "DELETE")
        expect(await read()).toBe("deleting")
        await platform("a", "PATCH", { status: "active" })
        expect(await read()).toBe("active")
      })

      test("useTenant in a cached page shows another plan once its change is written", async () => {
        const useTenant = createTenantReader({ database: () => db })
        const page = cachedHandler(async (event) => (await useTenant(event))!.plan, {
          maxAge: 600,
          base: "lifecycle-answers",
        })
        const read = async () => {
          const event = createEvent(new Request("https://a.sites.example.com/plan"))
          eventInternals(event).tenant = { tenant: "a" } as SiteConfig
          return (await runHandler(page, event)).text()
        }
        expect(await read()).toBe("free")
        const using: AdminDeps = { ...deps, tenancy: { ...deps.tenancy!, plans: { free: "rows", pro: "rows" } } }
        expect((await platform("a", "PATCH", { plan: "pro" }, using))[0]).toBe(200)
        expect(await read()).toBe("pro")
      })
    })

    describe("the copies a CDN keeps", () => {
      const purges: string[][] = []
      let state: CdnPurgeState
      beforeEach(() => {
        purges.length = 0
        state = "ready"
        setCdnPurge(
          async (tags) => {
            const own = tags.filter((tag) => tag.startsWith("hamur:"))
            if (own.length) purges.push(own)
          },
          () => state,
        )
      })
      afterEach(() => setCdnPurge(undefined))

      test.each([["suspend"], ["delete"]] as const)(
        "a %s purges those of the site at once and again by cms:due 35 seconds later",
        async (what) => {
          setSystemTime(NOW)
          const [status, body] = await (what === "delete"
            ? platform("a", "DELETE")
            : platform("a", "PATCH", { status: "suspended" }))
          expect([status, body.notice]).toEqual([200, undefined])
          expect(purges.splice(0)).toEqual([["hamur:tenant:a"]])
          setSystemTime(new Date(NOW.getTime() + 34_000))
          await runDue(db)
          expect(purges).toEqual([])
          setSystemTime(new Date(NOW.getTime() + 35_000))
          await runDue(db)
          await runDue(db)
          expect(purges).toEqual([["hamur:tenant:a"]])
        },
      )

      test("without credentials the answer says what the CDN may go on serving", async () => {
        state = "no-credentials"
        expect((await platform("a", "PATCH", { status: "suspended" }))[1]).toMatchObject({ notice: NO_PURGE })
        expect((await platform("a", "DELETE"))[1]).toMatchObject({ status: "deleting", notice: NO_PURGE })
      })
    })

    describe("export", () => {
      /** Makes an archive; `last` is the one that is there until then. */
      const exported = async (last: string[] = [], tenant = "a") => {
        const init = { tenant, user: `${tenant}-admin` }
        const [status, { name }] = await call("exports", { ...init, method: "POST" })
        expect(status).toBe(202)
        const [, { items: before, pending }] = (await call("exports", init)) as [number, ListedExports]
        expect([before.map((item) => item.name), pending]).toEqual([last, name])
        await makeExports()
        const [, { items }] = (await call("exports", init)) as [number, ListedExports]
        return items[0]!
      }

      test("the archive holds every table, the media and the entries of the site, none of another and no secret", async () => {
        await insert("cms_entries", {
          tenant_id: "a",
          collection: "notes",
          id: "../up",
          status: "draft",
          data: json({}),
          created_at: NOW,
          updated_at: NOW,
        })
        const { url, bytes } = await exported()
        const response = await ask(url, { user: "" })
        expect([response.status, response.headers.get("cache-control")]).toEqual([200, "private, no-store"])
        expect(response.headers.get("content-disposition")).toStartWith('attachment; filename="a-')
        expect(Number(response.headers.get("content-length"))).toBe(bytes)
        const files = await unpacked(response)
        const tables = [
          "cms_tenants",
          ...SITE_TABLES.map((table) => table.name).filter((name) => name !== "cms_typing"),
        ].map((table) => `tables/${table}.jsonl`)
        expect(Object.keys(files).sort()).toEqual(
          ["export.json", ...tables, "entries/notes/%2E%2E/up.md", "entries/posts/hello.md", "media/m-a.png"].sort(),
        )
        expect(files["export.json"]).toBe('{"format":1,"read":{"posts":"signedIn"}}\n')
        for (const table of tables) expect([table, files[table]!.trim().split("\n")[0]]).not.toEqual([table, ""])
        const rows = (table: string) =>
          files[`tables/${table}.jsonl`]!.trim()
            .split("\n")
            .map((line) => JSON.parse(line) as Record<string, unknown>)
        expect(rows("cms_tenants")).toMatchObject([
          {
            id: "a",
            created_at: NOW.toISOString(),
            settings: { webhooks: [{ id: "w", url: "https://hook.example.com/", events: ["published"] }] },
          },
        ])
        expect(rows("cms_entries")[1]).toMatchObject({
          id: "hello",
          version: 1,
          data: { title: "mark-of-a", tags: ["x"] },
          body: ["root", {}, ["p", {}, "Words mark-of-a"]],
        })
        expect(rows("cms_deletes")).toEqual([
          { tenant_id: "a", collection: "posts", entry_id: "old", version: 3, announced_version: 3 },
        ])
        expect(files["entries/posts/hello.md"]).toContain("title: mark-of-a")
        expect(files["entries/posts/hello.md"]).toContain("Words mark-of-a")
        expect(files["media/m-a.png"]).toBe(new TextDecoder().decode(PICTURE))
        const all = Object.values(files).join("\n")
        for (const secret of ["whsec_", "hash-of-", "claim-of-", "sender-of-", "mark-of-b", "m-b"])
          expect(all).not.toContain(secret)
        expect(warnings).toEqual([])
      })

      test("the archive of the base site leaves out the audit rows that name other sites, and that of a site keeps its own", async () => {
        await insert("cms_tenants", {
          id: "base",
          slug: "base",
          name: "Base",
          plan: "free",
          status: "active",
          settings: json({}),
          created_at: NOW,
        })
        await insert("cms_memberships", {
          tenant_id: "base",
          user_id: "base-admin",
          role: "admin",
          created_at: NOW,
        })
        await insert("cms_audit", { tenant_id: "base", id: "menu", at: NOW, action: "menu", detail: json({}) })
        await platform("a", "PATCH", { status: "suspended" })
        await platform("a", "PATCH", { status: "active" })
        const actions = async (tenant: string) =>
          (await unpacked(await ask((await exported([], tenant)).url, { tenant })))
            ["tables/cms_audit.jsonl"]!.trim()
            .split("\n")
            .map((line) => (JSON.parse(line) as { action: string }).action)
            .sort()
        expect(await actions("base")).toEqual(["menu"])
        expect(await actions("a")).toEqual(["platform", "platform", "update"])
      })

      test("a member who may not see elsewhere all that an export holds makes none and lists none", async () => {
        await insert("cms_memberships", { tenant_id: "a", user_id: "ed", role: "editor", created_at: NOW })
        const refused = async (user: string, why: string) => {
          for (const method of ["GET", "POST"])
            expect(await call("exports", { user, method })).toEqual([
              403,
              { message: `An export holds all of the site, and you may not do ${why}` },
            ])
          expect(asked).toEqual([])
        }
        try {
          await usePolicies({
            "more.cedar": `@id("more") permit (principal is Cms::User, action == Cms::Action::"settings", resource is Cms::Tenant)
when { resource in principal.tenant && principal.role == "editor" };
@id("closed") forbid (principal is Cms::User, action == Cms::Action::"readDrafts", resource is Cms::Entry)
when { resource.id == "hello" && principal.role == "admin" };`,
          })
          await refused("ed", "Cms::users on it")
          await refused("a-admin", "Cms::readDrafts on each of its entries")
          await db.run`DELETE FROM cms_entries WHERE tenant_id = 'a'`
          await refused("a-admin", "Cms::readDrafts on each of its entries")
          await db.run`DELETE FROM cms_revisions WHERE tenant_id = 'a'`
          expect((await call("exports", { method: "POST" }))[0]).toBe(202)
        } finally {
          await usePolicies()
        }
      })

      const addLarge = async (textOf: () => string) => {
        for (let version = 2; version < 7; version++)
          await insert("cms_revisions", {
            tenant_id: "a",
            collection: "posts",
            entry_id: "hello",
            version,
            entry: json({ text: textOf() }),
            created_at: NOW,
          })
      }

      test("an upload that fails while such a table is read leaves nothing there either", async () => {
        await addLarge(() => Array.from({ length: 30_000 }, () => crypto.randomUUID()).join(""))
        const spilled = async () => (await blobs("a/exports/")).some((path) => path.endsWith(".tmp"))
        const failing: BlobStore = {
          ...store,
          put: async (path, body, options) => {
            if (path.endsWith(".tmp")) return store.put(path, body, options)
            const reader = (body as ReadableStream<Uint8Array>).getReader()
            while (!(await spilled())) if ((await reader.read()).done) throw new Error("no table was read")
            throw new Error("the bucket is gone")
          },
        }
        await call("exports", { method: "POST" })
        await expect(runExport({ db, store: failing, log }, asked.pop()!)).rejects.toThrow("the bucket is gone")
        expect(await blobs("a/exports/")).toEqual([])
      })

      test("entries whose ids would be a file and a folder of one name unpack side by side", async () => {
        for (const id of ["handbook", "handbook.md/chapter", "guide/one"])
          await insert("cms_entries", {
            tenant_id: "a",
            collection: "docs",
            id,
            status: "draft",
            data: json({}),
            created_at: NOW,
            updated_at: NOW,
          })
        const files = await unpacked(await ask((await exported()).url))
        expect(Object.keys(files).filter((file) => file.startsWith("entries/docs/"))).toEqual([
          "entries/docs/guide/one.md",
          "entries/docs/handbook%2Emd/chapter.md",
          "entries/docs/handbook.md",
        ])
      })

      test("of two asks at once one is taken", async () => {
        const answers = await Promise.all([0, 1].map(() => call("exports", { method: "POST" })))
        expect(answers.map(([status]) => status).sort()).toEqual([202, 409])
        expect(asked).toHaveLength(1)
      })

      test("a run that ends after a newer one leaves the newer archive alone, and its failure is not the newer one's", async () => {
        const at = (minutes: number) => ({ tenant: "a", name: exportName(new Date(NOW.getTime() + minutes * 60_000)) })
        await runExport({ db, store, log }, at(2))
        await runExport({ db, store, log }, at(1))
        expect(await blobs("a/exports/")).toEqual([`a/exports/${at(2).name}`])

        const [, { name }] = await call("exports", { method: "POST" })
        const broken: BlobStore = { ...store, put: () => Promise.reject(new Error("the bucket is gone")) }
        await expect(runExport({ db, store: broken, log }, at(3))).rejects.toThrow("the bucket is gone")
        expect((await call("exports"))[1]).toMatchObject({ pending: name })
      })

      test("a table over 4 MB passes through the store and leaves nothing there", async () => {
        await addLarge(() => "x".repeat(1_100_000))
        const { name, url } = await exported()
        const files = await unpacked(await ask(url))
        expect(files["tables/cms_revisions.jsonl"]!.trim().split("\n")).toHaveLength(6)
        expect(await blobs("a/exports/")).toEqual([`a/exports/${name}`])
      })

      test("a link opens for 24 hours, as it was signed and on the host of its site or the base host alone", async () => {
        setSystemTime(NOW)
        const { url } = await exported()
        const atBase = await ask(url, { tenant: "base" })
        expect(atBase.status).toBe(200)
        await atBase.body!.cancel()
        expect((await ask(url, { tenant: "b", user: "b-admin" })).status).toBe(404)
        expect((await ask(url.replace("/exports/a/", "/exports/b/"), { tenant: "b" })).status).toBe(403)
        expect((await ask(url.split("?")[0]!)).status).toBe(403)
        setSystemTime(new Date(NOW.getTime() + DAY))
        const late = await ask(url)
        expect([late.status, await late.json()]).toEqual([403, { message: "Invalid or expired link" }])
      })

      test("a new archive takes the place of the last, one is made at a time, and a failed one says so", async () => {
        const first = await exported()
        await Bun.sleep(2)
        const second = await exported([first.name])
        expect(second.name > first.name).toBe(true)
        expect(await blobs("a/exports/")).toEqual([`a/exports/${second.name}`])
        await Bun.sleep(2)
        const [, { name }] = await call("exports", { method: "POST" })
        expect((await call("exports", { method: "POST" }))[0]).toBe(409)
        const broken: BlobStore = { ...store, put: () => Promise.reject(new Error("the bucket is gone")) }
        await expect(runExport({ db, store: broken, log }, asked.pop()!)).rejects.toThrow("the bucket is gone")
        expect((await call("exports"))[1]).toMatchObject({ items: [{ name: second.name }], failed: name })
        expect((await call("exports", { method: "POST" }))[0]).toBe(202)
      })

      test("a member who may not change the settings makes none and lists none", async () => {
        await insert("cms_memberships", { tenant_id: "a", user_id: "ed", role: "editor", created_at: NOW })
        for (const method of ["GET", "POST"])
          expect(await call("exports", { user: "ed", method })).toEqual([403, { message: "Forbidden" }])
        expect(asked).toEqual([])
      })

      test("an access token exports with the scope cms:export alone, whatever its user may", async () => {
        const byToken = async (method: string, scopes: string[], user = "a-admin"): Promise<[number, any]> => {
          const event = eventOf("/admin/api/exports", { method, user })
          Object.assign(event.context, { accessToken: { id: "t", scopes } })
          const response = await answerAdminApi(event, deps)
          return [response.status, await response.json()]
        }
        for (const method of ["GET", "POST"])
          for (const scopes of [[], ["reports:read"], ["cms:write"]])
            expect(await byToken(method, scopes)).toEqual([
              403,
              { message: 'An access token exports a site only with the scope "cms:export"' },
            ])
        expect(asked).toEqual([])
        await insert("cms_memberships", { tenant_id: "a", user_id: "ed", role: "editor", created_at: NOW })
        expect(await byToken("POST", ["cms:export"], "ed")).toEqual([403, { message: "Forbidden" }])
        expect((await byToken("POST", ["cms:export"]))[0]).toBe(202)
        expect((await byToken("GET", ["cms:export"]))[0]).toBe(200)
      })

      test("an ask the queue refuses counts as failed, so the next one is taken at once", async () => {
        const start = () => Promise.reject(new Error("no queue"))
        const using: AdminDeps = { ...deps, exports: { ...deps.exports!, start } }
        await expect(call("exports", { method: "POST", using })).rejects.toThrow("no queue")
        expect((await call("exports"))[1]).toMatchObject({ items: [], failed: expect.any(String) })
        expect((await call("exports", { method: "POST" }))[0]).toBe(202)
      })

      test("a file that is not in the store is left out and logged", async () => {
        await store.delete(mediaKey("a"))
        const files = await unpacked(await ask((await exported()).url))
        expect(Object.keys(files).filter((file) => file.startsWith("media/"))).toEqual([])
        expect(warnings).toEqual([
          'cms: the file "m-a" of site "a" is not in the blob store; its export is made without the bytes',
        ])
      })
    })

    describe("delete", () => {
      test("the platform alone deletes a site: it is asked for its export, refuses writes and is restored within the days of grace", async () => {
        for (const user of ["a-admin", "b-admin"])
          expect((await call("platform/a", { user, tenant: "base", method: "DELETE" }))[0]).toBe(403)
        expect((await call("platform/a", { user: "pia", method: "DELETE" }))[0]).toBe(403)
        expect(await statusOf("a")).toBe("active")

        const [status, body] = await platform("a", "DELETE")
        expect([status, body]).toEqual([
          200,
          { id: "a", plan: "free", status: "deleting", removesAt: expect.stringMatching(/^\d{4}-/) },
        ])
        expect(asked.map(({ tenant }) => tenant)).toEqual(["a"])
        expect(await call("menus", { method: "POST", json: { name: "x", items: [] } })).toEqual([
          404,
          { message: UNOWNED },
        ])
        expect((await platform("a", "DELETE"))[1]).toEqual({
          message: 'Site "a" is deleting; only an active or a suspended one is deleted',
        })
        expect((await platform("a", "PATCH", { plan: "free" }))[0]).toBe(409)
        const listed = (await call("platform", { user: "pia", tenant: "base" }))[1].items
        expect(listed.map((site: { id: string; removesAt?: string }) => [site.id, site.removesAt])).toEqual([
          ["a", body.removesAt],
          ["b", undefined],
        ])

        expect((await platform("a", "PATCH", { status: "active" }))[1]).toEqual({
          id: "a",
          plan: "free",
          status: "active",
        })
        expect(await db.first`SELECT deleted_at FROM cms_tenants WHERE id = 'a'`).toEqual({ deleted_at: null })
        const rows = await db.sql<{ tenant_id: string; user_id: string | null }>`
          SELECT tenant_id, user_id FROM cms_audit WHERE action = 'platform' ORDER BY tenant_id, at`
        expect(rows.map(({ tenant_id, user_id }) => [tenant_id, user_id])).toEqual([
          ["a", null],
          ["a", null],
          ["base", "pia"],
          ["base", "pia"],
        ])
      })

      test("an admin of the site gets the export of a deleted one on the base host, and nobody else does", async () => {
        const [, { removesAt }] = await platform("a", "DELETE")
        const listed = async (user: string) => (await call("sites", { user, tenant: "base" }))[1].deleted
        expect(await listed("a-admin")).toEqual([{ id: "a", name: "Site a", removesAt }])
        await makeExports()
        const [{ exportURL }] = await listed("a-admin")
        expect(Object.keys(await unpacked(await ask(exportURL, { tenant: "base" })))).toContain("media/m-a.png")
        for (const user of ["b-admin", "pia"]) expect(await listed(user)).toBeUndefined()
      })

      test("an export that cannot be asked for leaves the delete, and cms:purge asks again", async () => {
        const using: AdminDeps = {
          ...deps,
          exports: { ...deps.exports!, start: () => Promise.reject(new Error("no queue")) },
        }
        expect((await platform("a", "DELETE", {}, using))[0]).toBe(200)
        await purge(1)
        expect(asked.map(({ tenant }) => tenant)).toEqual(["a"])
      })
    })

    describe("cms:purge", () => {
      const deleted = async () => {
        await platform("a", "DELETE")
        await makeExports()
      }

      test("removes nothing before the days of grace are over, and nothing of a site without its export", async () => {
        await deleted()
        const before = await rowsOf("a")
        const files = await blobs()
        await purge(GRACE - 0.01)
        expect([await rowsOf("a"), await blobs(), asked]).toEqual([before, files, []])
        await store.delete(await blobs("a/exports/"))
        await purge(GRACE)
        expect([await rowsOf("a"), asked.length]).toEqual([before, 1])
        const kept = 'cms: site "a" was deleted 30 days ago or more and is kept, since it has no export; '
        const how = ". The platform page can remove it without one"
        expect(warnings).toEqual([`${kept}cms:export is asked for one again${how}`])
        expect(errors).toEqual([])
      })

      test("an archive whose rows were read before the delete does not count, even one named after it", async () => {
        const early = { tenant: "a", name: exportName(new Date(Date.now() + DAY)) }
        await runExport({ db, store, log }, early)
        await platform("a", "DELETE")
        asked = []
        const sites = async () => (await call("sites", { user: "a-admin", tenant: "base" }))[1].deleted
        expect((await sites())[0]).not.toHaveProperty("exportURL")
        const before = await rowsOf("a")
        await purge(GRACE)
        expect([await rowsOf("a"), asked.length]).toEqual([before, 1])
        await makeExports()
        expect((await sites())[0]).toHaveProperty("exportURL")
        await purge(GRACE)
        expect([errors, await left("a")]).toEqual([[], []])
      })

      test("then removes every row, blob and domain of the site, and not one of another or of the app", async () => {
        await deleted()
        const other = await rowsOf("b")
        const files = await blobs("b/")
        await purge(GRACE)
        expect([errors, await left("a"), await blobs("a/")]).toEqual([[], [], ["a/own.txt"]])
        expect([await rowsOf("b"), await blobs("b/")]).toEqual([other, files])
        expect(await useStorage("data").getKeys("cms:")).toEqual(["cms:search:b:posts"])
        const audit = await db.sql<{ user_id: string | null }>`
          SELECT user_id FROM cms_audit WHERE tenant_id = 'base' ORDER BY at`
        expect(audit.map(({ user_id }) => user_id)).toEqual(["pia", null])
        await purge(GRACE)
        expect(await rowsOf("b")).toEqual(other)
      })

      test("the platform role alone has a site removed without an export, once its days of grace are over", async () => {
        setSystemTime(NOW)
        await platform("a", "DELETE")
        const broken: BlobStore = { ...store, put: () => Promise.reject(new Error("too large")) }
        await expect(runExport({ db, store: broken, log }, asked.pop()!)).rejects.toThrow("too large")
        const force = () => platform("a", "DELETE", { withoutExport: true })
        const shown = async () => {
          const [, { items }] = await call("platform", { user: "pia", tenant: "base" })
          return items.map(({ id, exportFailed, removing }: Record<string, unknown>) => [id, exportFailed, removing])
        }
        expect(await shown()).toEqual([
          ["a", true, undefined],
          ["b", undefined, undefined],
        ])
        expect(await force()).toEqual([
          409,
          {
            message:
              'Site "a" can be restored until 2027-01-17T10:00:00.000Z; it is removed without an export only after that',
          },
        ])
        expect((await platform("b", "DELETE", { withoutExport: true }))[1]).toEqual({
          message: 'Site "b" is active; only a deleted one is removed without an export',
        })
        for (const body of [{ withoutExport: "yes" }, { force: true }])
          expect((await platform("b", "DELETE", body))[0]).toBe(400)
        expect(await statusOf("b")).toBe("active")

        setSystemTime(new Date(NOW.getTime() + (GRACE + 1) * DAY))
        const refused = await call("platform/a", {
          user: "a-admin",
          tenant: "base",
          method: "DELETE",
          json: { withoutExport: true },
        })
        expect(refused[0]).toBe(403)
        const answer = [200, { id: "a", plan: "free", status: "deleting", removing: true }]
        expect([await force(), await force()]).toEqual([answer, answer] as never)
        expect((await shown())[0]).toEqual(["a", undefined, true])
        expect((await platform("a", "PATCH", { status: "active" }))[0]).toBe(409)
        const audit = await db.sql<{ user_id: string; detail: unknown }>`
          SELECT user_id, detail FROM cms_audit WHERE tenant_id = 'base' ORDER BY at DESC LIMIT 1`
        expect(audit.map(({ user_id, detail }) => [user_id, readJson(db.dialect, detail)])).toEqual([
          ["pia", { site: "a", withoutExport: true }],
        ])
        await purge(0)
        expect([errors, asked, await left("a"), await blobs("a/")]).toEqual([[], [], [], ["a/own.txt"]])
      })

      test("a table of many rows goes in chunks", async () => {
        await deleted()
        for (let version = 2; version <= 250; version++)
          await insert("cms_revisions", {
            tenant_id: "a",
            collection: "posts",
            entry_id: "hello",
            version,
            entry: json({}),
            created_at: NOW,
          })
        const chunks: number[] = []
        const counting: Database = {
          ...db,
          run: ((strings: TemplateStringsArray, ...values: never[]) => {
            const query = db.run(strings, ...values)
            if (!query.text.startsWith("DELETE FROM cms_revisions ") || !query.text.includes("<= (")) return query
            return query.then((result) => {
              chunks.push(result.changes)
              return result
            })
          }) as unknown as Database["run"],
        }
        await purge(GRACE, { db: counting })
        expect([errors, chunks, await left("a")]).toEqual([[], [100, 100, 50], []])
      })

      test("an export run again, or late, after the purge leaves no archive, and one the purge overtakes neither", async () => {
        await platform("a", "DELETE")
        const run = asked[0]!
        await makeExports()
        await purge(GRACE)
        await runExport({ db, store, log }, run)
        expect(await blobs("a/")).toEqual(["a/own.txt"])

        await platform("b", "DELETE")
        const overtaken: BlobStore = {
          ...store,
          put: async (...given) => {
            const stored = await store.put(...given)
            await db.run`DELETE FROM cms_tenants WHERE id = 'b'`
            return stored
          },
        }
        const late = asked.pop()!
        const stuck: BlobStore = { ...overtaken, delete: () => Promise.reject(new Error("no delete")) }
        await expect(runExport({ db, store: stuck, log }, late)).rejects.toThrow("no delete")
        expect(await blobs("b/exports/")).toHaveLength(1)
        await runExport({ db, store, log }, late)
        expect(await blobs("b/exports/")).toEqual([])
      })

      test("no signup takes the address of a removed site, so nothing that names it is another's", async () => {
        await deleted()
        await purge(GRACE)
        expect(await left("a")).toEqual([])
        const signup = (slug: string) =>
          call("signup", { user: "new", tenant: "base", method: "POST", json: { name: "New", slug } })
        expect(await signup("a")).toEqual([409, { message: "The address a.sites.example.com is taken" }])
        expect((await signup("c"))[0]).toBe(201)
        expect(await left("a")).toEqual([])
      })

      test("a suspended, an active and a restored site are never removed", async () => {
        await deleted()
        await platform("a", "PATCH", { status: "suspended" })
        const before = [await rowsOf("a"), await rowsOf("b")]
        await purge(10 * GRACE)
        expect([await rowsOf("a"), await rowsOf("b")]).toEqual(before)
      })

      test("a site restored after the run read it keeps every row", async () => {
        await deleted()
        const restoring = {
          ...store,
          list: async (options: Parameters<BlobStore["list"]>[0]) => {
            await db.run`UPDATE cms_tenants SET status = 'active', deleted_at = null WHERE id = 'a'`
            return store.list(options)
          },
        }
        const before = await left("a")
        const files = await blobs("a/")
        await purge(GRACE, { store: restoring })
        expect([await left("a"), await blobs("a/")]).toEqual([before, files])
      })

      test("a run stopped halfway, at a table or at the files, cannot be taken back and is finished by the next", async () => {
        await deleted()
        const other = await rowsOf("b")
        const archive = await blobs("a/exports/")
        expect(archive).toHaveLength(1)
        const atTable: Database = {
          ...db,
          run: ((strings: TemplateStringsArray, ...values: never[]) => {
            const query = db.run(strings, ...values)
            if (query.text.startsWith("DELETE FROM cms_menus ")) throw new Error("stopped")
            return query
          }) as Database["run"],
        }
        await purge(GRACE, { db: atTable })
        const stopped = 'cms: site "a" could not be removed; the next cms:purge goes on with it: Error: stopped'
        expect(errors.splice(0)).toEqual([stopped])
        expect(await statusOf("a")).toBe("deleting")
        expect(await left("a")).not.toContain("cms_entries")
        expect(await left("a")).toContain("cms_menus")
        expect([await blobs("a/exports/"), await blobs("a/.media/")]).toEqual([archive, [mediaKey("a")]])
        expect(await platform("a", "PATCH", { status: "active" })).toEqual([
          409,
          { message: 'Site "a" was deleted 30 days ago or more and can no longer be restored' },
        ])

        let deletes = 0
        const atBlobs = {
          ...store,
          delete: (paths: string | string[]) =>
            ++deletes > 1 ? Promise.reject(new Error("stopped")) : store.delete(paths),
        }
        await purge(0, { store: atBlobs })
        expect(errors.splice(0)).toEqual([stopped])
        expect([await left("a"), await blobs("a/.media/"), await blobs("a/exports/")]).toEqual([
          ["cms_tenants"],
          [],
          archive,
        ])

        await purge(0)
        expect([errors, await left("a"), await blobs("a/")]).toEqual([[], [], ["a/own.txt"]])
        expect(await rowsOf("b")).toEqual(other)
        expect(asked).toEqual([])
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
const postgresDatabase = ownDatabase(postgres, "hamur_cms_lifecycle")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_lifecycle")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
