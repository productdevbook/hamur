import { afterAll, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { configureAppKey } from "../../../../hamur/src/server/crypto/app-key.ts"
import { derivedCode } from "../../../../hamur/src/server/crypto/derived-code.ts"
import { createEvent, setServerLogger } from "../../../../hamur/src/server/event.ts"
import { memoryDriver } from "../../../../hamur/src/server/storage/drivers/memory.ts"
import { createConsoleSink, createLogger } from "../../../../hamur/src/log/index.ts"
import { mountStorage, unmountStorage } from "../../../../hamur/src/server/storage/index.ts"
import { setAuthz } from "../../../../hamur/src/server/authz/define.ts"
import openBunSql from "../../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../../db/src/runtime/database.ts"
import { migrate } from "../../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../../db/src/types.ts"
import type { StandardSchemaV1 } from "hamur/server"
import { MIGRATIONS_DIR } from "../../build/migrations.ts"
import { useCmsPolicies } from "../../../../../tests/utils/cms-policies.ts"
import { ownDatabase } from "../../../../../tests/utils/own-database.ts"
import { answerAdminApi } from "./api.ts"
import { answerAdminPage } from "./shell.ts"
import type { AdminDeps } from "./types.ts"

const titled: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) =>
      typeof (value as { title?: unknown }).title === "string" ? { value } : { issues: [{ message: "Required" }] },
  },
}

let db: Database
let announced: unknown[] = []

const deps: AdminDeps = {
  admin: {
    path: "/admin",
    baseURL: "/",
    trailingSlash: "ignore",
    assets: { styles: [] },
    collections: [
      { name: "authors", type: "data", schema: {} },
      { name: "docs", type: "page", schema: {} },
      { name: "pages", type: "page", schema: {} },
      { name: "posts", type: "page", schema: {} },
    ],
  },
  schemas: { pages: titled, posts: titled },
  mixed: { collections: ["docs"], files: async () => [], maxRows: 10 },
  appCollections: ["authors", "docs", "pages", "posts"],
  db: () => db,
  user: async (event) => event.request.headers.get("x-user") ?? undefined,
  tenant: (event) => event.request.headers.get("x-tenant") ?? "base",
  site: () => ({ name: "Example" }),
  login: "/login",
  announce: async (one) => void announced.push(one),
  setupCode: () => derivedCode("hamur-cms-setup"),
}
const { setupCode: _, ...dev } = deps

interface Asked {
  user?: string | undefined
  tenant?: string
  using?: AdminDeps
}

function eventOf(path: string, { user, tenant = "base" }: Asked, method = "GET", json?: unknown) {
  const headers = new Headers({ "x-tenant": tenant, "sec-fetch-site": "same-origin" })
  if (user) headers.set("x-user", user)
  if (json !== undefined) headers.set("content-type", "application/json")
  const body = json === undefined ? {} : { body: JSON.stringify(json) }
  return createEvent(new Request(`https://example.com${path}`, { method, headers, ...body }))
}

async function call(method: string, path: string, json: unknown, asked: Asked = {}): Promise<[number, any]> {
  const event = eventOf(`/admin/api/${path}`, { user: "ada", ...asked }, method, json)
  const response = await answerAdminApi(event, asked.using ?? deps)
  return [response.status, await response.json()]
}

const setUp = async (body: Record<string, unknown> = {}, asked: Asked = {}) =>
  call("POST", "setup", { name: "Ada's site", code: await deps.setupCode!(), ...body }, asked)

async function page(path: string, asked: Asked = {}): Promise<[number, string]> {
  const response = await answerAdminPage(eventOf(path, { user: "ada", ...asked }), asked.using ?? deps)
  return [response.status, response.headers.get("location") ?? (await response.text())]
}

