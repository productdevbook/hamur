import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { openFsDriver } from "../../../blob/src/drivers/fs.ts"
import { createBlobStore } from "../../../blob/src/runtime/store.ts"
import type { BlobStore } from "../../../blob/src/types.ts"
import { readMigrations } from "../../../db/src/build/migrations.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { HAMUR_E5589 } from "../../../db/src/diagnostics/HAMUR_E5589.ts"
import type { Connector, ConnectorOptions } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate, migrationStatus, type Migration } from "../../../db/src/runtime/migrate.ts"
import { createOpenedDatabases, type OpenedDatabases } from "../../../db/src/runtime/opened.ts"
import type { Database } from "../../../db/src/types.ts"
import { defineListener, setAppEvents } from "../../../hamur/src/server/app-events.ts"
import { setCdnPurge } from "../../../hamur/src/server/cache.ts"
import { DiagnosticError } from "../../../hamur/src/shared/diagnostic-link.ts"
import type { MdRoot } from "hamur/markdown"
import { CrdtDocument } from "hamur/markdown/internal"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import cmsEvents from "../events.ts"
import { documentFrom } from "../shared-body.ts"
import { fileExists, removeFile } from "../site-file.ts"
import { createCollection, updateCollection } from "./collections.ts"
import { purgeComments, storeComment } from "./comments.ts"
import { createSiteDatabases, schemaOf, siteConnection } from "./databases.ts"
import { runExport } from "./export.ts"
import { CLAIMED } from "./grace.ts"
import { moveMark } from "./form-room.ts"
import { createEntry, deleteEntry, publishEntry, runSitesDue, trashEntry, updateEntry } from "./publish.ts"
import { purgeTenants } from "./purge.ts"
import { recountSite } from "./recount.ts"
import { listRevisions } from "./revisions.ts"
import { sharedOf } from "./shared.ts"
import { finishSignups } from "./tenants.ts"
import { openTyping, senderOf } from "./typing.ts"

const NOW = new Date("2026-12-18T10:00:00.000Z")
const MOUNTS = ["data", "cache"]

let files: Migration[]
let shared: Database
let dir: string
let store: BlobStore
let lines: string[]
const drains: OpenedDatabases[] = []

beforeAll(async () => {
  files = await readMigrations(join(MIGRATIONS_DIR, "sqlite"), "cms")
})
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "cms-databases-"))
  shared = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await migrate(shared, files)
  const driver = openFsDriver({ driver: "fs", base: join(dir, "blobs") }, () => undefined)
  store = createBlobStore(async () => driver)
  for (const mount of MOUNTS) mountStorage(mount, memoryDriver())
  lines = []
})
afterEach(async () => {
  for (const opened of drains.splice(0)) await opened.close()
  await shared.close()
  await rm(dir, { recursive: true, force: true })
})
afterAll(async () => {
  for (const mount of MOUNTS) await unmountStorage(mount)
})

const log = {
  error: (...args: unknown[]) => void lines.push(String(args.at(-1))),
  warn: (line: string) => void lines.push(line),
}

/** The databases of the sites as one instance of the server has them, and how many connections it opened and closed. */
function instance({
  migrations = files,
  apply = false,
  connect = openBunSqlite,
  postgres,
}: {
  migrations?: Migration[]
  apply?: boolean
  connect?: (options: ConnectorOptions) => Connector
  postgres?: { url: string; shared: Database }
} = {}) {
  const count = { opened: 0, closed: 0 }
  const opened = createOpenedDatabases(
    {
      preset: "bun",
      presets: { "bun-sql": ["bun"], "bun-sqlite": ["bun"], "node-sqlite": ["node"] },
      connectors: {
        "bun-sqlite": async () => ({
          default: (options: ConnectorOptions): Connector => {
            const connector = connect(options)
            count.opened++
            return { ...connector, close: () => connector.close().then(() => void count.closed++) }
          },
        }),
        "bun-sql": async () => ({ default: openBunSql }),
      },
    },
    () => undefined,
    () => false,
  )
  drains.push(opened)
  const sites = createSiteDatabases({
    shared: () => postgres?.shared ?? shared,
    open: (name, connection, options) => opened.open(name, connection, options),
    target: postgres ? { kind: "schema", url: postgres.url } : { kind: "file", connector: "bun-sqlite", dir },
    isolated: true,
    migrations: async () => migrations,
    apply,
    migrate,
    migrationStatus,
    fileExists,
    removeFile,
    log: () => log,
  })
  return { sites, count }
}

