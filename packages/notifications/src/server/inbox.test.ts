import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import openBunSql from "../../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../../db/src/connectors/bun-sqlite.ts"
import type { Connector } from "../../../db/src/runtime/connector.ts"
import { createDatabase } from "../../../db/src/runtime/database.ts"
import { cursorQuery } from "../../../db/src/server/page.ts"
import type { Database, Dialect } from "../../../db/src/types.ts"
import { createInbox, type Inbox } from "./inbox.ts"
import { createNotify } from "./notify.ts"

const TABLE = "hamur_test_inbox"
const ada = { type: "User", id: "ada" }
const others = [
  { type: "User", id: "Ada" },
  { type: "User", id: "ada " },
  { type: "user", id: "ada" },
  { type: "Tenant", id: "ada" },
]

const cursorOf = (key: unknown): string => Buffer.from(JSON.stringify(key)).toString("base64url")
const rejection = (promise: Promise<unknown>): Promise<any> =>
  promise.then(
    () => undefined,
    (error: unknown) => error,
  )

function suite(name: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string): void {
  ;(skip ? describe.skip : describe)(`the inbox on ${name}${skip ? ` (${skip})` : ""}`, () => {
    let db: Database
    let inbox: Inbox
    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      inbox = createInbox(() => db, cursorQuery, TABLE)
      const key = dialect === "mysql" ? "varchar(255)" : "text"
      await db.exec(`drop table if exists ${TABLE}`)
      await db.exec(
        `create table ${TABLE} (id ${key} primary key, recipient_type ${key} not null, recipient_id ${key} not null, notification text not null, data text not null, read_at text, created_at ${key} not null)`,
      )
    })
    beforeEach(() => db.exec(`delete from ${TABLE}`))
    afterAll(async () => {
      await db.exec(`drop table if exists ${TABLE}`)
      await db.close()
    })

    const add = (id: string, to = ada, payload: unknown = { id }) =>
      inbox.add({ id, name: "invoice-paid", to, payload })
    const idsOf = async (to = ada) => (await inbox.list(to)).items.map(({ id }) => id)

    test("a delivery that runs again leaves the first row, read or not", async () => {
      await add("1", ada, { title: "Ödendi 'x'" })
      expect(await inbox.markRead(ada, "all")).toBe(1)
      await add("1", ada, { title: "again" })
      expect(await inbox.list(ada)).toEqual({
        items: [
          {
            id: "1",
            notification: "invoice-paid",
            data: { title: "Ödendi 'x'" },
            readAt: expect.any(Date),
            createdAt: expect.any(Date),
          },
        ],
        nextCursor: null,
      })
    })

    test("a notify repeated with its id adds no row, and the row that was read stays read", async () => {
      const notify = createNotify({
        load: async () => ({
          input: { "~standard": { version: 1, vendor: "test", validate: (value: unknown) => ({ value }) } },
          database: (data: unknown) => data,
        }),
        storeRow: inbox.add,
        queue: false,
        site: () => undefined,
        log: () => ({ warn: () => {}, error: () => {} }),
      } as never)
      const paid = (id: string) => notify(ada, "invoice-paid", { invoiceId: "1" }, { id })
      await paid("invoice-paid:1")
      expect(await inbox.markRead(ada, "all")).toBe(1)
      await paid("invoice-paid:1")
      expect((await inbox.list(ada)).items.map(({ readAt }) => readAt)).toEqual([expect.any(Date)])
      await paid("invoice-paid:2")
      expect(await idsOf()).toHaveLength(2)
    })

    test("pages skip and repeat nothing while rows share a created_at", async () => {
      const ids = Array.from({ length: 23 }, (_, at) => `id-${String(at).padStart(2, "0")}`)
      for (const id of ids) await add(id)
      await add("theirs", others[0])
      await db.exec(`update ${TABLE} set created_at = '2026-01-01T00:00:00.000Z' where id < 'id-15'`)
      const seen: string[] = []
      let cursor: string | undefined
      do {
        const page = await inbox.list(ada, { limit: 4, ...(cursor === undefined ? {} : { cursor }) })
        expect(page.items.length).toBeLessThanOrEqual(4)
        seen.push(...page.items.map(({ id }) => id))
        cursor = page.nextCursor ?? undefined
      } while (cursor !== undefined)
      expect(seen.slice().sort()).toEqual(ids)
      expect(seen.slice(8)).toEqual(ids.slice(0, 15).reverse())
      expect((await inbox.list(ada)).items).toHaveLength(20)
    })

    test("only the recipient's own rows are listed and marked, whatever ids and cursor are sent", async () => {
      await add("mine")
      for (const [at, to] of others.entries()) await add(`other-${at}`, to)
      const all = ["mine", ...others.map((_, at) => `other-${at}`)]
      expect(await idsOf()).toEqual(["mine"])
      const cursor = cursorOf(["9999", "zzz') OR 1=1 --"])
      expect((await inbox.list(ada, { cursor })).items.map(({ id }) => id)).toEqual(["mine"])
      expect(await inbox.markRead(ada, [...all, "x') OR ('1'='1"])).toBe(1)
      expect(await inbox.markRead(ada, "all")).toBe(0)
      for (const [at, to] of others.entries()) {
        expect(await idsOf(to)).toEqual([`other-${at}`])
        expect(await inbox.markRead(to, "all")).toBe(1)
      }
    })

    test("markRead counts what it marked, over several statements; unread leaves those out", async () => {
      for (const id of ["a", "b", "c"]) await add(id)
      const many = Array.from({ length: 200 }, (_, at) => `none-${at}`)
      expect(await inbox.markRead(ada, ["a", "a", ...many, "a", "b"])).toBe(2)
      expect(await inbox.markRead(ada, [])).toBe(0)
      expect((await inbox.list(ada, { unread: true })).items.map(({ id }) => id)).toEqual(["c"])
    })

    test("an id holding NUL, which no row can have, is skipped and the others are marked", async () => {
      await add("a")
      const many = Array.from({ length: 100 }, (_, at) => `none-${at}`)
      expect(await inbox.markRead(ada, [...many, "\0", "a"])).toBe(1)
    })

    test("a cursor that was not returned here is a 400, and a limit outside 1 to 100 or a recipient without an id a TypeError", async () => {
      const keys = [["x"], [1, 2], [true, "x"], ["\0", "x"], [null, null], [null, "x"], ["x", null]]
      for (const cursor of ["", "!", ...keys.map(cursorOf)])
        expect(await rejection(inbox.list(ada, { cursor }))).toMatchObject({
          status: 400,
          message: "Validation failed",
        })
      for (const limit of [0, 101, 1.5])
        expect(await rejection(inbox.list(ada, { limit }))).toMatchObject({
          code: "HAMUR_E6810",
          text: `listNotifications limit must be an integer from 1 to 100 (got ${limit})`,
        })
      const nobody = { type: "User" } as typeof ada
      for (const call of [inbox.list(nobody), inbox.markRead(nobody, "all"), add("x", nobody)])
        expect(await rejection(call)).toMatchObject({
          code: "HAMUR_E6823",
          text: 'A notification recipient needs type and id, both non-empty strings (got {"type":"User"})',
        })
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
