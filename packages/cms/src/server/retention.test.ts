import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { ContentEntry } from "@hamur/content"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage, useStorage } from "../../../hamur/src/server/storage/index.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import {
  announceEntry,
  createEntry,
  deleteEntry,
  dropEdit,
  readJson,
  trashEntry,
  updateEntry,
  type Writer,
} from "./publish.ts"
import { purgeRevisions } from "./retention.ts"
import type { EntryWebhook } from "./webhooks.ts"

const START = Date.parse("2026-12-18T12:00:00.000Z")
const DAY = 86_400_000
const KEPT = 30
const at = (days: number, ms = 0) => new Date(START + days * DAY + ms)

const setup = { collection: "docs", id: "setup", stem: "setup", extension: "md", path: "/setup", title: "Setup" }
const files = async (collection: string) => (collection === "docs" ? [setup as unknown as ContentEntry] : undefined)

let db: Database
const errors: string[] = []

const writer = (now: Date, tenant = "base"): Writer => ({
  db,
  tenant,
  user: "ada",
  now,
  announce: async () => {},
  mixed: { maxRows: 50, files },
})

const purge = (now: Date, over: { db?: Database; signal?: AbortSignal } = {}) =>
  purgeRevisions({
    db,
    retentionDays: KEPT,
    now,
    log: { error: (error, line) => void errors.push(`${line}: ${String(error)}`) },
    ...over,
  })

/** What `cms:announce` does to the deletes it told. */
const announced = () => db.exec("delete from cms_deletes")

const create = (id: string, now: Date, tenant?: string) =>
  createEntry(writer(now, tenant), "posts", { id, path: `/${id}`, data: { title: `Title of ${id}` } })

/** Makes an entry and deletes it for good at `now`: the versions 1 and 2. */
async function createAndDelete(id: string, now: Date, tenant?: string): Promise<void> {
  await create(id, now, tenant)
  await trashEntry(writer(now, tenant), "posts", id, { version: 1 })
  await deleteEntry(writer(now, tenant), "posts", id, { version: 2 })
}

const versions = async (id: string, tenant = "base") =>
  (
    await db.sql<{
      version: number | string
    }>`select version from cms_revisions where tenant_id = ${tenant} and entry_id = ${id} order by version`
  ).map(({ version }) => Number(version))

const count = async () =>
  Number((await db.first<{ rows_left: number | string }>`select count(*) as rows_left from cms_revisions`)!.rows_left)