const fileOf = (id: string) => join(dir, `${id}.sqlite`)

const addSite = (id: string, isolation = "database", deletedAt: Date | null = null) =>
  shared.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at, deleted_at, isolation) values (${id}, ${id}, ${id}, 'free', ${deletedAt ? "deleting" : "active"}, '{}', ${NOW}, ${deletedAt}, ${isolation})`

const addEntry = (db: Database, tenant: string, title: string) =>
  db.run`insert into cms_entries (tenant_id, collection, id, path, status, data, created_at, updated_at) values (${tenant}, 'posts', 'hello', '/hello', 'published', ${JSON.stringify({ title })}, ${NOW}, ${NOW})`

const entriesOf = async (db: Database) =>
  (await db.sql<{ tenant_id: string }>`select tenant_id from cms_entries`).map(({ tenant_id }) => tenant_id)

const textOf = (problem: string) => expect.objectContaining({ text: problem })

test("each site gets a file of its own at the last migration, and its rows are in no other database", async () => {
  const { sites } = instance()
  for (const id of ["one", "two"]) {
    await addSite(id)
    const db = await sites.prepare(id)
    expect(sharedOf(db)).toBe(shared)
    expect((await migrationStatus(db, files)).map(({ state }) => state)).toEqual(files.map(() => "applied"))
    await addEntry(db, id, `of ${id}`)
  }
  expect([existsSync(fileOf("one")), existsSync(fileOf("two"))]).toEqual([true, true])
  expect([await entriesOf(sites.of("one")), await entriesOf(sites.of("two")), await entriesOf(shared)]).toEqual([
    ["one"],
    ["two"],
    [],
  ])
  await sites.prepare("one")
  expect(await entriesOf(await sites.get("one"))).toEqual(["one"])
})

test("the base site and a site kept by rows have the shared database, and one nothing is known of has none", async () => {
  const { sites } = instance()
  await addSite("by-rows", "rows")
  expect([sites.of(), sites.of("base"), await sites.get("base"), await sites.get("by-rows")]).toEqual([
    shared,
    shared,
    shared,
    shared,
  ])
  expect(sites.of("by-rows")).toBe(shared)
  expect(() => sites.of("unread")).toThrow(
    'the database of site "unread" cannot be used: its row in cms_tenants was not read yet',
  )
})

test("a database that is gone is refused and not filled again, and the log says why once", async () => {
  await addSite("gone")
  const { sites } = instance()
  const problem = "its file is not there; restore it from a backup"
  const refusal = `the database of site "gone" cannot be used: ${problem}`
  await expect(sites.get("gone")).rejects.toEqual(textOf(refusal))
  expect([await sites.problemOf("gone"), await sites.problemOf("gone")]).toEqual([problem, problem])
  expect(lines).toEqual([refusal])
  expect(existsSync(fileOf("gone"))).toBe(false)
})

/** Runs `run` with the clock `seconds` from now. */
async function later<T>(seconds: number, run: () => Promise<T>): Promise<T> {
  setSystemTime(new Date(Date.now() + seconds * 1000))
  try {
    return await run()
  } finally {
    setSystemTime()
  }
}

test("a file put back in the place of an empty one is read without a restart", async () => {
  await addSite("back")
  const made = await instance().sites.prepare("back")
  await addEntry(made, "back", "Kept")
  await made.close()
  const backup = join(dir, "back.bak")
  await rename(fileOf("back"), backup)
  await Bun.write(fileOf("back"), "")
  const { sites, count } = instance()
  expect(await sites.problemOf("back")).toBe("it has no tables; restore it from a backup")
  expect(count).toEqual({ opened: 1, closed: 1 })
  await rename(backup, fileOf("back"))
  expect(await sites.problemOf("back")).toBe("it has no tables; restore it from a backup")
  await later(6, async () => expect(await entriesOf(await sites.get("back"))).toEqual(["back"]))
})

test("a site that was ready is checked again before its connection can have closed and opened", async () => {
  await addSite("lost")
  const { sites } = instance()
  await sites.prepare("lost")
  await rm(fileOf("lost"))
  expect(await sites.problemOf("lost")).toBeUndefined()
  await later(51, async () =>
    expect(await sites.problemOf("lost")).toBe("its file is not there; restore it from a backup"),
  )
  expect(existsSync(fileOf("lost"))).toBe(false)
})

const customers = async (path: string) => {
  const db = createDatabase("app", "sqlite", () => openBunSqlite({ name: "app", dialect: "sqlite", path }))
  await db.exec("create table if not exists customers (id text)")
  const tables = await db.sql<{ name: string }>`select name from sqlite_master`
  await db.close()
  return tables.map(({ name }) => name)
}

test("a database the CMS did not make for the site is not used, not filled and not removed", async () => {
  const { sites } = instance()
  await customers(fileOf("app"))
  await addSite("app")
  expect([await sites.isTaken("app"), await sites.isTaken("free")]).toEqual([true, false])
  const refusal = (id: string, problem: string) => textOf(`the database of site "${id}" cannot be used: ${problem}`)
  const problem = "the CMS did not make it for this site"
  await expect(sites.prepare("app")).rejects.toEqual(refusal("app", problem))
  await expect(sites.get("app")).rejects.toEqual(refusal("app", problem))

  await addSite("one")
  await (await sites.prepare("one")).close()
  await addSite("two")
  await Bun.write(fileOf("two"), Bun.file(fileOf("one")))
  await expect(sites.prepare("two")).rejects.toEqual(refusal("two", 'it is the database of site "one"'))

  await expect(sites.use("two", entriesOf)).rejects.toEqual(refusal("two", 'it is the database of site "one"'))

  lines = []
  for (const id of ["app", "two", "one", "never"]) await sites.remove(id)
  expect(["app", "two", "one"].map((id) => existsSync(fileOf(id)))).toEqual([true, true, false])
  expect(await customers(fileOf("app"))).toEqual(["customers"])
  expect(lines).toEqual([
    `cms: the database of the removed site "app" is left in ${fileOf("app")}: ${problem}; delete it yourself if it was the site's`,
    `cms: the database of the removed site "two" is left in ${fileOf("two")}: it is the database of site "one"; delete it yourself if it was the site's`,
  ])
})

