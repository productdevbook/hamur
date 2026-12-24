import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ownDatabase } from "../../../../tests/utils/own-database.ts"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import { fakeD1 } from "../../../db/src/connectors/d1-fake.ts"
import openD1 from "../../../db/src/connectors/d1.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { MIGRATIONS_DIR } from "../build/migrations.ts"
import { checkBy, customersOf, markDeleted, readCopy, storeState } from "./copy.ts"
import { emptyState, type CustomerState } from "./state.ts"

const holding = (...benefits: string[]): CustomerState => ({
  ...emptyState(),
  benefits: benefits.map((benefit) => ({ grant: `grant of ${benefit}`, benefit })),
})
const at = (second: number) => new Date(Date.UTC(2027, 0, 10, 10, 0, second, 250))

/** `db` on which `between` runs once, after the next read of a row and before what is written because of it. */
function interrupted(db: Database, between: () => Promise<unknown>): Database {
  let left: typeof between | undefined = between
  return new Proxy(db, {
    get(target, key) {
      const value: unknown = Reflect.get(target, key)
      if (typeof value !== "function") return value
      if (key !== "first") return value.bind(target)
      return async (...query: unknown[]) => {
        const row: unknown = await value.apply(target, query)
        const run = left
        left = undefined
        await run?.()
        return row
      }
    },
  })
}