const migrationsOf = async (dialect: Dialect) => {
  const dir = join(MIGRATIONS_DIR, dialect)
  return Promise.all(
    (await readdir(dir)).sort().map(async (file) => {
      const [, id, name] = /^(\d+)_(\w+)\.sql$/.exec(file)!
      return { id: id!, name: name!, file, sql: await Bun.file(join(dir, file)).text(), checksum: file }
    }),
  )
}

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
      for (const mount of ["cache", "data"]) mountStorage(mount, memoryDriver())
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await drop()
      const migrations = await migrationsOf(dialect)
      if (exec) for (const file of migrations) await db.exec(file.sql)
      else await migrate(db, migrations)
    })
    afterAll(async () => {
      if (dialect !== "sqlite") await drop()
      await db.close()
      for (const mount of ["cache", "data"]) await unmountStorage(mount)
    })
    beforeEach(async () => {
      errors.length = 0
      await useStorage("data").clear()
      for (const table of ["cms_tenants", "cms_entries", "cms_revisions", "cms_audit", "cms_deletes", "cms_usage"])
        await db.exec(`delete from ${table}`)
    })

    test("the revisions of a deleted entry go once the days are over and not before; a live and a trashed one keep theirs", async () => {
      await createAndDelete("gone", at(0))
      await create("live", at(0))
      await create("trashed", at(0))
      await trashEntry(writer(at(0)), "posts", "trashed", { version: 1 })
      await announced()
      const log = () => db.sql`select * from cms_audit order by id`
      const audit = await log()

      await purge(at(KEPT, -1))
      expect(await versions("gone")).toEqual([1, 2])
      await purge(at(KEPT))
      expect([await versions("gone"), await versions("live"), await versions("trashed")]).toEqual([[], [1], [1, 2]])
      await purge(at(50 * KEPT))
      expect([await versions("live"), await versions("trashed")]).toEqual([[1], [1, 2]])

      expect(await log()).toEqual(audit)
      expect(JSON.stringify(audit)).not.toContain("Title of gone")
      const deletes = await db.sql<{
        entry_id: string
        detail: unknown
      }>`select * from cms_audit where action = 'delete'`
      expect(deletes.map(({ entry_id, detail }) => [entry_id, readJson(dialect, detail)])).toEqual([["gone", null]])
      expect(errors).toEqual([])
    })

    test("an entry made again under the id keeps its own, also once its versions start at 1 again", async () => {
      await createAndDelete("a", at(0))
      await announced()
      expect(await create("a", at(1))).toEqual({ id: "a", version: 3 })
      await purge(at(KEPT))
      expect(await versions("a")).toEqual([3])

      await trashEntry(writer(at(31)), "posts", "a", { version: 3 })
      await deleteEntry(writer(at(31)), "posts", "a", { version: 4 })
      await announced()
      await purge(at(31 + KEPT, -1))
      expect(await versions("a")).toEqual([3, 4])
      await purge(at(31 + KEPT))
      expect(await versions("a")).toEqual([])

      expect(await create("a", at(70))).toEqual({ id: "a", version: 1 })
      await updateEntry(writer(at(70)), "posts", "a", { version: 1, data: { title: "On" } })
      await purge(at(500))
      expect(await versions("a")).toEqual([1, 2])
      expect(errors).toEqual([])
    })

    test("a delete is told at its own time when an entry of the id was deleted at that version before", async () => {
      await createAndDelete("a", at(0))
      await announced()
      await purge(at(KEPT))
      await createAndDelete("a", at(40))
      const sent: EntryWebhook[] = []
      await announceEntry(
        db,
        { tenant: "base", collection: "posts", id: "a", version: 2 },
        { webhooks: async (body) => void sent.push(body) },
      )
      expect(sent.map(({ type, path, at: time }) => [type, path, time])).toEqual([
        ["cms.deleted", "/a", at(40).toISOString()],
      ])
    })

    test("the revisions of a delete that is not announced yet wait for it", async () => {
      await createAndDelete("a", at(0))
      await purge(at(2 * KEPT))
      expect(await versions("a")).toEqual([1, 2])
      await announced()
      await purge(at(2 * KEPT))
      expect(await versions("a")).toEqual([])
    })

    test("a dropped edit of a file entry is a delete: its versions go, those of an edit after it stay", async () => {
      const edit = (version: number, now: Date) =>
        updateEntry(writer(now), "docs", "setup", { version, data: { title: `Edit ${version}` } })
      await edit(0, at(0))
      await dropEdit(writer(at(0)), "docs", "setup", { version: 1 })
      await announced()
      expect(await edit(0, at(1))).toMatchObject({ version: 3 })
      expect(await versions("setup")).toEqual([1, 2, 3])
      await purge(at(KEPT))
      expect(await versions("setup")).toEqual([3])
    })

    test("a delete on an instance whose clock is behind is dated no earlier than the last write, and takes its revision along", async () => {
      await create("a", at(0))
      await trashEntry(writer(at(0, 200)), "posts", "a", { version: 1 })
      await deleteEntry(writer(at(0, 100)), "posts", "a", { version: 2 })
      const edit = { version: 0, data: { title: "Edit" } }
      await updateEntry(writer(at(0, 200)), "docs", "setup", edit)
      await dropEdit(writer(at(0, 100)), "docs", "setup", { version: 1 })
      await announced()
      const deletes = await db.sql<{
        entry_id: string
        at: string | Date
      }>`select entry_id, at from cms_audit where action = 'delete' order by entry_id`
      expect(deletes.map((row) => [row.entry_id, new Date(row.at)])).toEqual([
        ["a", at(0, 200)],
        ["setup", at(0, 200)],
      ])
      await purge(at(KEPT, 200))
      expect([await versions("a"), await versions("setup")]).toEqual([[], []])
    })

    test("the audit log is read 500 rows at a time, and a run that fails is gone on with from the last page it finished", async () => {
      for (const [tenant, rows] of [
        ["base", 1100],
        ["listed", 10],
      ] as const)
        await db.batch(
          Array.from(
            { length: rows },
            (_, index) =>
              db.run`insert into cms_audit (tenant_id, id, at, action, collection, entry_id, version) values (${tenant}, ${`u${index}`}, ${at(0, Math.floor(index / 700))}, 'update', 'posts', 'live', 1)`,
          ),
        )
      await createAndDelete("gone", at(5))
      await createAndDelete("gone", at(5), "listed")
      await createAndDelete("recent", at(60))
      await announced()
      const pages: number[] = []
      const reading = (most: number): Database => ({
        ...db,
        sql: ((strings: TemplateStringsArray, ...values: never[]) => {
          const query = db.sql(strings, ...values)
          if (!query.text.includes("ORDER BY tenant_id, at, id")) return query
          if (pages.length === most) throw new Error("too many queries")
          return query.then((rows) => {
            pages.push(rows.length)
            return rows
          })
        }) as unknown as Database["sql"],
      })
      await purge(at(5 + KEPT), { db: reading(1) })
      expect(pages.splice(0)).toEqual([500])
      expect(errors.splice(0)).toEqual([
        "cms: the search for the revisions of deleted entries stopped; the next cms:purge goes on from there: Error: too many queries",
      ])
      expect(await versions("gone")).toEqual([1, 2])
      await purge(at(5 + KEPT), { db: reading(9) })
      expect(pages.splice(0)).toEqual([500, 119])
      expect([await versions("gone"), await versions("gone", "listed"), await versions("recent")]).toEqual([
        [],
        [],
        [1, 2],
      ])
      await purge(at(5 + KEPT), { db: reading(9) })
      expect([pages, errors]).toEqual([[500, 500, 119], []])
    })

    test("every site is held to it: the base site, one of site.tenants, a suspended one and a deleted one that has its rows", async () => {
      for (const [id, status] of [
        ["active", "active"],
        ["suspended", "suspended"],
        ["deleted", "deleting"],
      ] as const)
        await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${id}, ${id}, ${id}, 'free', ${status}, '{}', ${at(0)})`
      const sites = ["base", "listed", "active", "suspended", "deleted"]
      for (const site of sites) {
        await createAndDelete("old", at(0), site)
        await createAndDelete("new", at(10), site)
      }
      await announced()
      await purge(at(KEPT))
      for (const site of sites)
        expect([site, await versions("old", site), await versions("new", site)]).toEqual([site, [], [1, 2]])
    })

    test("a large table goes 100 revisions at a time, and the next run goes on from where one stopped", async () => {
      const revision = (id: string, version: number) =>
        db.run`insert into cms_revisions (tenant_id, collection, entry_id, version, entry, created_at) values ('base', 'posts', ${id}, ${version}, '{}', ${at(0)})`
      const deleted = (id: string, version: number, now: Date) =>
        db.run`insert into cms_audit (tenant_id, id, at, action, collection, entry_id, version) values ('base', ${id}, ${now}, 'delete', 'posts', ${id}, ${version})`
      await db.batch(Array.from({ length: 230 }, (_, index) => revision("long", index + 1)))
      await deleted("long", 230, at(1))
      for (let index = 0; index < 20; index++) {
        await revision(`short${index}`, 1)
        await deleted(`short${index}`, 1, at(2, index))
      }
      const left: number[] = []
      const stop = new AbortController()
      const counting = (then?: () => void): Database => ({
        ...db,
        batch: (async (queries: Parameters<Database["batch"]>[0]) => {
          const results = await db.batch(queries)
          left.push(await count())
          then?.()
          return results
        }) as Database["batch"],
      })
      await purge(at(2 * KEPT), { db: counting(() => stop.abort()), signal: stop.signal })
      expect(left.splice(0)).toEqual([150])
      await purge(at(2 * KEPT), { db: counting() })
      expect(left.splice(0)).toEqual([50, 0])
      await purge(at(2 * KEPT), { db: counting() })
      expect(left).toEqual([])
    })

    test("a site that fails is logged, holds back no other and is finished by the next run", async () => {
      await createAndDelete("gone", at(0))
      await createAndDelete("gone", at(0), "listed")
      await announced()
      const failing: Database = {
        ...db,
        batch: (async (queries: Parameters<Database["batch"]>[0]) => {
          if (queries[0]!.values.includes("base")) throw new Error("stopped")
          return db.batch(queries)
        }) as Database["batch"],
      }
      await purge(at(KEPT), { db: failing })
      expect(errors.splice(0)).toEqual([
        'cms: the revisions of the deleted entries of site "base" could not be removed; a later cms:purge removes them: Error: stopped',
      ])
      expect([await versions("gone"), await versions("gone", "listed")]).toEqual([[1, 2], []])
      await purge(at(KEPT))
      expect([await versions("gone"), errors]).toEqual([[], []])
    })

    test("a retention longer than there are dates removes nothing", async () => {
      await createAndDelete("gone", at(0))
      await announced()
      await purgeRevisions({
        db,
        retentionDays: Number.MAX_SAFE_INTEGER,
        now: at(KEPT),
        log: { error: (error) => void errors.push(String(error)) },
      })
      expect([await versions("gone"), errors]).toEqual([[1, 2], []])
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
const postgresDatabase = ownDatabase(postgres, "hamur_cms_retention")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_retention")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