test("a connection a pooler gave another search_path runs nothing, and the error names the setting", async () => {
  await addSite("pooled")
  const { sites } = instance({
    connect() {
      throw new DiagnosticError(HAMUR_E5589, { name: "cms:site:pooled", found: "public", expected: '"cms_pooled"' })
    },
  })
  await expect(sites.prepare("pooled")).rejects.toThrow("search_path in track_extra_parameters")
  await Bun.write(fileOf("pooled"), "")
  await expect(sites.get("pooled")).rejects.toEqual(
    textOf('the database of site "pooled" cannot be used: it could not be opened or migrated'),
  )
})

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_cms_sites")
describe.skipIf(!postgres)(
  postgres ? "schemas of Postgres" : "schemas of Postgres (skipped: HAMUR_TEST_POSTGRES_URL is not set)",
  () => {
    test("a site's schema is the one the CMS made for it, and another is neither taken nor dropped", async () => {
      const url = await postgresDatabase()
      const common = createDatabase("default", "postgres", () =>
        openBunSql({ name: "default", dialect: "postgres", url }),
      )
      try {
        const migrations = await readMigrations(join(MIGRATIONS_DIR, "postgres"), "cms")
        const { sites } = instance({ migrations, postgres: { url, shared: common } })
        const long = "a".repeat(63)
        for (const id of ["shop", long]) {
          const db = await sites.prepare(id)
          expect((await migrationStatus(db, migrations)).every(({ state }) => state === "applied")).toBe(true)
          expect(await db.first`select current_schema() as stands`).toEqual({ stands: schemaOf(id).slice(1, -1) })
          await sites.prepare(id)
          expect(await instance({ migrations, postgres: { url, shared: common } }).sites.problemOf(id)).toBeUndefined()
        }
        expect(await common.sql`select tablename from pg_tables where schemaname = 'public'`).toEqual([])

        await common.exec('create schema "cms_app"; create table "cms_app".customers (id text)')
        expect([await sites.isTaken("app"), await sites.isTaken("free")]).toEqual([true, false])
        await expect(sites.prepare("app")).rejects.toEqual(
          textOf('the database of site "app" cannot be used: the CMS did not make it for this site'),
        )
        for (const id of ["app", "shop", long, "never"]) await sites.remove(id)
        expect(
          await common.sql`select nspname from pg_namespace where nspname like 'cms%' or nspname like 'AAA%'`,
        ).toEqual([{ nspname: "cms_app" }])
        expect(await common.sql`select tablename from pg_tables where schemaname = 'cms_app'`).toEqual([
          { tablename: "customers" },
        ])
        expect(lines).toEqual([
          'cms: the database of the removed site "app" is left in the schema "cms_app": the CMS did not make it for this site; delete it yourself if it was the site\'s',
        ])
      } finally {
        for (const opened of drains.splice(0)) await opened.close()
        await common.close()
      }
    })
  },
)

