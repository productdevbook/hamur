import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { migrate } from "../../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { defineListener, setAppEvents } from "../../../hamur/src/server/app-events.ts"
import { createEvent, eventInternals } from "../../../hamur/src/server/event.ts"
import { markPrerender } from "../../../hamur/src/shared/prerender.ts"
import type { SiteConfig } from "../../../hamur/src/shared/site.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import cmsEvents from "../events.ts"
import { createRequestCounter, NO_REQUESTS_LEFT } from "./requests.ts"
import { shownUsage, type PlanLimits } from "./usage.ts"

const NOON = Date.parse("2026-12-18T12:00:00.000Z")
const LIMITS: PlanLimits = { small: { requests: 10 }, big: {} }

const told: unknown[] = []
setAppEvents({
  events: [async () => ({ default: cmsEvents })],
  listeners: [
    {
      name: "cms-usage",
      on: "cms.usage",
      queue: false,
      load: async () => ({ default: defineListener({ on: "cms.usage", run: (payload) => void told.push(payload) }) }),
    },
  ],
})

let db: Database
let batches = 0
let isDown = false

/** A server's counter, and `ask`, which answers the status of a request once what it left for after the answer is done. */
function instance() {
  const counter = createRequestCounter({
    database: () => ({
      ...db,
      batch: ((queries: Parameters<Database["batch"]>[0]) => {
        batches++
        return isDown ? Promise.reject(new Error("the database is down")) : db.batch(queries)
      }) as Database["batch"],
    }),
    limits: LIMITS,
    baseURL: "/",
    adminPath: "/admin",
  })
  const answer = async (tenant: string, path = "/", method = "GET", isBuild = false) => {
    const after: Array<Promise<unknown>> = []
    const request = new Request(`https://${tenant}.test${path}`, { method })
    if (isBuild) markPrerender(request)
    const event = createEvent(request, { waitUntil: (promise) => void after.push(promise) })
    eventInternals(event).tenant = { tenant } as SiteConfig
    const response = await counter(event)
    await Promise.all(after)
    return response
  }
  const ask = async (...of: Parameters<typeof answer>) => (await answer(...of))?.status ?? 200
  return { answer, ask }
}

const stored = async () =>
  (
    await db.sql<{
      tenant_id: string
      metric: string
      value: number | string
    }>`select tenant_id, metric, value from cms_usage order by tenant_id, metric`
  ).map(({ tenant_id, metric, value }) => [tenant_id, metric, Number(value)])

const later = (seconds: number) => setSystemTime(new Date(NOON + seconds * 1000))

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
      for (const table of ["cms_tenants", "cms_usage"]) await db.exec(`delete from ${table}`)
      for (const [id, plan] of [
        ["a", "small"],
        ["b", "big"],
      ])
        await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${id!}, ${id!}, ${id!}, ${plan!}, 'active', '{}', ${new Date(NOON)})`
      told.length = 0
      batches = 0
      isDown = false
      later(0)
    })
    afterEach(() => void setSystemTime())

    test("a site past the requests of its plan is 429 until the UTC day ends, and another site is not", async () => {
      const { ask, answer } = instance()
      for (let n = 0; n < 10; n++) expect(await ask("a", `/${n}`)).toBe(200)
      const refused = (await answer("a"))!
      expect([refused.status, await refused.text()]).toEqual([429, NO_REQUESTS_LEFT])
      expect(NO_REQUESTS_LEFT).toBe("This site has used its requests for today.")
      expect(refused.headers.get("retry-after")).toBe(String(12 * 3600))
      expect(refused.headers.get("cache-control")).toBe("no-store")
      for (let n = 0; n < 12; n++) expect(await ask("b")).toBe(200)
      later(61)
      expect(await ask("a")).toBe(429)
      expect(await stored()).toEqual([
        ["a", "requests:2026-12-18", 10],
        ["b", "requests:2026-12-18", 12],
      ])
      later(12 * 3600)
      expect(await ask("a")).toBe(200)
      expect(await stored()).toContainEqual(["a", "requests:2026-12-19", 1])
    })

    test("the count is written after an answer, at most once a minute for a site", async () => {
      const { ask } = instance()
      for (let n = 0; n < 5; n++) await ask("a")
      expect([batches, await stored()]).toEqual([1, [["a", "requests:2026-12-18", 1]]])
      later(59)
      await ask("a")
      expect(batches).toBe(1)
      later(60)
      await ask("a")
      expect([batches, await stored()]).toEqual([2, [["a", "requests:2026-12-18", 7]]])
    })

    test("a site nobody asks for any more is written by the next request of another", async () => {
      const { ask } = instance()
      for (let n = 0; n < 3; n++) await ask("a")
      later(60)
      await ask("b")
      expect(await stored()).toEqual([
        ["a", "requests:2026-12-18", 3],
        ["b", "requests:2026-12-18", 1],
      ])
    })

    test("each write reads what the other instances counted and the plan as it is then", async () => {
      const [one, two] = [instance(), instance()]
      for (let n = 0; n < 3; n++) expect([await one.ask("a"), await two.ask("a")]).toEqual([200, 200])
      later(60)
      expect([await one.ask("a"), await two.ask("a")]).toEqual([200, 200])
      later(120)
      expect([await one.ask("a"), await one.ask("a"), await one.ask("a")]).toEqual([200, 200, 429])
      await db.run`update cms_tenants set plan = 'big' where id = 'a'`
      expect(await one.ask("a")).toBe(429)
      later(180)
      expect(await one.ask("a")).toBe(429)
      expect(await one.ask("a")).toBe(200)
    })

    test("80 and 100 % of the day's requests are told once each", async () => {
      const { ask } = instance()
      for (let n = 0; n < 8; n++) await ask("a")
      expect(told).toEqual([])
      later(60)
      await ask("a")
      later(120)
      await ask("a")
      expect(told).toEqual([
        { tenant: "a", metric: "requests", value: 9, limit: 10 },
        { tenant: "a", metric: "requests", value: 10, limit: 10 },
      ])
      later(180)
      await ask("a")
      expect(told).toHaveLength(2)
    })

    test("a write that fails keeps its count for the next one", async () => {
      const { ask } = instance()
      isDown = true
      for (let n = 0; n < 3; n++) expect(await ask("a")).toBe(200)
      expect(await stored()).toEqual([])
      isDown = false
      later(60)
      expect(await ask("a")).toBe(200)
      expect(await stored()).toEqual([["a", "requests:2026-12-18", 4]])
    })

    test("the admin, an upload, the base site and the build's own requests are not counted", async () => {
      const { ask } = instance()
      for (let n = 0; n < 11; n++) {
        expect(await ask("a", "/admin/api/settings")).toBe(200)
        expect(await ask("a", "/_hamur/cms/media/x", "PUT")).toBe(200)
        expect(await ask("base")).toBe(200)
        expect(await ask("a", "/", "GET", true)).toBe(200)
      }
      expect([batches, await stored()]).toEqual([0, []])
    })

    test("the usage shown is that of today", async () => {
      const { ask } = instance()
      await ask("a")
      const usage = async () => Object.fromEntries(await shownUsage(db, [{ id: "a", plan: "small" }], LIMITS))
      expect(await usage()).toEqual({ a: { requests: { value: 1, limit: 10 } } })
      later(12 * 3600)
      expect(await usage()).toEqual({ a: { requests: { value: 0, limit: 10 } } })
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
const postgresDatabase = ownDatabase(postgres, "hamur_cms_requests")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_requests")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)
