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
import { createEvent, eventInternals, setServerLogger, useLogger } from "../../../hamur/src/server/event.ts"
import { linkRequest } from "../../../hamur/src/server/telemetry/request-id.ts"
import { createLogger } from "../../../hamur/src/log/index.ts"
import { markPrerender } from "../../../hamur/src/shared/prerender.ts"
import type { SiteConfig } from "../../../hamur/src/shared/site.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import cmsEvents from "../events.ts"
import { recountUsage } from "./recount.ts"
import { createRequestCounter, NO_REQUESTS_LEFT } from "./requests.ts"
import { limitOf, shownUsage, type PlanLimits } from "./usage.ts"

const NOON = Date.parse("2026-12-18T12:00:00.000Z")
const LIMITS: PlanLimits = { small: { requests: 10 }, big: {} }

const told: unknown[] = []
/** What a listener waits for once it was told. */
let listening: Promise<void> | undefined
/** The sites made for the warning an instance logs once for each. */
let made = 0
const never = new Promise<never>(() => {})
setAppEvents({
  events: [async () => ({ default: cmsEvents })],
  listeners: [
    {
      name: "cms-usage",
      on: "cms.usage",
      queue: false,
      load: async () => ({
        default: defineListener({
          on: "cms.usage",
          run: async (payload) => {
            told.push(payload)
            await listening
          },
        }),
      }),
    },
  ],
})

let db: Database
let batches = 0
let isDown = false