test("a listener that outlives the sweep still takes its event out of the site's own database", async () => {
  await addSite("slow")
  const db = await instance().sites.prepare("slow")
  const writer = { db, tenant: "slow", user: "ada", now: new Date(), announce: async () => {} }
  await createEntry(writer, "posts", { id: "a", path: "/a", data: { title: "A" }, body: ["root", {}] })
  await publishEntry(writer, "posts", "a", { version: 1 })
  const end = Promise.withResolvers<void>()
  let ran = 0
  setAppEvents({
    events: [async () => ({ default: cmsEvents })],
    listeners: [
      {
        name: "slow",
        on: "cms.published",
        queue: false,
        load: async () => ({
          default: defineListener({
            on: "cms.published",
            run() {
              ran++
              return end.promise
            },
          }),
        }),
      },
    ],
  })
  try {
    const owed = async () => (await db.sql`select id from cms_retries where what = 'listeners'`).length
    const { sites, count } = instance()
    expect(await runSitesDue(sites, log, { listenerWait: 5 })).toBe(true)
    expect([ran, await owed(), count.opened - count.closed]).toEqual([1, 1, 1])
    end.resolve()
    for (let i = 0; i < 200 && count.closed < count.opened; i++) await Bun.sleep(5)
    expect([ran, await owed(), count.opened - count.closed, lines]).toEqual([1, 0, 0, []])
  } finally {
    setAppEvents({ events: [], listeners: [] })
  }
})

test("a change of who reads a collection is kept in the site's own database, where cms:due announces it until that worked", async () => {
  await addSite("one")
  const { sites } = instance()
  const db = await sites.prepare("one")
  const writer = { db, tenant: "one", user: "ada", app: [] }
  const page = { type: "page" as const, singleton: false, schema: { type: "object" } }
  await createCollection(writer, "events", page)
  let isDown = true
  setCdnPurge(async (_tags, _mode, fail) => {
    if (isDown) fail(new Error("the CDN answered 500"))
  })
  try {
    const current = { name: "events", version: 1, read: "everyone" as const, ...page }
    await updateCollection(writer, current, 1, { ...page, read: "signedIn" })
    const kept = (from: Database) => from.sql`select tenant_id, what from cms_retries`
    expect([await kept(db), await kept(shared)]).toEqual([[{ tenant_id: "one", what: "collection" }], []])
    expect(await db.sql`select read_by from cms_collections`).toEqual([{ read_by: "signedIn" }])
    isDown = false
    await db.run`update cms_retries set next_at = ${new Date(0)}`
    expect(await runSitesDue(sites, log)).toBe(true)
    expect([await kept(db), lines]).toEqual([[], []])
  } finally {
    setCdnPurge(undefined)
  }
})

test("a site behind the code is refused until it is migrated, and db.migrate applies it when the site is asked for", async () => {
  await addSite("behind")
  await instance({ migrations: files.slice(0, -2) }).sites.prepare("behind")
  const { sites } = instance()
  await expect(sites.get("behind")).rejects.toEqual(
    textOf(
      'the database of site "behind" cannot be used: 2 migrations are not applied to it; run hamur cms migrate --all-tenants',
    ),
  )
  const applying = instance({ apply: true }).sites
  expect((await migrationStatus(await applying.get("behind"), files)).every(({ state }) => state === "applied")).toBe(
    true,
  )
  expect(await instance().sites.problemOf("behind")).toBeUndefined()
})

test("a migration changed after it was applied closes the site where the server migrates, as it stops the shared database", async () => {
  await addSite("edited")
  await instance().sites.prepare("edited")
  const migrations = files.with(-1, { ...files.at(-1)!, checksum: "of another file" })
  expect(await instance({ migrations, apply: true }).sites.problemOf("edited")).toBe(
    "it could not be opened or migrated",
  )
  expect(await instance({ migrations }).sites.problemOf("edited")).toBeUndefined()
})

