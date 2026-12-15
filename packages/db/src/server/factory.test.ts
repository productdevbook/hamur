import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import openBunSql from "../connectors/bun-sql.ts"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import type { Connector } from "../runtime/connector.ts"
import { createDatabase } from "../runtime/database.ts"
import type { Database, Dialect } from "../types.ts"
import { defineFactory, isFactory } from "./define-factory.ts"
import { createFactory } from "./factory-core.ts"
import type { Fake } from "./fake.ts"

const TABLE = "hamur_factory_users"
const KEY: Record<Dialect, string> = {
  sqlite: "integer primary key",
  postgres: "serial primary key",
  mysql: "integer primary key auto_increment",
}

type Fields = Record<string, any>

interface Loose {
  make(count?: number, overrides?: Fields | ((n: number) => Fields)): Fields[]
  create(count?: number, overrides?: Fields | ((n: number) => Fields)): Promise<Fields[]>
}

// The tables other files of the repo declare must not decide what this test may name.
const openFactory = createFactory as unknown as (
  table: string,
  connection: string,
  definition: unknown,
  open: () => Database,
) => Loose

const users = defineFactory(((n: number, fake: Fake) => ({
  email: fake.email(n),
  name: fake.name(),
  age: fake.int(18, 90),
})) as never)

test("defineFactory returns a factory that isFactory knows, and takes only a function", () => {
  expect(isFactory(users)).toBe(true)
  expect(isFactory({ make: () => ({}) })).toBe(false)
  expect(() => defineFactory("x" as never)).toThrow(
    diagnostic({ code: "HAMUR_E5559", message: "defineFactory takes a function (n, fake) => row" }, {}),
  )
})

function suite(label: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) {
  describe.skipIf(skip !== undefined)(`${label}: factory${skip ? ` (skipped: ${skip})` : ""}`, () => {
    let db: Database

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      await db.exec(`drop table if exists ${TABLE}`)
      await db.exec(
        `create table ${TABLE} (id ${KEY[dialect]}, email varchar(64) not null unique, name varchar(64), age integer)`,
      )
    })

    afterAll(async () => {
      await db.exec(`drop table if exists ${TABLE}`).catch(() => {})
      await db.close()
    })

    const make = () => openFactory(TABLE, "default", users, () => db)
    const count = async () => (await db.first<{ n: number | string }>`select count(*) as n from hamur_factory_users`)!.n

    test("make counts n from 1 per factory value and does not touch the database", async () => {
      const factory = make()
      const first = factory.make(2)
      const next = factory.make()
      expect(first.map((row) => row.email.replace(/^[a-z]+/, ""))).toEqual(["1@example.com", "2@example.com"])
      expect(next[0]!.email.replace(/^[a-z]+/, "")).toBe("3@example.com")
      expect(factory.make(0)).toEqual([])
      expect(() => factory.make(-1)).toThrow(`factory("${TABLE}") count must be an integer from 0`)
      expect(() => factory.make(1.5)).toThrow(`factory("${TABLE}") count must be an integer from 0`)
      expect(Number(await count())).toBe(0)
    })

    test("overrides as an object or a function of n replace the factory's values; two factory values give the same rows", () => {
      const a = make().make(2, { name: "Fixed" })
      const b = make().make(2, (n) => ({ name: `Fixed ${n}` }))
      expect(a.map((row) => row.name)).toEqual(["Fixed", "Fixed"])
      expect(b.map((row) => row.name)).toEqual(["Fixed 1", "Fixed 2"])
      expect(a.map((row) => row.email)).toEqual(b.map((row) => row.email))
      expect(make().make(3)).toEqual(make().make(3))
    })

    test("create inserts the rows in one batch and returns them with their ids, in order", async () => {
      const factory = make()
      const rows = await factory.create(3, (n) => ({ email: `created${n}@example.com` }))
      expect(rows.map((row) => row.email)).toEqual([
        "created1@example.com",
        "created2@example.com",
        "created3@example.com",
      ])
      const ids = rows.map((row) => Number(row.id))
      expect(ids.every((id) => id > 0)).toBe(true)
      expect(new Set(ids).size).toBe(3)
      expect(ids).toEqual([...ids].sort((a, b) => a - b))
      expect(rows[0]).toMatchObject({ name: expect.any(String), age: expect.any(Number) })
      expect(Number(await count())).toBe(3)
      expect(await factory.create(0)).toEqual([])
      const [one] = await factory.create(1, { email: "one@example.com", id: 900 })
      expect(Number(one!.id)).toBe(900)
    })

    test("a failing row rolls back the whole create", async () => {
      const before = Number(await count())
      await expect(make().create(3, (n) => ({ email: `rollback${n === 3 ? 1 : n}@example.com` }))).rejects.toThrow()
      expect(Number(await count())).toBe(before)
    })

    test("a value of undefined is left out, so the column's default applies", async () => {
      const [row] = await make().create(1, { email: "undefined@example.com", name: undefined, age: undefined })
      expect(row).toMatchObject({ name: null, age: null })
    })

    test("a key that is not a column name is refused before any SQL", async () => {
      await expect(make().create(1, { 'a"b': 1 })).rejects.toThrow(`factory("${TABLE}"): "a"b" is not a column name`)
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
suite(
  "bun-sql (postgres)",
  "postgres",
  () => openBunSql({ name: "default", dialect: "postgres", url: postgres }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)

const mysql = process.env.HAMUR_TEST_MYSQL_URL
suite(
  "bun-sql (mysql)",
  "mysql",
  () => openBunSql({ name: "default", dialect: "mysql", url: mysql }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)