const enroll = (user: string, role: string) =>
  db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('base', ${user}, ${role}, ${new Date()})`

const sites = () => db.sql`select id, slug, name, plan, status from cms_tenants`
const members = () => db.sql`select tenant_id, user_id, role from cms_memberships order by user_id`
/** Postgres answers a `bigint` as text. */
const entries = async () =>
  (
    await db.sql<{
      version: number | string
    }>`select collection, id, path, status, version from cms_entries order by collection`
  ).map((row) => ({ ...row, version: Number(row.version) }))

const MADE: [number, unknown] = [201, { url: "/admin" }]
const GONE: [number, unknown] = [404, { message: "Not Found" }]
const REFUSED = "This site has members already; only an admin of them may set it up."
const WRONG: [number, unknown] = [
  403,
  { message: "The setup code is wrong. The server writes it to its log when this page is opened." },
]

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
})

async function migrationsOf(dialect: Dialect) {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

const TABLES = ["tenants", "memberships", "menus", "menu_writes", "entries", "revisions", "audit", "usage"]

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
      announced = []
      for (const table of TABLES) await db.exec(`delete from cms_${table}`)
    })

    test("on a fresh database the wizard makes the base site, its admin and the sample content, published, and the settings then save", async () => {
      expect(await page("/admin")).toEqual([302, "/admin/setup"])
      const [status, html] = await page("/admin/setup")
      expect(status).toBe(200)
      expect(html).toContain("<title>Set up this site</title>")
      expect(html).toContain('{"base":"/admin","setup":{"code":true,"sample":true}}')
      expect(await setUp({ name: "  Ada's site ", sample: true })).toEqual(MADE)
      expect(await sites()).toEqual([{ id: "base", slug: "base", name: "Ada's site", plan: "free", status: "active" }])
      expect(await members()).toEqual([{ tenant_id: "base", user_id: "ada", role: "admin" }])
      expect(await entries()).toMatchObject([
        { collection: "pages", id: "index", path: "/", status: "published" },
        { collection: "posts", id: "welcome", path: "/posts/welcome", status: "published" },
      ])
      const audit = await db.sql<{ action: string }>`select action from cms_audit where user_id = 'ada'`
      expect(audit.map(({ action }) => action).sort()).toEqual([
        "create",
        "create",
        "menu",
        "publish",
        "publish",
        "setup",
      ])
      expect(announced).toContainEqual({ tenant: "base", collection: "pages", id: "index", version: 2 })
      const usage = await db.sql<{ metric: string; value: number | string }>`select metric, value from cms_usage`
      expect(Object.fromEntries(usage.map(({ metric, value }) => [metric, Number(value)]))).toEqual({
        entries: 2,
        users: 1,
      })
      expect(await call("GET", "c/pages/index", undefined)).toMatchObject([
        200,
        { entry: { data: { title: "Ada's site" } }, status: "published" },
      ])
      expect(await call("GET", "menus", undefined)).toMatchObject([
        200,
        { items: [{ name: "main", items: [{ label: "Home", entry: "pages/index" }] }] },
      ])
      const feeds = [{ path: "/feed.xml", collections: ["posts"] }]
      expect((await call("PATCH", "settings", { version: 0, feeds }))[0]).toBe(200)
    })

    test("before it an admin's first settings save is the 404 of a site without a row", async () => {
      await enroll("ada", "admin")
      const save = () => call("PATCH", "settings", { version: 0, feeds: [] })
      expect(await save()).toEqual([404, { message: 'site "base" has no row in cms_tenants to keep settings in' }])
      expect(await setUp()).toEqual(MADE)
      expect((await save())[0]).toBe(200)
    })

    test("once the row is there the page and the API are 404 for everyone, and without sample content nothing else is written", async () => {
      expect(await setUp()).toEqual(MADE)
      expect([await entries(), await db.sql`select id from cms_menus`]).toEqual([[], []])
      for (const user of ["ada", "eve", undefined])
        expect(await page("/admin/setup", { user })).toEqual([404, "Not Found"])
      for (const user of ["ada", "eve"]) expect(await setUp({}, { user })).toEqual(GONE)
      expect(await page("/admin", { user: "eve" })).toEqual([403, "You are not a member of this site."])
      expect((await page("/admin"))[0]).toBe(200)
    })

    test("the base site counts what it holds, and no plan limits it", async () => {
      const using: AdminDeps = { ...deps, limits: { free: { entries: 1, users: 1 }, small: { entries: 1 } } }
      expect(await setUp({ sample: true }, { using })).toEqual(MADE)
      expect((await call("POST", "c/posts", { id: "third", data: { title: "Third" } }, { using }))[0]).toBe(201)
      expect(await call("GET", "settings", undefined, { using })).toMatchObject([
        200,
        { usage: { entries: { value: 3 }, users: { value: 1 } } },
      ])
      expect(JSON.stringify((await call("GET", "settings", undefined, { using }))[1])).not.toContain("limit")
    })

    test("needs a session and the base site", async () => {
      expect(await page("/admin/setup", { user: undefined })).toEqual([302, "/admin/sign-in?redirect=%2Fadmin%2Fsetup"])
      expect((await setUp({}, { user: "" }))[0]).toBe(401)
      expect(await setUp({}, { tenant: "a" })).toEqual(GONE)
      expect(await page("/admin/setup", { tenant: "a" })).toEqual([404, "Not Found"])
      expect((await page("/admin", { tenant: "a" }))[0]).toBe(403)
      expect(await sites()).toEqual([])
    })

    test("a wrong or missing code makes nothing, and one user guesses ten times an hour", async () => {
      for (const code of [undefined, "", 7, "0".repeat(32)]) expect(await setUp({ code })).toEqual(WRONG)
      for (let at = 4; at < 10; at++) expect(await setUp({ code: "x" })).toEqual(WRONG)
      expect((await setUp())[0]).toBe(429)
      expect([await sites(), await members()]).toEqual([[], []])
      expect(await setUp({}, { user: "bob" })).toEqual(MADE)
    })

    test("hamur dev asks for no code", async () => {
      expect((await page("/admin/setup", { using: dev }))[1]).toContain('"setup":{"code":false,"sample":true}')
      expect(await setUp({ code: undefined }, { using: dev })).toEqual(MADE)
    })

    test("the page writes the code to the log at every level but silent, once a minute, and a page that asks for none does not", async () => {
      const logged: string[] = []
      setServerLogger(createLogger({ level: "fatal", sink: { write: (record) => void logged.push(record.msg) } }))
      try {
        setSystemTime(new Date("2030-01-01T00:00:00Z"))
        await page("/admin/setup", { using: dev })
        expect(logged).toEqual([])
        await page("/admin/setup")
        await page("/admin/setup")
        const line = `cms: this site is not set up yet; its setup code is ${await deps.setupCode!()}`
        expect(logged).toEqual([line])
        setSystemTime(new Date("2030-01-01T00:01:00Z"))
        await page("/admin/setup")
        expect(logged).toEqual([line, line])
      } finally {
        setSystemTime()
        setServerLogger(createLogger({ sink: createConsoleSink("json") }))
      }
    })

    test("of users who run it at once one is the admin", async () => {
      const users = ["u1", "u2", "u3", "u4"]
      const answers = await Promise.all(users.map((user) => setUp({ sample: true }, { user })))
      expect(answers.map(([status]) => status).sort()).toEqual([201, 404, 404, 404])
      const winner = users[answers.findIndex(([status]) => status === 201)]!
      expect(await members()).toEqual([{ tenant_id: "base", user_id: winner, role: "admin" }])
      expect(await entries()).toHaveLength(2)
      expect(await sites()).toMatchObject([{ id: "base", status: "active" }])
    })

    test("a site that has members is set up by an admin of them or the platform role, whose own admin page stays", async () => {
      await enroll("bob", "editor")
      await enroll("cy", "admin")
      for (const user of ["bob", "eve"]) {
        expect(await page("/admin/setup", { user })).toEqual([403, REFUSED])
        expect(await setUp({}, { user })).toEqual([403, { message: REFUSED }])
      }
      expect((await page("/admin", { user: "bob" }))[0]).toBe(200)
      expect((await page("/admin", { user: "cy" }))[1]).toContain("<title>Admin</title>")
      const using: AdminDeps = { ...deps, users: (ids) => ids.map((id) => ({ id, platform: id === "pia" })) }
      expect((await page("/admin/setup", { user: "pia", using }))[0]).toBe(200)
      expect(await setUp({}, { user: "cy" })).toEqual(MADE)
      expect(await members()).toMatchObject([
        { user_id: "bob", role: "editor" },
        { user_id: "cy", role: "admin" },
      ])
    })

    test("a site with entries is set up without sample content", async () => {
      await enroll("ada", "admin")
      expect((await call("POST", "c/posts", { id: "mine", data: { title: "Mine" } }))[0]).toBe(201)
      expect((await page("/admin/setup"))[1]).toContain('"setup":{"code":true,"sample":false}')
      expect(await setUp({ sample: true })).toEqual([
        409,
        { message: "This site has entries already; set it up without the sample content" },
      ])
      expect(await sites()).toEqual([])
      expect(await setUp()).toEqual(MADE)
      expect(await entries()).toMatchObject([{ id: "mine", status: "draft" }])
    })

    test("a batch that fails leaves nothing, and one whose answer is lost goes on", async () => {
      const broken = (after: boolean) =>
        new Proxy(db, {
          get: (target, key) =>
            key === "batch"
              ? async (statements: Parameters<Database["batch"]>[0]) => {
                  if (after) await target.batch(statements)
                  throw new Error("connection lost")
                }
              : Reflect.get(target, key),
        })
      await expect(setUp({}, { using: { ...deps, db: () => broken(false) } })).rejects.toThrow("connection lost")
      expect([await sites(), await members()]).toEqual([[], []])
      expect(await setUp({}, { using: { ...deps, db: () => broken(true) } })).toEqual(MADE)
      expect(await sites()).toMatchObject([{ id: "base", status: "active" }])
    })

    test("sample content that fails halfway is run again by the same user alone, without the code, and written once", async () => {
      let calls = 0
      const refusing: StandardSchemaV1 = {
        "~standard": {
          version: 1,
          vendor: "test",
          // the two titles it is asked about pass, the write does not
          validate: (value) => (++calls <= 2 ? { value } : { issues: [{ message: "Not now" }] }),
        },
      }
      const using: AdminDeps = { ...deps, schemas: { pages: titled, posts: refusing } }
      expect((await setUp({ sample: true }, { using }))[0]).toBe(422)
      expect(await sites()).toMatchObject([{ status: "provisioning" }])
      expect(await entries()).toMatchObject([{ collection: "pages", id: "index", status: "published" }])
      expect(await setUp({ sample: true }, { user: "eve" })).toEqual(GONE)
      expect(await page("/admin/setup", { user: "eve" })).toEqual([404, "Not Found"])
      expect(await page("/admin")).toEqual([302, "/admin/setup"])
      expect((await page("/admin/setup"))[1]).toContain('"setup":{"name":"Ada\'s site","code":false,"sample":true}')
      expect(await setUp({ name: "Ada", code: undefined, sample: true })).toEqual(MADE)
      expect(await sites()).toMatchObject([{ name: "Ada", status: "active" }])
      expect(await entries()).toMatchObject([
        { collection: "pages", id: "index", status: "published", version: 2 },
        { collection: "posts", id: "welcome", status: "published" },
      ])
      expect(await db.sql`select name from cms_menus`).toEqual([{ name: "main" }])
    })

    test("a collection that refuses the title of its own sample entry gets none, and the setup completes", async () => {
      const titles = (takes: (title: string) => boolean): StandardSchemaV1 => ({
        "~standard": {
          version: 1,
          vendor: "test",
          validate: (value) =>
            takes((value as { title: string }).title) ? { value } : { issues: [{ message: "Refused" }] },
        },
      })
      const long = titles((title) => title.length >= 8)
      const using: AdminDeps = { ...deps, schemas: { pages: titled, posts: long } }
      expect(await setUp({ sample: true }, { using })).toEqual(MADE)
      expect(await entries()).toMatchObject([{ collection: "pages", id: "index", status: "published" }])
      for (const table of TABLES) await db.exec(`delete from cms_${table}`)
      const short = titles((title) => title.length < 8)
      expect(await setUp({ sample: true }, { using: { ...deps, schemas: { pages: long, posts: short } } })).toEqual(
        MADE,
      )
      expect(await entries()).toMatchObject([
        { collection: "pages", id: "index", path: "/" },
        { collection: "posts", id: "welcome", path: "/posts/welcome" },
      ])
    })

    test("the name is checked as a signup's, and sample is true or false", async () => {
      for (const name of ["", "  ", "a\nb", "a".repeat(101), 1, undefined]) expect((await setUp({ name }))[0]).toBe(400)
      expect(await setUp({ sample: "yes" })).toEqual([400, { message: 'sample must be true or false (got "yes")' }])
      expect(await sites()).toEqual([])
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
const postgresDatabase = ownDatabase(postgres, "hamur_cms_setup")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_setup")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