test("a site that is suspended while the sweep runs publishes nothing until it is active again", async () => {
  setAppEvents({ events: [async () => ({ default: cmsEvents })], listeners: [] })
  await addSite("paused")
  const { sites } = instance()
  const db = await sites.prepare("paused")
  const writer = { db, tenant: "paused", user: "ada", now: new Date(), announce: async () => {} }
  await createEntry(writer, "posts", { id: "a", path: "/a", data: { title: "A" }, body: ["root", {}] })
  await db.run`update cms_entries set status = 'scheduled', published_at = ${new Date(Date.now() - 1000)}`
  const sweepWith = async (status: string) => {
    const each: typeof sites.each = (sweep, run) =>
      sites.each(sweep, async (own, tenant, keep) => {
        await shared.run`update cms_tenants set status = ${status} where id = 'paused'`
        await run(own, tenant, keep)
      })
    expect(await runSitesDue({ each }, log)).toBe(true)
    return (await db.first<{ status: string }>`select status from cms_entries`)!.status
  }
  expect(await sweepWith("suspended")).toBe("scheduled")
  await shared.run`update cms_tenants set status = 'active' where id = 'paused'`
  expect([await sweepWith("active"), lines]).toEqual(["published", []])
  setAppEvents({ events: [], listeners: [] })
})

test("a sweep goes on without a site that takes too long, whose database stays open until it is done", async () => {
  const ids = ["w1", "w2", "w3", "w4", "w5"]
  for (const id of ids) {
    await addSite(id)
    await instance().sites.prepare(id)
  }
  const { sites, count } = instance()
  const lock = Promise.withResolvers<void>()
  const ran: string[] = []
  await sites.each({ what: "cms:test", wait: 1000 }, async (_db, tenant) => {
    if (tenant === "w1") await lock.promise
    ran.push(tenant)
  })
  expect(ran.toSorted()).toEqual(ids.slice(1))
  expect(lines).toEqual(['cms: cms:test of site "w1" is not done after 1 s; the other sites go on'])
  expect(count.opened - count.closed).toBe(1)
  lock.resolve()
  for (let i = 0; i < 200 && count.closed < count.opened; i++) await Bun.sleep(5)
  expect([ran.at(-1), count.opened - count.closed]).toEqual(["w1", 0])
})

test("signups that fail slowly do not keep the sweep from the ones after them", async () => {
  for (const id of ["f1", "f2", "f3"]) {
    await addSite(id)
    await shared.run`insert into cms_domains (host, tenant_id, verify_token, verified_at, is_primary) values (${id + ".test"}, ${id}, 't', ${NOW}, 1)`
  }
  await shared.run`update cms_tenants set status = 'provisioning'`
  const asked: string[] = []
  const sweep = async () => {
    try {
      await finishSignups(shared, log, async (id) => {
        asked.push(id)
        setSystemTime(new Date(Date.now() + 10_000))
        if (id !== "f3") throw new Error("the database is locked")
      })
    } finally {
      setSystemTime()
    }
    return asked.splice(0)
  }
  expect([await sweep(), await sweep(), await sweep()]).toEqual([
    ["f1", "f2"],
    ["f3", "f1"],
    ["f3", "f2"],
  ])
})

test("a sweep goes over every site, says which failed, and closes what it opened", async () => {
  const ids = ["s1", "s2", "s3", "s4", "s5", "s6"]
  const { sites, count } = instance()
  for (const id of ids) {
    await addSite(id)
    if (id !== "s2") await instance().sites.prepare(id)
  }
  await addSite("s7", "rows")
  await Bun.write(fileOf("s2"), "no database ".repeat(200))
  const ran: string[] = []
  const next = await sites.each({ what: "cms:test" }, async (db, tenant) => {
    ran.push(tenant)
    if (tenant === "s5") throw new Error("of one site")
    expect(await entriesOf(db)).toEqual([])
  })
  expect([next, ran.toSorted()]).toEqual([undefined, ["s1", "s3", "s4", "s5", "s6"]])
  expect(lines.toSorted()).toEqual([
    'cms: cms:test of site "s5" failed; the other sites went on',
    'the database of site "s2" cannot be used: it could not be opened or migrated',
  ])
  expect(count.opened).toBeGreaterThan(0)
  expect(count.closed).toBe(count.opened)
})

