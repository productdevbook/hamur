import { afterAll, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { connect, createServer, type AddressInfo, type Socket } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import openBunSql from "../connectors/bun-sql.ts"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import { DIAGNOSTICS } from "../diagnostics.ts"
import type { Connector, ConnectorOptions } from "./connector.ts"
import { createOpenedDatabases, type IdleTimers, type Openable } from "./opened.ts"

const dir = await mkdtemp(join(tmpdir(), "hamur-open-database-"))
afterAll(() => rm(dir, { recursive: true, force: true }))

const PRESETS: Openable["presets"] = {
  "bun-sql": ["bun", "static"],
  "bun-sqlite": ["bun", "static"],
  "node-sqlite": ["node"],
}

function fakeClock() {
  let now = 0
  let next = 0
  const pending = new Map<number, { at: number; fn: () => void }>()
  const timers: IdleTimers = {
    setTimeout(fn, ms) {
      pending.set(++next, { at: now + ms, fn })
      return next
    },
    clearTimeout(handle) {
      pending.delete(handle as number)
    },
  }
  return {
    timers,
    advance(ms: number) {
      now += ms
      for (const [id, timer] of [...pending]) {
        if (timer.at > now) continue
        pending.delete(id)
        timer.fn()
      }
    },
  }
}

function setup(
  preset: Openable = { preset: "bun", presets: PRESETS, connectors: {} },
  env: Record<string, string> = {},
) {
  const opened: ConnectorOptions[] = []
  let closed = 0
  const sqlite = async () => ({
    default: (options: ConnectorOptions): Connector => {
      opened.push(options)
      const connector = openBunSqlite(options)
      return { ...connector, close: () => connector.close().then(() => void closed++) }
    },
  })
  const clock = fakeClock()
  const databases = createOpenedDatabases(
    { ...preset, connectors: { "bun-sqlite": sqlite, ...preset.connectors } },
    (name) => env[name],
    (name) => name === "default",
    clock.timers,
  )
  return { databases, opened, closed: () => closed, clock }
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

test("open: the connection opens at the first query, on the file the path names", async () => {
  const { databases, opened } = setup()
  const path = join(dir, "open.sqlite")
  const db = databases.open("t1", { connector: "bun-sqlite", path })
  expect([db.name, db.dialect]).toEqual(["t1", "sqlite"])
  expect(opened).toEqual([])
  expect(await db.first`select 1 as one`).toEqual({ one: 1 })
  expect(opened).toEqual([{ name: "t1", dialect: "sqlite", path }])
  expect(existsSync(path)).toBe(true)
  await databases.close()
})

test("reuse: the same name returns the same Database while it is open, on one connection", async () => {
  const { databases, opened } = setup()
  const path = join(dir, "reuse.sqlite")
  const db = databases.open("t1", { connector: "bun-sqlite", path })
  expect(databases.open("t1", { connector: "bun-sqlite", path })).toBe(db)
  expect(databases.find("t1")).toBe(db)
  await Promise.all([db.sql`select 1`, databases.open("t1", { connector: "bun-sqlite", path }).sql`select 2`])
  await db.sql`select 3`
  expect(opened.length).toBe(1)
  await databases.close()
})

test("close after idle: the connection closes idleTimeout seconds after its last query, and the next query opens it again", async () => {
  const { databases, opened, closed, clock } = setup()
  const path = join(dir, "idle.sqlite")
  const db = databases.open("t1", { connector: "bun-sqlite", path }, { idleTimeout: 60 })
  await db.exec("create table notes (id integer primary key)")
  clock.advance(59_999)
  await db.run`insert into notes default values`
  clock.advance(59_999)
  expect(closed()).toBe(0)
  clock.advance(1)
  await settle()
  expect(closed()).toBe(1)
  expect(databases.find("t1")).toBe(db)
  expect(await db.first<{ n: number }>`select count(*) as n from notes`).toEqual({ n: 1 })
  expect(opened.length).toBe(2)
  expect(databases.find("t1")).toBe(db)
  await databases.close()
  expect(closed()).toBe(2)
})

test("close after idle: the default idle time is 300 seconds, and a connection in use is kept past it", async () => {
  const { databases, closed, clock } = setup()
  const db = databases.open("t1", { connector: "bun-sqlite", path: join(dir, "kept.sqlite") })
  let finish!: () => void
  const held = new Promise<void>((resolve) => (finish = resolve))
  const running = db.transaction(async (tx) => {
    await tx.exec("create table if not exists notes (id integer primary key)")
    await held
  })
  await settle()
  clock.advance(600_000)
  await settle()
  expect(closed()).toBe(0)
  finish()
  await running
  clock.advance(299_999)
  await settle()
  expect(closed()).toBe(0)
  clock.advance(1)
  await settle()
  expect(closed()).toBe(1)
})

test("one name is one Database: after an idle close the same name returns it, and its next query opens one connection", async () => {
  const { databases, opened, closed, clock } = setup()
  const path = join(dir, "again.sqlite")
  const held = databases.open("t1", { connector: "bun-sqlite", path }, { idleTimeout: 1 })
  await held.exec("create table if not exists notes (id integer primary key)")
  clock.advance(1000)
  await settle()
  expect(closed()).toBe(1)
  const again = databases.open("t1", { connector: "bun-sqlite", path })
  expect(again).toBe(held)
  expect(databases.find("t1")).toBe(held)
  await Promise.all([held.run`insert into notes default values`, again.run`insert into notes default values`])
  expect(await held.first<{ n: number }>`select count(*) as n from notes`).toEqual({ n: 2 })
  expect(opened.length).toBe(2)
  await databases.close()
  expect(closed()).toBe(2)
})

test("the same name with another connection throws; the same connection, given again, returns the same Database", () => {
  const { databases } = setup(
    {
      preset: "bun",
      presets: PRESETS,
      connectors: {
        "bun-sql": async () => ({ default: openBunSql }),
        "node-sqlite": async () => ({ default: openBunSqlite }),
      },
    },
    { TENANT_URL: "postgres://db/app" },
  )
  const path = join(dir, "same.sqlite")
  const db = databases.open("t1", { connector: "bun-sqlite", path })
  expect(databases.open("t1", { connector: "bun-sqlite", path: join(dir, "same.sqlite") })).toBe(db)
  const message = 'openDatabase("t1") was called before with another connection; one name opens one connection'
  expect(() => databases.open("t1", { connector: "bun-sqlite", path: join(dir, "other.sqlite") })).toThrow(message)
  expect(() => databases.open("t1", { connector: "node-sqlite", path })).toThrow(message)
  const pg = databases.open("t2", { connector: "bun-sql", url: { "~env": "TENANT_URL" }, searchPath: "t2" })
  expect(databases.open("t2", { connector: "bun-sql", url: { "~env": "TENANT_URL" }, searchPath: "t2" })).toBe(pg)
  expect(() => databases.open("t2", { connector: "bun-sql", url: { "~env": "TENANT_URL" } })).toThrow(
    'openDatabase("t2") was called before',
  )
  expect(() => databases.open("t2", { connector: "bun-sql", url: "TENANT_URL", searchPath: "t2" })).toThrow(
    'openDatabase("t2") was called before',
  )
  expect(() =>
    databases.open("t2", { connector: "bun-sql", url: { "~env": "TENANT_URL" }, searchPath: "t2", max: 2 }),
  ).toThrow('openDatabase("t2") was called before')
  for (const key of ["connector", "path", "url", "searchPath", "max"])
    expect(DIAGNOSTICS.HAMUR_E5587.cause).toContain(`\`${key}\``)
})

test("after the drain openDatabase throws, and the closed Database rejects its queries", async () => {
  const { databases, closed } = setup()
  const path = join(dir, "drained.sqlite")
  const db = databases.open("t1", { connector: "bun-sqlite", path })
  await db.sql`select 1`
  await databases.close()
  expect(closed()).toBe(1)
  expect(() => databases.open("t1", { connector: "bun-sqlite", path })).toThrow('Database "t1" is closed')
  expect(() => databases.open("t2", { connector: "bun-sqlite", path: join(dir, "late.sqlite") })).toThrow(
    'Database "t2" is closed',
  )
  expect(databases.find("t1")).toBe(db)
  await expect(Promise.resolve(db.sql`select 1`)).rejects.toThrow('Database "t1" is closed')
  expect(existsSync(join(dir, "late.sqlite"))).toBe(false)
})

test("a Database's own close() frees its name for another connection", async () => {
  const { databases } = setup()
  const db = databases.open("t1", { connector: "bun-sqlite", path: join(dir, "own-a.sqlite") })
  await db.sql`select 1`
  await db.close()
  expect(databases.find("t1")).toBeUndefined()
  const next = databases.open("t1", { connector: "bun-sqlite", path: join(dir, "own-b.sqlite") })
  expect(next).not.toBe(db)
  expect(await next.first`select 1 as one`).toEqual({ one: 1 })
  await databases.close()
})

test("two names, two files", async () => {
  const { databases } = setup()
  const a = databases.open("tenant_a", { connector: "bun-sqlite", path: join(dir, "tenant_a.sqlite") })
  const b = databases.open("tenant_b", { connector: "bun-sqlite", path: join(dir, "tenant_b.sqlite") })
  expect(a).not.toBe(b)
  await a.exec("create table notes (title text)")
  await a.run`insert into notes (title) values (${"only in a"})`
  await b.exec("create table notes (title text)")
  expect(await a.sql`select title from notes`).toEqual([{ title: "only in a" }])
  expect(await b.sql`select title from notes`).toEqual([])
  expect(existsSync(join(dir, "tenant_a.sqlite"))).toBe(true)
  expect(existsSync(join(dir, "tenant_b.sqlite"))).toBe(true)
  await databases.close()
})

test("a connector the preset cannot run fails at the call", () => {
  const on = (preset: string) =>
    createOpenedDatabases(
      { preset, presets: PRESETS, connectors: {} },
      () => undefined,
      () => false,
    )
  expect(() => on("node").open("t1", { connector: "bun-sqlite", path: "x.sqlite" })).toThrow(
    'Database "t1" uses the "bun-sqlite" connector, which the "node" preset cannot run (it runs on: bun, static)',
  )
  expect(() => on("cloudflare").open("t1", { connector: "node-sqlite", path: "x.sqlite" })).toThrow(
    'Database "t1" uses the "node-sqlite" connector, which the "cloudflare" preset cannot run (it runs on: node)',
  )
  expect(() => on("vercel").open("t1", { connector: "bun-sql", url: "postgres://db/app" })).toThrow(
    'Database "t1" uses the "bun-sql" connector, which the "vercel" preset cannot run (it runs on: bun, static)',
  )
})

test("a name of db.connections, a wrong connection and a wrong idleTimeout are refused", () => {
  const { databases } = setup()
  expect(() => databases.open("default", { connector: "bun-sqlite", path: "x.sqlite" })).toThrow(
    'Database "default" is set in db.connections; openDatabase opens a name the config does not use',
  )
  expect(() => databases.open("t1", { connector: "d1", binding: "DB" } as never)).toThrow(
    'openDatabase("t1").connector must be "bun-sqlite", "node-sqlite" or "bun-sql" (got "d1")',
  )
  expect(() => databases.open("t1", { connector: "bun-sqlite" } as never)).toThrow(
    'openDatabase("t1").path is required for the bun-sqlite connector',
  )
  expect(() => databases.open("t1", { connector: "bun-sql" } as never)).toThrow(
    'openDatabase("t1").url must be a URL string or env("NAME") (got undefined)',
  )
  expect(() => databases.open("t1", { connector: "bun-sqlite", path: "x.sqlite" }, { idleTimeout: -1 })).toThrow(
    'openDatabase("t1").idleTimeout must be a number of seconds from 0 to 2147483 (got -1)',
  )
  expect(() =>
    databases.open("t1", { connector: "bun-sqlite", path: "x.sqlite" }, { idleTimeout: 30 * 86_400 }),
  ).toThrow('openDatabase("t1").idleTimeout must be a number of seconds from 0 to 2147483 (got 2592000)')
  expect(
    databases.open("t1", { connector: "bun-sqlite", path: join(dir, "max.sqlite") }, { idleTimeout: 2_147_483 }).name,
  ).toBe("t1")
  expect(() => databases.open("", { connector: "bun-sqlite", path: "x.sqlite" })).toThrow(
    'The name of openDatabase must be a non-empty string (got "")',
  )
})

test("a url that is not a string is named by its kind, never by its text", () => {
  const { databases } = setup()
  for (const [url, kind] of [
    [new URL("postgres://admin:s3cret@db/app"), "a URL object"],
    [{ host: "db", password: "s3cret" }, "an object"],
  ] as const) {
    let message = ""
    try {
      databases.open("t1", { connector: "bun-sql", url } as never)
    } catch (error) {
      message = (error as Error).message
    }
    expect(message).toContain(`openDatabase("t1").url must be a URL string or env("NAME") (got ${kind})`)
    expect(message).not.toContain("s3cret")
  }
})

test("bun-sql takes its dialect from an env url's scheme, and a url Bun.SQL opens as another database names openDatabase's url", async () => {
  const options: ConnectorOptions[] = []
  const fake = async () => ({
    default: (given: ConnectorOptions) => (options.push(given), openBunSqlite({ ...given, path: ":memory:" })),
  })
  const { databases } = setup(
    { preset: "bun", presets: PRESETS, connectors: { "bun-sql": fake } },
    { MYSQL_URL: "mysql://db/app", MARIA_URL: "mariadb://db/app" },
  )
  const mysql = databases.open("t1", { connector: "bun-sql", url: { "~env": "MYSQL_URL" } })
  expect(mysql.dialect).toBe("mysql")
  await mysql.exec("select 1")
  expect(options).toEqual([{ name: "t1", dialect: "mysql", url: "mysql://db/app" }])
  expect(databases.open("t2", { connector: "bun-sql", url: { "~env": "MARIA_URL" } }).dialect).toBe("mysql")
  await databases.close()

  const real = setup({
    preset: "bun",
    presets: PRESETS,
    connectors: { "bun-sql": async () => ({ default: openBunSql }) },
  }).databases
  const memory = real.open("t3", { connector: "bun-sql", url: ":memory:" })
  expect(memory.dialect).toBe("postgres")
  let message = ""
  try {
    await memory.sql`select 1`
  } catch (error) {
    message = (error as Error).message
  }
  expect(message).toContain(
    'openDatabase("t3").url does not start with the scheme of its database; start it with postgres://, mysql://, mariadb:// or sqlite://',
  )
  expect(message).not.toContain("db.connections")
  await real.close()
})

/** A startup message of the Postgres protocol without its `search_path`, as a pooler that ignores the parameter sends it on. */
function withoutSearchPath(message: Buffer): Buffer {
  const fields = message.subarray(8).toString("latin1").split("\0")
  const at = fields.indexOf("search_path")
  if (at === -1) throw new Error("the startup message has no search_path")
  fields.splice(at, 2)
  const body = Buffer.from(fields.join("\0"), "latin1")
  const length = Buffer.alloc(4)
  length.writeUInt32BE(8 + body.length)
  return Buffer.concat([length, message.subarray(4, 8), body])
}

async function pooler(target: URL) {
  const sockets = new Set<Socket>()
  const state = { drops: true }
  const server = createServer((client) => {
    const up = connect(Number(target.port || 5432), target.hostname)
    sockets.add(client)
    client.once("data", (first: Buffer) => {
      up.write(state.drops ? withoutSearchPath(first) : first)
      client.pipe(up)
    })
    up.pipe(client)
    for (const [one, other] of [
      [client, up],
      [up, client],
    ] as const)
      one.on("error", () => {}).on("close", () => other.destroy())
    client.on("close", () => sockets.delete(client))
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const url = new URL(target)
  url.hostname = "127.0.0.1"
  url.port = String((server.address() as AddressInfo).port)
  const cut = () => {
    for (const socket of sockets) socket.destroy()
  }
  return { url: url.href, state, cut, close: () => (cut(), server.close()) }
}

const postgresUrl = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgresUrl, "hamur_open_database")
test.skipIf(!postgresUrl)(
  `bun-sql runs nothing on a connection whose searchPath a pooler dropped, when it opens and after it was cut${postgresUrl ? "" : " (skipped: HAMUR_TEST_POSTGRES_URL is not set)"}`,
  async () => {
    const direct = await postgresDatabase()
    const front = await pooler(new URL(direct))
    const { databases } = setup({
      preset: "bun",
      presets: PRESETS,
      connectors: { "bun-sql": async () => ({ default: openBunSql }) },
    })
    const shared = databases.open("shared", { connector: "bun-sql", url: direct })
    const tenant = databases.open("t1", { connector: "bun-sql", url: front.url, searchPath: '"tenant_t1"', max: 1 })
    const stands = () => Promise.resolve(tenant.first<{ stands: string }>`select current_schema() as stands`)
    try {
      await shared.exec('create schema "tenant_t1"')
      const refusal = 'The connection of "t1" has the search_path "$user", public, not "tenant_t1"'
      await expect(tenant.exec("create table landed (id int)")).rejects.toThrow(refusal)
      await expect(tenant.batch([tenant.run`create table landed (id int)`])).rejects.toThrow(refusal)
      expect(await shared.sql`select tablename from pg_tables where tablename = 'landed'`).toEqual([])

      front.state.drops = false
      front.cut()
      const answers = new Set<string>()
      const until = async (end: string) => {
        for (const stop = Date.now() + 10_000; Date.now() < stop && !answers.has(end); await Bun.sleep(10))
          await stands().then(
            (row) => answers.add(row!.stands),
            (error: Error) => answers.add(error.message.includes(refusal) ? "refused" : "cut"),
          )
      }
      await until("tenant_t1")
      expect(answers.has("tenant_t1")).toBe(true)

      front.state.drops = true
      front.cut()
      await until("refused")
      expect([answers.has("refused"), answers.has("public")]).toEqual([true, false])
    } finally {
      await databases.close()
      front.close()
    }
  },
)

test("bun-sql opens with the url read from env and the searchPath, its dialect from the url", async () => {
  const options: ConnectorOptions[] = []
  const fake = async () => ({
    default: (given: ConnectorOptions) => (options.push(given), openBunSqlite({ ...given, path: ":memory:" })),
  })
  const { databases } = setup(
    { preset: "bun", presets: PRESETS, connectors: { "bun-sql": fake } },
    { TENANT_URL: "postgres://db/app" },
  )
  const db = databases.open("t1", {
    connector: "bun-sql",
    url: { "~env": "TENANT_URL" },
    searchPath: "tenant_t1",
    max: 3,
  })
  expect(db.dialect).toBe("postgres")
  await db.exec("select 1")
  expect(options).toEqual([
    { name: "t1", dialect: "postgres", url: "postgres://db/app", searchPath: "tenant_t1", max: 3 },
  ])
  expect(() => databases.open("t4", { connector: "bun-sql", url: "postgres://db/app", max: 0 })).toThrow(
    'openDatabase("t4").max must be a number of connections of at least 1 (got 0)',
  )
  expect(databases.open("t2", { connector: "bun-sql", url: "mysql://db/app" }).dialect).toBe("mysql")
  const unset = databases.open("t3", { connector: "bun-sql", url: { "~env": "MISSING_URL" } })
  await expect(Promise.resolve(unset.sql`select 1`)).rejects.toThrow(
    'openDatabase("t3").url reads env "MISSING_URL", which is not set',
  )
  await databases.close()
})
