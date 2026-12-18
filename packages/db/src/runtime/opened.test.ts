import { afterAll, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import openBunSqlite from "../connectors/bun-sqlite.ts"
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
  expect(databases.find("t1")).toBeUndefined()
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

test("a database opened again after its idle close is a new one", async () => {
  const { databases, clock } = setup()
  const path = join(dir, "again.sqlite")
  const first = databases.open("t1", { connector: "bun-sqlite", path }, { idleTimeout: 1 })
  await first.sql`select 1`
  clock.advance(1000)
  await settle()
  const second = databases.open("t1", { connector: "bun-sqlite", path })
  expect(second).not.toBe(first)
  expect(databases.find("t1")).toBe(second)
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
    'openDatabase("t1").url must be a URL or env("NAME") (got undefined)',
  )
  expect(() => databases.open("t1", { connector: "bun-sqlite", path: "x.sqlite" }, { idleTimeout: -1 })).toThrow(
    'openDatabase("t1").idleTimeout must be a number of seconds, 0 or more (got -1)',
  )
  expect(() => databases.open("", { connector: "bun-sqlite", path: "x.sqlite" })).toThrow(
    'The name of openDatabase must be a non-empty string (got "")',
  )
})

test("bun-sql opens with the url read from env and the searchPath, its dialect from the url", async () => {
  const options: ConnectorOptions[] = []
  const fake = async () => ({
    default: (given: ConnectorOptions) => (options.push(given), openBunSqlite({ ...given, path: ":memory:" })),
  })
  const { databases } = setup(
    { preset: "bun", presets: PRESETS, connectors: { "bun-sql": fake } },
    { TENANT_URL: "postgres://db/app" },
  )
  const db = databases.open("t1", { connector: "bun-sql", url: { "~env": "TENANT_URL" }, searchPath: "tenant_t1" })
  expect(db.dialect).toBe("postgres")
  await db.exec("select 1")
  expect(options).toEqual([{ name: "t1", dialect: "postgres", url: "postgres://db/app", searchPath: "tenant_t1" }])
  expect(databases.open("t2", { connector: "bun-sql", url: "mysql://db/app" }).dialect).toBe("mysql")
  const unset = databases.open("t3", { connector: "bun-sql", url: { "~env": "MISSING_URL" } })
  await expect(Promise.resolve(unset.sql`select 1`)).rejects.toThrow(
    'openDatabase("t3").url reads env "MISSING_URL", which is not set',
  )
  await databases.close()
})