/** A server's counter, and `ask`, which answers the status of a request once what it left for after the answer is done. */
function instance(over: Partial<Database> = {}) {
  const counter = createRequestCounter({
    database: () => ({
      ...db,
      batch: ((queries: Parameters<Database["batch"]>[0]) => {
        batches++
        return isDown ? Promise.reject(new Error("the database is down")) : db.batch(queries)
      }) as Database["batch"],
      ...over,
    }),
    limits: LIMITS,
    baseURL: "/",
    adminPath: "/admin",
    login: "/login",
  })
  const answer = async (tenant: string, path = "/", method = "GET", mark?: (request: Request) => void) => {
    const after: Array<Promise<unknown>> = []
    const request = new Request(`https://${tenant}.test${path}`, { method })
    mark?.(request)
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

const until = async (done: () => boolean) => {
  while (!done()) await Bun.sleep(1)
}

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
      for (const table of ["cms_tenants", "cms_usage", "cms_entries", "cms_memberships", "cms_media"])
        await db.exec(`delete from ${table}`)
      for (const [id, plan] of [
        ["a", "small"],
        ["b", "big"],
      ])
        await db.run`insert into cms_tenants (id, slug, name, plan, status, settings, created_at) values (${id!}, ${id!}, ${id!}, ${plan!}, 'active', '{}', ${new Date(NOON)})`
      told.length = 0
      listening = undefined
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

    test("a request whose read or write never ends keeps no other one waiting, and its count is written a minute later", async () => {
      let reads = 0
      const one = instance({
        first: ((strings: TemplateStringsArray, ...values: never[]) =>
          reads++ ? db.first(strings, ...values) : never) as unknown as Database["first"],
      })
      void one.ask("a")
      expect([await one.ask("a"), await one.ask("a")]).toEqual([200, 200])
      expect(await stored()).toEqual([["a", "requests:2026-12-18", 1]])

      let writes = 0
      const two = instance({
        batch: ((queries: Parameters<Database["batch"]>[0]) =>
          writes++ ? db.batch(queries) : never) as unknown as Database["batch"],
      })
      void two.ask("a")
      await until(() => writes === 1)
      expect(await two.ask("b")).toBe(200)
      expect(await stored()).toContainEqual(["b", "requests:2026-12-18", 1])
      later(60)
      expect(await two.ask("a")).toBe(200)
      expect(await stored()).toContainEqual(["a", "requests:2026-12-18", 3])
    })

    test("a first read that fails holds no one to a limit and does not undo one that another request read", async () => {
      await db.run`insert into cms_usage (tenant_id, metric, value) values ('a', 'requests:2026-12-18', 10)`
      const reads: Array<{ resolve: (row: unknown) => void; reject: (error: Error) => void }> = []
      const { ask } = instance({
        first: ((strings: TemplateStringsArray, ...values: never[]) =>
          reads.length < 2
            ? new Promise((resolve, reject) => void reads.push({ resolve, reject }))
            : db.first(strings, ...values)) as unknown as Database["first"],
        batch: (() => never) as unknown as Database["batch"],
      })
      void ask("a")
      const second = ask("a")
      await until(() => reads.length === 2)
      reads[0]!.reject(new Error("the read failed"))
      await Bun.sleep(1)
      reads[1]!.resolve({ plan: "small", value: 10 })
      expect(await second).toBe(429)
    })

    test("a write that is committed but whose answer is lost has its mark told by the next one", async () => {
      let writes = 0
      const { ask } = instance({
        batch: (async (queries: Parameters<Database["batch"]>[0]) => {
          const results = await db.batch(queries)
          if (++writes === 2) throw new Error("the connection was lost")
          return results
        }) as Database["batch"],
      })
      for (let n = 0; n < 9; n++) await ask("a")
      later(60)
      expect(await ask("a")).toBe(200)
      expect([await stored(), told]).toEqual([[["a", "requests:2026-12-18", 10]], []])
      later(120)
      await ask("a")
      expect(told).toEqual([{ tenant: "a", metric: "requests", value: 19, limit: 10 }])
      later(180)
      await ask("a")
      expect(told).toHaveLength(1)
    })

    test("one site's failing write and a listener that never ends stop neither its next write nor another site's", async () => {
      let isFirst = true
      const { ask } = instance({
        batch: ((queries: Parameters<Database["batch"]>[0]) => {
          const fails = isFirst
          isFirst = false
          return fails ? Promise.reject(new Error("the write failed")) : db.batch(queries)
        }) as Database["batch"],
      })
      for (let n = 0; n < 8; n++) await ask("a")
      expect(await stored()).toEqual([])
      listening = never
      later(60)
      void ask("a")
      await until(() => told.length === 1)
      expect(await ask("b")).toBe(200)
      expect(await stored()).toEqual([
        ["a", "requests:2026-12-18", 9],
        ["b", "requests:2026-12-18", 1],
      ])
      listening = undefined
      later(120)
      expect(await ask("a")).toBe(200)
      expect(await stored()).toContainEqual(["a", "requests:2026-12-18", 10])
      expect(told).toHaveLength(2)
    })

    test("past the limit the sign-in page, what is below it and the session route answer; a call a page makes in process is neither counted nor refused", async () => {
      const { ask } = instance()
      const outer = createEvent(new Request("https://a.test/"))
      const inner = (request: Request) => linkRequest(request, outer)
      for (let n = 0; n < 9; n++)
        expect([await ask("a"), await ask("a", "/api/posts", "GET", inner)]).toEqual([200, 200])
      expect([await ask("a", "/login"), await ask("a")]).toEqual([200, 429])
      for (const path of ["/login", "/login/", "/login/github", "/_hamur/auth/session", "/admin"])
        expect([path, await ask("a", path)]).toEqual([path, 200])
      expect(await ask("a", "/api/posts", "GET", inner)).toBe(200)
      expect([await ask("a", "/logins"), await ask("a", "/api/posts")]).toEqual([429, 429])
      later(60)
      await ask("a")
      expect(await stored()).toEqual([["a", "requests:2026-12-18", 14]])
    })

    test("a site whose plan cms.plans does not have is held to the first one, and is logged once", async () => {
      const lines: string[] = []
      const previous = useLogger()
      setServerLogger(createLogger({ sink: { write: ({ msg }) => void lines.push(msg) } }))
      try {
        const id = `old${++made}`
        await db.run`update cms_tenants set id = ${id}, plan = 'gone' where id = 'a'`
        const { ask } = instance()
        for (let n = 0; n < 10; n++) expect(await ask(id)).toBe(200)
        expect(await ask(id)).toBe(429)
        expect(await limitOf(db, id, { pro: { users: 5 }, big: {} }, "users")).toBe(5)
        expect(lines).toEqual([
          `cms: site ${JSON.stringify(id)} has the plan "gone", which cms.plans does not have; it is held to the limits of "small"`,
        ])
      } finally {
        setServerLogger(previous)
      }
    })

    test("the night's run sets the counts of rows to what the rows are, and drops the days over 400 days old", async () => {
      const now = new Date(NOON)
      const day = (ago: number) => `requests:${new Date(NOON - ago * 86_400_000).toISOString().slice(0, 10)}`
      for (const [tenant, id, hidden, trashed] of [
        ["a", "one", 0, null],
        ["a", "two", 0, null],
        ["a", "shut", 1, null],
        ["a", "gone", 0, now],
        ["b", "one", 0, null],
      ] as const)
        await db.run`insert into cms_entries (tenant_id, id, collection, data, hidden, trashed_at, created_at, updated_at) values (${tenant}, ${id}, 'posts', '{}', ${hidden}, ${trashed}, ${now}, ${now})`
      await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${now})`
      const key = dialect === "mysql" ? "`key`" : '"key"'
      await db.exec(
        `insert into cms_media (tenant_id, id, ${key}, name, type, bytes, status, created_at) values ('a', 'm', 'k', 'a.png', 'image/png', 5, 'ready', '2026-12-18 12:00:00')`,
      )
      for (const [tenant, metric, value] of [
        ["a", "entries", 22],
        ["a", "users", 1],
        ["a", "media_bytes", 99],
        ["b", "entries", 0],
        ["base", "users", 4],
        ["a", day(401), 7],
        ["a", day(400), 8],
      ] as const)
        await db.run`insert into cms_usage (tenant_id, metric, value) values (${tenant}, ${metric}, ${value})`
      const errors: string[] = []
      const recount = () =>
        recountUsage({
          db,
          limits: { small: { entries: 2 }, big: { entries: 1 } },
          listed: ["listed"],
          log: { error: (error, line) => void errors.push(`${line}: ${String(error)}`) },
          now,
        })
      await recount()
      expect(errors).toEqual([])
      expect(await stored()).toEqual([
        ["a", "entries", 2],
        ["a", "media_bytes", 5],
        ["a", day(400), 8],
        ["a", "users", 1],
        ["b", "entries", 1],
        ["base", "users", 0],
      ])
      expect(told).toEqual([{ tenant: "b", metric: "entries", value: 1, limit: 1 }])
      await recount()
      expect(told).toHaveLength(1)
    })

    test("the admin, an upload, the base site and the build's own requests are not counted", async () => {
      const { ask } = instance()
      for (let n = 0; n < 11; n++) {
        expect(await ask("a", "/admin/api/settings")).toBe(200)
        expect(await ask("a", "/_hamur/cms/media/x", "PUT")).toBe(200)
        expect(await ask("base")).toBe(200)
        expect(await ask("a", "/", "GET", markPrerender)).toBe(200)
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
