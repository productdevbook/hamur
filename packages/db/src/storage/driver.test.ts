import { afterAll, describe, expect, setSystemTime, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import openBunSql from "../connectors/bun-sql.ts"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import openD1 from "../connectors/d1.ts"
import { fakeD1 } from "../connectors/d1-fake.ts"
import { createDatabase } from "../runtime/database.ts"
import type { Database, Dialect } from "../types.ts"
import { mountStorage, unmountStorage, useStorage, withLock } from "hamur/server"
import { storageMountDriver } from "hamur/server/internal"
import { dbStorageDriver, MAX_KEY_BYTES } from "./driver.ts"

const encode = (value: string) => new TextEncoder().encode(value)
const dirs: string[] = []
const databases: Database[] = []
afterAll(async () => {
  await Promise.all(databases.map((db) => db.close()))
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

interface Target {
  name: string
  dialect: Dialect
  /** A new connection to the same database each call. */
  connect: () => Promise<Database>
  skip?: string
}

const postgresUrl = process.env.HAMUR_TEST_POSTGRES_URL
const mysqlUrl = process.env.HAMUR_TEST_MYSQL_URL

const directory = await mkdtemp(join(tmpdir(), "hamur-db-storage-"))
dirs.push(directory)
const d1 = fakeD1()

const targets: Target[] = [
  {
    name: "bun-sqlite",
    dialect: "sqlite",
    connect: async () =>
      createDatabase("test", "sqlite", () =>
        openBunSqlite({ name: "test", dialect: "sqlite", path: join(directory, "db.sqlite") }),
      ),
  },
  {
    name: "d1",
    dialect: "sqlite",
    connect: async () =>
      createDatabase("test", "sqlite", () =>
        openD1({ name: "test", dialect: "sqlite", binding: "DB" }, async () => ({ DB: d1 })),
      ),
  },
  {
    name: "postgres",
    dialect: "postgres",
    connect: async () =>
      createDatabase("test", "postgres", () => openBunSql({ name: "test", dialect: "postgres", url: postgresUrl })),
    skip: postgresUrl ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
  },
  {
    name: "mysql",
    dialect: "mysql",
    connect: async () =>
      createDatabase("test", "mysql", () => openBunSql({ name: "test", dialect: "mysql", url: mysqlUrl })),
    skip: mysqlUrl ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
  },
]

let tables = 0
const quote = (dialect: Dialect, name: string) => (dialect === "mysql" ? `\`${name}\`` : `"${name}"`)

for (const target of targets) {
  ;(target.skip ? describe.skip : describe)(
    `db storage driver on ${target.name}${target.skip ? ` (${target.skip})` : ""}`,
    () => {
      let main: Database | undefined
      async function connect(): Promise<Database> {
        const db = await target.connect()
        databases.push(db)
        return db
      }
      const closed = (dbs: Database[]) => Promise.all(dbs.map((db) => db.close()))
      async function fresh() {
        const table = `hamur_d${process.pid}_${++tables}`
        const db = (main ??= await connect())
        if (target.dialect !== "sqlite") await db.exec(`DROP TABLE IF EXISTS ${quote(target.dialect, table)}`)
        return { db, table, driver: dbStorageDriver(() => db, { table }) }
      }

      test("a prefix matches % and _ literally, and by case", async () => {
        const { driver } = await fresh()
        for (const key of ["a_b", "a_b:1", "axb:1", "a%:1", "abc:1", "A_B:1", "a!:1", "a!!:1"])
          await driver.setItem(key, encode(key))
        expect(await driver.getKeys("a_b")).toEqual(["a_b", "a_b:1"])
        expect(await driver.getKeys("a%")).toEqual(["a%:1"])
        expect(await driver.getKeys("a!")).toEqual(["a!:1"])
        expect(await driver.getKeys("A_B")).toEqual(["A_B:1"])
        await driver.clear("a_b")
        expect((await driver.getKeys("")).sort()).toEqual(["A_B:1", "a!!:1", "a!:1", "a%:1", "abc:1", "axb:1"])
        await driver.clear("a%")
        expect(await driver.getItem("axb:1")).toEqual(encode("axb:1"))
        expect(await driver.getItem("a%:1")).toBeUndefined()
      })

      test("keys differ by case and by a trailing space, and non-ASCII keys list under their prefix", async () => {
        const { driver } = await fresh()
        for (const key of ["k", "K", "k ", "ı:ç", "ı:ç:ö", "ı"]) await driver.setItem(key, encode(key))
        for (const key of ["k", "K", "k "]) expect(await driver.getItem(key)).toEqual(encode(key))
        expect(await driver.getKeys("ı")).toEqual(["ı", "ı:ç", "ı:ç:ö"].sort())
        await driver.removeItem("k")
        expect(await driver.getItem("k")).toBeUndefined()
        expect(await driver.getItem("k ")).toEqual(encode("k "))
      })

      test("getItems reads more keys than one statement binds", async () => {
        const { driver } = await fresh()
        const keys = Array.from({ length: 250 }, (_, i) => `key:${i}`)
        await driver.setItems(keys.map((key) => ({ key, value: encode(key) })))
        const found = await driver.getItems([...keys, "missing"])
        expect(found.slice(0, 250).every((value, i) => new TextDecoder().decode(value) === keys[i])).toBe(true)
        expect(found[250]).toBeUndefined()
      })

      test("setItems is one transaction: a failing item leaves nothing", async () => {
        const { driver } = await fresh()
        await driver.setItem("before", encode("1"))
        await expect(
          driver.setItems([
            { key: "one", value: encode("1") },
            { key: "bad", value: null as never },
            { key: "two", value: encode("2") },
            { key: "before", value: undefined },
          ]),
        ).rejects.toThrow()
        expect(await driver.getItems(["before", "one", "two"])).toEqual([encode("1"), undefined, undefined])
      })

      test("the table is created once by instances starting at the same time", async () => {
        const table = `hamur_c${process.pid}_${++tables}`
        const dbs = await Promise.all(Array.from({ length: 6 }, connect))
        if (target.dialect !== "sqlite") await dbs[0]!.exec(`DROP TABLE IF EXISTS ${quote(target.dialect, table)}`)
        const drivers = dbs.map((db) => dbStorageDriver(() => db, { table }))
        await Promise.all(drivers.map((driver, i) => driver.setItem(`k${i}`, encode(String(i)))))
        expect((await drivers[0]!.getKeys("")).length).toBe(6)
        await closed(dbs)
      })

      test("the table can be created again over an existing one, and a table of another name is another store", async () => {
        const { db, table, driver } = await fresh()
        await driver.setItem("k", encode("v"))
        expect(await dbStorageDriver(() => db, { table }).getItem("k")).toEqual(encode("v"))
        expect(await dbStorageDriver(() => db, { table: `${table}_other` }).getItem("k")).toBeUndefined()
        expect(() => dbStorageDriver(() => db, { table: 'x"; DROP TABLE y; --' })).toThrow(
          "Invalid db storage table name",
        )
      })

      test("bytes that are not text round-trip, and a value larger than 64 KB", async () => {
        const { driver } = await fresh()
        const odd = new Uint8Array([0, 255, 254, 10, 0, 1])
        const big = Uint8Array.from({ length: 200_000 }, (_, i) => i % 251)
        await driver.setItem("odd", odd)
        await driver.setItem("big", big)
        expect(await driver.getItem("odd")).toEqual(odd)
        expect(await driver.getItem("big")).toEqual(big)
        expect((await driver.getMeta("big"))?.size).toBe(200_000)
        expect(await driver.increment("odd", 1)).toBeUndefined()
        expect(await driver.getItem("odd")).toEqual(odd)
      })

      test("increment: non-canonical and unsafe stored values are refused and left as they are", async () => {
        const { driver } = await fresh()
        for (const value of ["007", "+5", "1.5", "-0", "", "99999999999999999999", "9007199254740993"]) {
          await driver.setItem("k", encode(value))
          expect(await driver.increment("k", 1)).toBeUndefined()
          expect(await driver.getItem("k")).toEqual(encode(value))
        }
        await driver.setItem("k", encode("-5"))
        expect(await driver.increment("k", 2)).toBe(-3)
        await driver.setItem("top", encode(String(Number.MAX_SAFE_INTEGER)))
        expect(await driver.increment("top", 1)).toBeUndefined()
        expect(await driver.increment("top", -1)).toBe(Number.MAX_SAFE_INTEGER - 1)
      })

      test("increment: an expired value restarts at by with the new expiry", async () => {
        const { driver } = await fresh()
        await driver.setItem("e", encode("41"), Date.now() - 1000)
        const expires = Date.now() + 60_000
        expect(await driver.increment("e", 5, expires)).toBe(5)
        expect((await driver.getMeta("e"))?.expires).toBe(expires)
        await driver.setItem("g", encode("not a number"), Date.now() - 1000)
        expect(await driver.increment("g", 2)).toBe(2)
      })

      test("increment: 4 instances add 50 each concurrently and the total is exact", async () => {
        const { db, table } = await fresh()
        const others = await Promise.all(Array.from({ length: 3 }, connect))
        const drivers = [
          dbStorageDriver(() => db, { table }),
          ...others.map((other) => dbStorageDriver(() => other, { table })),
        ]
        await drivers[0]!.setItem("warm", encode("0"))
        await Promise.all(drivers.map((driver) => driver.getKeys("")))
        const results = (
          await Promise.all(Array.from({ length: 200 }, (_, i) => drivers[i % 4]!.increment("count", 1, undefined)))
        ).map(Number)
        expect(await drivers[0]!.getItem("count")).toEqual(encode("200"))
        expect(results.sort((a, b) => a - b)).toEqual(Array.from({ length: 200 }, (_, i) => i + 1))
        await closed(others)
      })

      test("a lock goes to one of 20 callers on two instances, only its holder removes it, and an ended lease is taken over", async () => {
        const { db, table } = await fresh()
        const other = await connect()
        const mounts = ["lock-one", "lock-two"]
        mountStorage(
          mounts[0]!,
          dbStorageDriver(() => db, { table }),
        )
        mountStorage(
          mounts[1]!,
          dbStorageDriver(() => other, { table }),
        )
        const storage = useStorage(mounts[0]!)
        try {
          const gate = Promise.withResolvers<void>()
          const refused = Promise.withResolvers<void>()
          let left = 19
          const calls = Array.from({ length: 20 }, async (_, i) => {
            const answer = await withLock("job", () => gate.promise, { storage: mounts[i % 2]! })
            if (!answer.ran && --left === 0) refused.resolve()
            return answer
          })
          await refused.promise
          gate.resolve()
          expect((await Promise.all(calls)).filter((answer) => answer.ran)).toHaveLength(1)
          expect(await storage.hasItem("lock:job")).toBe(false)

          const replaced = await withLock("job", () => storage.setItem("lock:job", 7, { ttl: 60 }), {
            storage: mounts[1]!,
          })
          expect(replaced.ran).toBe(true)
          expect(await storage.getItem("lock:job")).toBe(7)
          expect(await withLock("job", async () => 1, { storage: mounts[0]! })).toEqual({ ran: false })
          setSystemTime(new Date(Date.now() + 61_000))
          expect(await withLock("job", async () => 2, { storage: mounts[0]! })).toEqual({ ran: true, value: 2 })
          expect(await storage.hasItem("lock:job")).toBe(false)
        } finally {
          setSystemTime()
          for (const name of mounts) await unmountStorage(name)
          await closed([other])
        }
      })

      test("two mounts on one table never see each other's rows", async () => {
        const { db, table } = await fresh()
        const sessions = dbStorageDriver(() => db, { table }, "sessions")
        const cache = dbStorageDriver(() => db, { table }, "cache")
        const nested = dbStorageDriver(() => db, { table }, "cache|x")
        await sessions.setItem("user:1", encode("session"))
        await cache.setItem("user:1", encode("cached"))
        await nested.setItem("user:1", encode("nested"))
        expect(await cache.getItem("user:1")).toEqual(encode("cached"))
        expect(await sessions.getKeys("")).toEqual(["user:1"])
        expect(await sessions.getKeys("user")).toEqual(["user:1"])
        expect(await cache.getItems(["user:1", "other"])).toEqual([encode("cached"), undefined])
        await cache.clear("")
        expect(await cache.getKeys("")).toEqual([])
        expect(await sessions.getItem("user:1")).toEqual(encode("session"))
        expect(await nested.getItem("user:1")).toEqual(encode("nested"))
        await cache.setItem("a", encode("1"))
        await cache.clear("a")
        expect(await sessions.getKeys("")).toEqual(["user:1"])
      })

      test("40 concurrent setItems over the same keys in opposite orders all succeed", async () => {
        const { db, table } = await fresh()
        // a second SQLite connection of this process blocks the thread in BEGIN IMMEDIATE while the holder cannot run
        const others = await Promise.all(Array.from({ length: target.dialect === "sqlite" ? 0 : 3 }, connect))
        const drivers = [
          dbStorageDriver(() => db, { table }),
          ...others.map((other) => dbStorageDriver(() => other, { table })),
        ]
        await drivers[0]!.getKeys("")
        const keys = Array.from({ length: 30 }, (_, i) => `k:${i}`)
        const results = await Promise.allSettled(
          Array.from({ length: 40 }, (_, i) =>
            drivers[i % drivers.length]!.setItems(
              (i % 2 ? [...keys].reverse() : keys).map((key) => ({ key, value: encode(String(i)) })),
            ),
          ),
        )
        expect(results.filter((result) => result.status === "rejected")).toEqual([])
        await closed(others)
      })

      test("a key over the limit is refused before the query, with its <key>$ record counted, on every dialect", async () => {
        const { driver } = await fresh()
        const fits = "k".repeat(MAX_KEY_BYTES - 1)
        await driver.setItem(fits, encode("1"))
        await driver.setItem(`${fits}$`, encode("meta"))
        expect(await driver.getItem(fits)).toEqual(encode("1"))
        for (const key of ["k".repeat(MAX_KEY_BYTES), "ü".repeat(MAX_KEY_BYTES / 2)]) {
          await expect(driver.setItem(key, encode("1"))).rejects.toThrow(
            new RegExp(`db storage key "k{40}…|db storage key "ü{40}…`),
          )
          await expect(
            driver.setItems([
              { key: "ok", value: encode("1") },
              { key, value: encode("1") },
            ]),
          ).rejects.toThrow("is too long")
          await expect(driver.increment(key, 1)).rejects.toThrow("is too long")
          expect(await driver.getItem("ok")).toBeUndefined()
        }
      })

      test("increment refuses a stored value outside the safe range or int64, and leaves it", async () => {
        const { driver } = await fresh()
        for (const value of [
          "9007199254740992",
          "-9007199254740992",
          "-9223372036854775808",
          "9223372036854775807",
          "9223372036854775808",
        ]) {
          await driver.setItem("k", encode(value))
          expect(await driver.increment("k", -1)).toBeUndefined()
          expect(await driver.increment("k", 0)).toBeUndefined()
          expect(await driver.getItem("k")).toEqual(encode(value))
        }
      })

      test.skipIf(target.name === "d1")(
        "a storage call inside db.transaction uses another connection, or says why it cannot",
        async () => {
          const { db, table, driver } = await fresh()
          const inside = db.transaction(async () => {
            await driver.setItem("in-tx", encode("1"))
            return driver.increment("count", 2)
          })
          if (target.dialect === "sqlite") {
            await expect(inside).rejects.toThrow('Database "test" has one connection, which db.transaction holds')
            return
          }
          expect(await inside).toBe(2)
          expect(await driver.getItem("in-tx")).toEqual(encode("1"))
          expect(await dbStorageDriver(() => db, { table }).getItem("in-tx")).toEqual(encode("1"))
        },
      )

      test("the table has an index on expires, created once and again over an existing table", async () => {
        const { db, table, driver } = await fresh()
        await driver.setItem("k", encode("v"))
        const name = `${table}_expires_idx`
        const text =
          target.dialect === "postgres"
            ? `SELECT indexname AS found FROM pg_indexes WHERE tablename = '${table}' AND indexname = '${name}'`
            : target.dialect === "mysql"
              ? `SELECT index_name AS found FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = '${table}' AND index_name = '${name}'`
              : `SELECT name AS found FROM sqlite_master WHERE type = 'index' AND name = '${name}'`
        const found = async () => (await db.sql(Object.assign([text], { raw: [text] }) as never)).length
        expect(await found()).toBe(1)
        await dbStorageDriver(() => db, { table }).getItem("k")
        expect(await found()).toBe(1)
      })

      test("every 128th write deletes a bounded number of expired rows", async () => {
        const { db, table, driver } = await fresh()
        for (let i = 0; i < 120; i++) await driver.setItem(`gone:${i}`, encode("x"), Date.now() - 1000)
        const text = `SELECT ${quote(target.dialect, "key")} FROM ${quote(target.dialect, table)}`
        const rows = async () => (await db.sql(Object.assign([text], { raw: [text] }) as never)).length
        expect(await rows()).toBe(120)
        for (let i = 0; i < 8; i++) await driver.setItem(`live:${i}`, encode("x"))
        expect(await rows()).toBe(28)
        for (let i = 0; i < 128; i++) await driver.setItem(`live:${i % 8}`, encode("x"))
        expect(await rows()).toBe(8)
      })

      test("increment: concurrent calls with by of different signs add up", async () => {
        const { driver } = await fresh()
        await Promise.all(Array.from({ length: 100 }, (_, i) => driver.increment("sum", i % 2 ? -3 : 7)))
        expect(await driver.getItem("sum")).toEqual(encode(String(50 * 7 - 50 * 3)))
      })
    },
  )
}

test("the driver names itself db, which @hamur/auth's single-use check counts as atomic; a copy of it is a custom driver", async () => {
  const unused = (): Database => {
    throw new Error("no query runs")
  }
  try {
    mountStorage("session-1952", dbStorageDriver(unused))
    expect(await storageMountDriver("session-1952")).toEqual({ driver: "db", encrypt: false })
    mountStorage("session-1952", { ...dbStorageDriver(unused) })
    expect(await storageMountDriver("session-1952")).toEqual({ driver: "custom", encrypt: false })
  } finally {
    await unmountStorage("session-1952")
  }
})