test("a sweep that is stopped answers where the next one goes on", async () => {
  const ids = ["t1", "t2", "t3", "t4", "t5", "t6"]
  const { sites } = instance()
  for (const id of ids) {
    await addSite(id)
    await sites.prepare(id)
  }
  const ran: string[] = []
  const stop = new AbortController()
  const after = await sites.each({ what: "cms:test", signal: stop.signal }, async (_db, tenant) => {
    ran.push(tenant)
    stop.abort()
  })
  expect([after, ran.toSorted()]).toEqual(["t4", ids.slice(0, 4)])
  expect(await sites.each({ what: "cms:test", after }, async (_db, tenant) => void ran.push(tenant))).toBeUndefined()
  expect(ran.toSorted()).toEqual(ids)
})

test("what a sweep does with one site keeps the connection a request opened", async () => {
  await addSite("busy")
  const { sites, count } = instance()
  await sites.prepare("busy")
  expect(count).toEqual({ opened: 1, closed: 0 })
  await sites.use("busy", entriesOf)
  expect(count).toEqual({ opened: 1, closed: 0 })
})

test("a Postgres connection gives each site a schema, and an id that is no label opens nothing", () => {
  const url = "postgres://app:secret@db.example.com/app"
  expect(siteConnection({ kind: "schema", url }, "a-b")).toEqual({
    connector: "bun-sql",
    url,
    searchPath: '"cms_a-b"',
    max: 3,
  })
  const long = "a".repeat(63)
  expect([schemaOf("a".repeat(59)), schemaOf(long)]).toEqual([`"cms_${"a".repeat(59)}"`, `"${long.toUpperCase()}"`])
  for (const id of ["../a", 'a"; drop schema public; --', ""])
    expect(() => siteConnection({ kind: "schema", url }, id)).toThrow("its id is no name of a file")
  expect(() => siteConnection(undefined, "a")).toThrow("this preset opens no database per site")
})

test("the counts of a site are those of its own rows, kept beside them", async () => {
  await addSite("counted")
  const { sites } = instance()
  const db = await sites.prepare("counted")
  await addEntry(db, "counted", "One")
  await recountSite({ db, limits: {}, log }, "counted")
  const usage = (from: Database) => from.sql`select metric, value from cms_usage where tenant_id = 'counted'`
  expect([await usage(db), await usage(shared)]).toEqual([[{ metric: "entries", value: 1 }], []])
  expect(lines).toEqual([])
})

const addForm = (db: Database, tenant: string, name: string) =>
  db.run`insert into cms_collections (tenant_id, name, "schema", type, created_at, updated_at) values (${tenant}, ${name}, '{}', 'data', ${NOW}, ${NOW})`

test("the comments of a site, how full it is and their purge are in its own database", async () => {
  await addSite("talk")
  const db = await instance().sites.prepare("talk")
  const site = { db, tenant: "talk" }
  const comment = {
    entry: { collection: "posts", id: "hello" },
    name: "Ada",
    typed: true,
    body: ["root", {}, ["p", {}, "Hello"]] as Parameters<typeof storeComment>[1]["body"],
    status: "pending" as const,
    address: "visitor",
    secret: "secret",
    now: NOW,
  }
  expect((await storeComment(site, comment)).result).toBe("stored")
  const held = async (from: Database) => (await from.sql`select id from cms_comments`).length
  expect([await held(db), await held(shared)]).toEqual([1, 0])

  for (const form of [undefined, "contact"]) {
    if (form) await addForm(db, "talk", form)
    const mark = { tenant: "talk", metric: form ?? "comments:pending", ...(form ? { form } : {}) }
    expect([await moveMark(db, mark, 0, 80), await moveMark(db, mark, 0, 80)]).toEqual([true, false])
  }
  expect(await moveMark(db, { tenant: "nobody", metric: "comments:pending" }, 0, 80)).toBe(false)
  expect([
    await db.sql`select tenant_id, metric, value from cms_usage order by metric`,
    await shared.sql`select metric from cms_usage`,
  ]).toEqual([
    [
      { tenant_id: "talk", metric: "comments:pending", value: 80 },
      { tenant_id: "talk", metric: "contact", value: 80 },
    ],
    [],
  ])

  await purgeComments({ db, log, now: new Date(NOW.getTime() + 400 * 86_400_000) })
  expect([await held(db), lines]).toEqual([0, []])
})