function suite(label: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string): void {
  describe.skipIf(skip !== undefined)(`${label}${skip ? ` (skipped: ${skip})` : ""}`, () => {
    let db: Database
    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      await db.exec(await readFile(join(MIGRATIONS_DIR, dialect, "0001_polar.sql"), "utf8"))
    })
    afterAll(() => db.close())
    beforeEach(async () => {
      await db.run`delete from polar_customers`
      await db.run`delete from polar_events`
    })

    const store = async (state: CustomerState, asOf: Date, on = db, polarId?: string) =>
      (await storeState(on, "sandbox", "u1", { state, polarId, asOf })).stored
    const TELLS = { benefits: ["pro", "handbook"], settle: 120_000, now: () => at(0).getTime() }
    const told = async (state: CustomerState, asOf: Date, on = db) =>
      storeState(on, "sandbox", "u1", { state, polarId: undefined, asOf }, TELLS)
    const kinds = async () => {
      const rows = await db.sql<{ name: string; payload: unknown }>`select name, payload from polar_events`
      return rows
        .map(({ name, payload }) => {
          const { customer, benefit } = (typeof payload === "string" ? JSON.parse(payload) : payload) as Record<
            string,
            string
          >
          return `${name} ${customer} ${benefit}`
        })
        .toSorted()
    }
    const copy = () => readCopy(db, "sandbox", "u1")

    test("a state is kept with its time, for its server only", async () => {
      expect(await copy()).toEqual({ state: undefined, asOf: undefined })
      expect(await store(holding("pro"), at(1))).toBe(true)
      expect(await copy()).toEqual({ state: holding("pro"), asOf: at(1) })
      expect(await readCopy(db, "production", "u1")).toEqual({ state: undefined, asOf: undefined })
      expect(await readCopy(db, "sandbox", "u2")).toEqual({ state: undefined, asOf: undefined })
      const row = await db.first<{ check_at: Date | string }>`select check_at from polar_customers where id = ${"u1"}`
      expect(new Date(row!.check_at)).toEqual(new Date(at(1).getTime() + 86_400_000))
    })

    test("a later state takes its place, and the same or an earlier one does not", async () => {
      expect(await store(holding("pro"), at(2))).toBe(true)
      expect(await store(holding("pro"), at(2))).toBe(false)
      expect(await store(holding("old"), at(1))).toBe(false)
      expect(await copy()).toEqual({ state: holding("pro"), asOf: at(2) })
      expect(await store(emptyState(), at(3))).toBe(true)
      expect(await copy()).toEqual({ state: { ...emptyState(), emptySince: at(3).toISOString() }, asOf: at(3) })
    })

    test("Polar's own ID finds the row, and a state that does not name it leaves it", async () => {
      await store(holding("pro"), at(1), db, "polar-1")
      await store(emptyState(), at(2))
      expect(await customersOf(db, "sandbox", "polar-1")).toEqual(["u1"])
      expect(await customersOf(db, "production", "polar-1")).toEqual([])
      await store(holding("pro"), at(3), db, "polar-2")
      expect([await customersOf(db, "sandbox", "polar-1"), await customersOf(db, "sandbox", "polar-2")]).toEqual([
        [],
        ["u1"],
      ])
    })

    test("a customer is due at the earlier of two times, with and without a row", async () => {
      const due = async (id: string) => {
        const row = await db.first<{ check_at: Date | string }>`select check_at from polar_customers where id = ${id}`
        return new Date(row!.check_at)
      }
      await store(holding("pro"), at(1))
      for (const id of ["u1", "u7"]) {
        await checkBy(db, "sandbox", id, at(9))
        await checkBy(db, "sandbox", id, at(12))
        expect(await due(id)).toEqual(at(9))
      }
      expect(await copy()).toEqual({ state: holding("pro"), asOf: at(1) })
    })

    test("another state of the same millisecond makes the customer due, and the same one does not", async () => {
      const due = async () => {
        const row = await db.first<{
          check_at: Date | string
        }>`select check_at from polar_customers where id = ${"u1"}`
        return new Date(row!.check_at)
      }
      const state: CustomerState = {
        ...holding("pro"),
        meters: [{ meter: "api-calls", used: 12.5, included: 100, balance: 87.5 }],
      }
      await store(state, at(2))
      expect(await store(state, at(2))).toBe(false)
      expect(await store(emptyState(), at(1))).toBe(false)
      expect(await due()).toEqual(new Date(at(2).getTime() + 86_400_000))
      expect(await store(emptyState(), at(2))).toBe(false)
      expect([await due(), await copy()]).toEqual([at(2), { state, asOf: at(2) }])
      expect(await store(state, at(3))).toBe(true)
      expect(await due()).toEqual(new Date(at(3).getTime() + 86_400_000))

      const overtaken = interrupted(db, () => store(emptyState(), at(5)))
      expect(await store(emptyState(), at(3), overtaken)).toBe(false)
      expect(await due()).toEqual(new Date(at(5).getTime() + 86_400_000))
    })

    test("of states stored at once the latest stays, whichever is written last", async () => {
      for (const first of [true, false]) {
        const seconds = first ? [1, 2, 3] : [3, 2, 1]
        await db.run`delete from polar_customers`
        await Promise.all(seconds.map((second) => store(holding(`of ${second}`), at(second))))
        expect(await copy()).toEqual({ state: holding("of 3"), asOf: at(3) })
      }
    })

    test("a state that was overtaken between its read and its write does not undo the later one", async () => {
      const later = interrupted(db, () => store(emptyState(), at(9)))
      expect(await store(holding("pro"), at(5), later)).toBe(false)
      expect((await copy()).asOf).toEqual(at(9))

      const revoked = interrupted(db, () => store(emptyState(), at(11)))
      expect(await store(holding("pro"), at(10), revoked)).toBe(false)
      expect((await copy()).state!.benefits).toEqual([])

      const earlier = interrupted(db, () => store(holding("old"), at(12)))
      expect(await store(holding("pro"), at(13), earlier)).toBe(true)
      expect(await copy()).toEqual({ state: holding("pro"), asOf: at(13) })
    })

    test("a row that keeps changing is an error after five more reads", async () => {
      let reads = 0
      let second = 0
      const never = new Proxy(db, {
        get(target, key) {
          const value: unknown = Reflect.get(target, key)
          if (typeof value !== "function") return value
          if (key !== "first") return value.bind(target)
          return async (...query: unknown[]) => {
            reads++
            const row: unknown = await value.apply(target, query)
            await store(holding(`of ${++second}`), at(second))
            return row
          }
        },
      })
      await expect(store(holding("pro"), at(50), never)).rejects.toThrow(
        "The copy of a customer kept changing while it was written",
      )
      expect(reads).toBe(6)
    })

    test("the events of a state are rows once it is stored, for the listed benefits that are new", async () => {
      const first = await told(holding("pro", "of-another-app"), at(1))
      expect(first).toMatchObject({ stored: true, events: [expect.stringMatching(/^access\.granted:[\da-f]{64}$/)] })
      expect(await told(holding("pro", "of-another-app"), at(1))).toEqual({ stored: false, events: [] })
      expect((await told(holding("handbook", "pro"), at(2))).events).toHaveLength(1)
      expect(await told(holding("pro", "handbook"), at(3))).toEqual({ stored: true, events: [] })
      expect(await kinds()).toEqual(["polar.access.granted u1 handbook", "polar.access.granted u1 pro"])
    })

    test("a benefit is told as gone once it was for 2 minutes, and one that is back before that is not told", async () => {
      const due = async () => {
        const row = await db.first<{ check_at: Date | string }>`select check_at from polar_customers where id = ${"u1"}`
        return new Date(row!.check_at)
      }
      await told(holding("pro"), at(1))
      expect((await told(emptyState(), at(10))).events).toEqual([])
      expect(await due()).toEqual(at(130))
      expect((await told(holding("pro"), at(11))).events).toEqual([])
      expect((await told(emptyState(), at(20))).events).toEqual([])
      expect((await told(emptyState(), at(139))).events).toEqual([])
      expect(await due()).toEqual(at(140))
      expect((await told(emptyState(), at(140))).events).toHaveLength(1)
      expect((await told(emptyState(), at(300))).events).toEqual([])
      expect((await told(holding("pro"), at(301))).events).toHaveLength(1)
      expect(await kinds()).toEqual([
        "polar.access.granted u1 pro",
        "polar.access.granted u1 pro",
        "polar.access.revoked u1 pro",
      ])
    })

    const dueOf = async () => {
      const row = await db.first<{ check_at: Date | string }>`select check_at from polar_customers where id = ${"u1"}`
      return new Date(row!.check_at)
    }

    test("a benefit that is back after it was gone is looked at again in 2 minutes, since Polar may have it from a cache", async () => {
      await told(holding("pro"), at(1))
      await told(emptyState(), at(10))
      await told(holding("pro"), at(12))
      expect(await dueOf()).toEqual(at(132))
      await told(holding("pro"), at(40))
      expect(await dueOf()).toEqual(at(132))
      expect((await copy()).state?.leaving?.map(({ benefit }) => benefit)).toEqual(["pro"])
      await told(emptyState(), at(132))
      expect((await told(emptyState(), at(252))).events).toHaveLength(1)
      expect(await kinds()).toEqual(["polar.access.granted u1 pro", "polar.access.revoked u1 pro"])
    })

    test("a benefit that is still back after 2 minutes was never lost", async () => {
      await told(holding("pro"), at(1))
      await told(emptyState(), at(10))
      await told(holding("pro"), at(12))
      await told(holding("pro"), at(132))
      expect(await copy()).toEqual({ state: holding("pro"), asOf: at(132) })
      expect(await dueOf()).toEqual(new Date(at(132).getTime() + 86_400_000))
      expect(await kinds()).toEqual(["polar.access.granted u1 pro"])
    })

    test("a buyer stays due after a state from before that time, and no longer after a later one", async () => {
      await store(emptyState(), at(1))
      await checkBy(db, "sandbox", "u1", at(9))
      await store(emptyState(), at(5))
      expect(await dueOf()).toEqual(at(9))
      await store(holding("pro"), at(10))
      expect(await dueOf()).toEqual(new Date(at(10).getTime() + 86_400_000))
    })

    test("nothing is told of a state that lost to another, nor of a customer who is about to be deleted", async () => {
      const overtaken = interrupted(db, () => told(holding("handbook"), at(9)))
      expect(await told(holding("pro"), at(5), overtaken)).toEqual({ stored: false, events: [] })
      const same = interrupted(db, () => store(emptyState(), at(20)))
      expect(await told(holding("handbook", "pro"), at(20), same)).toEqual({ stored: false, events: [] })
      await db.run`update polar_customers set delete_at = ${at(30)}`
      expect(await told(holding("handbook", "pro"), at(31))).toEqual({ stored: false, events: [] })
      expect(await kinds()).toEqual(["polar.access.granted u1 handbook"])
    })

    test("a state that was read before the account was deleted is not written back", async () => {
      for (const known of [true, false]) {
        await db.run`delete from polar_customers`
        if (known) await store(holding("pro"), at(1))
        const late = interrupted(db, () => markDeleted(db, "sandbox", "u1", at(2)))
        expect(await told(holding("pro", "handbook"), at(3), late)).toEqual({ stored: false, events: [] })
        const row = await db.first<{ state: unknown }>`select state from polar_customers where id = 'u1'`
        expect(row!.state).toBeNull()
      }
      expect(await kinds()).toEqual([])
    })

    test("a customer whose deletion is written down has nothing, whatever is stored after", async () => {
      await store(holding("pro"), at(1))
      for (const column of ["delete_at", "deleted_at"]) {
        if (column === "delete_at") await db.run`update polar_customers set delete_at = ${at(2)}`
        else await db.run`update polar_customers set delete_at = null, deleted_at = ${at(2)}`
        await store(holding("pro"), at(column === "delete_at" ? 3 : 4))
        expect((await copy()).state, column).toBeUndefined()
      }
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
suite("d1 (fake env.DB over bun:sqlite)", "sqlite", () =>
  openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
)
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_polar_copy")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_polar_copy")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)
