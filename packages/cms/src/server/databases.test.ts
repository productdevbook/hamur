import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { openFsDriver } from "../../../blob/src/drivers/fs.ts"
import { createBlobStore } from "../../../blob/src/runtime/store.ts"
import type { BlobStore } from "../../../blob/src/types.ts"
import { readMigrations } from "../../../db/src/build/migrations.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import type { Connector, ConnectorOptions } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate, migrationStatus, type Migration } from "../../../db/src/runtime/migrate.ts"
import { createOpenedDatabases, type OpenedDatabases } from "../../../db/src/runtime/opened.ts"
import type { Database } from "../../../db/src/types.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { removeFile } from "../site-file.ts"
import { createSiteDatabases, schemaOf, siteConnection } from "./databases.ts"
import { runExport } from "./export.ts"
import { CLAIMED } from "./grace.ts"
import { purgeTenants } from "./purge.ts"
import { recountSite } from "./recount.ts"
import { sharedOf } from "./shared.ts"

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
function instance({ migrations = files, apply = false }: { migrations?: Migration[]; apply?: boolean } = {}) {
  const count = { opened: 0, closed: 0 }
  const opened = createOpenedDatabases(
    {
      preset: "bun",
      presets: { "bun-sql": ["bun"], "bun-sqlite": ["bun"], "node-sqlite": ["node"] },
      connectors: {
        "bun-sqlite": async () => ({
          default: (options: ConnectorOptions): Connector => {
            const connector = openBunSqlite(options)
            count.opened++
            return { ...connector, close: () => connector.close().then(() => void count.closed++) }
          },
        }),
      },
    },
    () => undefined,
    () => false,
  )
  drains.push(opened)
  const sites = createSiteDatabases({
    shared: () => shared,
    open: (name, connection, options) => opened.open(name, connection, options),
    target: { kind: "file", connector: "bun-sqlite", dir },
    isolated: true,
    migrations: async () => migrations,
    apply,
    migrate,
    migrationStatus,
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
  const problem = "it has no tables; restore it from a backup"
  const refusal = `the database of site "gone" cannot be used: ${problem}`
  await expect(sites.get("gone")).rejects.toEqual(textOf(refusal))
  expect([await sites.problemOf("gone"), await sites.problemOf("gone")]).toEqual([problem, problem])
  expect(lines).toEqual([refusal])
  expect(await sites.of("gone").sql`select name from sqlite_master where name like 'cms_%'`).toEqual([])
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
  const [path] = await Array.fromAsync(new Bun.Glob("**/*.tar.gz").scan({ cwd: join(dir, "blobs") }))
  const archive = new TextDecoder().decode(Bun.gunzipSync(await Bun.file(join(dir, "blobs", path!)).bytes()))
  for (const part of ['"isolation":"database"', '"user_id":"ada"', "Own title", "shared-row", "own-row"])
    expect(archive).toContain(part)
})

test("a site past its days of grace goes with its database, and one whose file is damaged goes too", async () => {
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
  expect(["left", "damaged", "stays"].map((id) => existsSync(fileOf(id)))).toEqual([false, false, true])
  expect(["-wal", "-shm"].map((end) => existsSync(fileOf("left") + end))).toEqual([false, false])
  expect(await shared.sql`select id from cms_tenants`).toEqual([{ id: "stays" }])
  expect(lines).toEqual([
    'cms: the collections of the removed site "damaged" could not be read from its database; their cached answers end by themselves',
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