test("what several type in one body is kept, named and deleted in the database of the site, whose members the shared one has", async () => {
  await addSite("typed")
  const { sites } = instance()
  const db = await sites.prepare("typed")
  for (const user of ["ada", "bob"])
    await shared.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('typed', ${user}, 'editor', ${NOW})`
  const writer = { db, tenant: "typed", user: "ada", now: NOW, announce: async () => {} }
  const text: MdRoot = ["root", {}, ["p", {}, "Hello"]]
  await createEntry(writer, "posts", { id: "a", path: "/a", data: { title: "A" }, body: text })
  const entry = { tenant: "typed", collection: "posts", id: "a" }
  const { doc } = await openTyping(db, entry, { version: 1, body: text }, async () => false)
  const document = new CrdtDocument(`${await senderOf("bob", "tab-of-bob")}.0`)
  document.apply(documentFrom(text))
  const { ops } = document.edit((draft) => draft.type(draft.blocks()[0]!.id, 5, [{ text: "!", marks: {} }]))
  await updateEntry(writer, "posts", "a", { version: 1, typing: { doc, changes: ops } })
  expect(JSON.parse((await db.first<{ body: string }>`select body from cms_entries`)!.body)).toEqual([
    "root",
    {},
    ["p", {}, "Hello!"],
  ])
  const { items } = await listRevisions(db, entry)
  expect(items.map(({ version, author, with: others }) => [version, author, others])).toEqual([
    [2, "ada", ["bob"]],
    [1, "ada", undefined],
  ])
  const versions = (of: Database) => of.sql`select version from cms_typing order by version`
  expect([await versions(db), await versions(shared)]).toEqual([[{ version: 1 }, { version: 2 }], []])
  await trashEntry(writer, "posts", "a", { version: 2 })
  await deleteEntry(writer, "posts", "a", { version: 3 })
  expect(await versions(db)).toEqual([])
})

test("an export holds the rows of both databases", async () => {
  await addSite("moving")
  const db = await instance().sites.prepare("moving")
  await addEntry(db, "moving", "Own title")
  await shared.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('moving', 'ada', 'admin', ${NOW})`
  for (const [from, id] of [
    [shared, "shared-row"],
    [db, "own-row"],
  ] as const)
    await from.run`insert into cms_audit (tenant_id, id, at, action) values ('moving', ${id}, ${NOW}, 'update')`
  await runExport({ db, store, log }, { tenant: "moving", name: "2026-12-18T10-00-00-000Z.tar.gz" })
  const [path] = await Array.fromAsync(new Bun.Glob("objects/**/*.data").scan({ cwd: join(dir, "blobs") }))
  const archive = new TextDecoder().decode(Bun.gunzipSync(await Bun.file(join(dir, "blobs", path!)).bytes()))
  for (const part of ['"isolation":"database"', '"user_id":"ada"', "Own title", "shared-row", "own-row"])
    expect(archive).toContain(part)
})

test("a site past its days of grace goes with its database, and one whose file is damaged goes without it", async () => {
  const { sites } = instance()
  for (const id of ["left", "damaged", "stays"]) await addSite(id, "database", id === "stays" ? null : CLAIMED)
  await sites.prepare("left")
  await sites.prepare("stays")
  await Bun.write(fileOf("damaged"), "no database ".repeat(200))
  await purgeTenants({
    db: shared,
    exports: { store: () => store, start: async () => {} },
    databases: sites,
    graceDays: 30,
    log,
  })
  expect(["left", "damaged", "stays"].map((id) => existsSync(fileOf(id)))).toEqual([false, true, true])
  expect(["-wal", "-shm"].map((end) => existsSync(fileOf("left") + end))).toEqual([false, false])
  expect(await shared.sql`select id from cms_tenants`).toEqual([{ id: "stays" }])
  expect(lines).toEqual([
    'cms: the collections of the removed site "damaged" could not be read from its database; their cached answers end by themselves',
    `cms: the database of the removed site "damaged" is left in ${fileOf("damaged")}: it could not be read; delete it yourself if it was the site's`,
  ])
})

test("a database that cannot be made now is made by the next try", async () => {
  const { sites } = instance()
  await addSite("unmade")
  await mkdir(fileOf("unmade"))
  await expect(sites.prepare("unmade")).rejects.toThrow()
  await rm(fileOf("unmade"), { recursive: true })
  expect((await migrationStatus(await sites.prepare("unmade"), files)).every(({ state }) => state === "applied")).toBe(
    true,
  )
})
