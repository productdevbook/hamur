import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createSqlFragment, DiagnosticError } from "hamur/server/internal"
import { HAMUR_E5535 } from "../diagnostics/HAMUR_E5535.ts"
import { HAMUR_E5577 } from "../diagnostics/HAMUR_E5577.ts"
import { HAMUR_E5578 } from "../diagnostics/HAMUR_E5578.ts"
import { createDatabase } from "../runtime/database.ts"
import type { Connector } from "../runtime/connector.ts"
import type { Database, Dialect } from "../types.ts"

const KEY: Record<Dialect, string> = {
  sqlite: "integer primary key",
  postgres: "serial primary key",
  mysql: "int auto_increment primary key",
}
const BYTES: Record<Dialect, string> = { sqlite: "blob", postgres: "bytea", mysql: "blob" }
const FLAG: Record<Dialect, string> = { sqlite: "integer", postgres: "boolean", mysql: "tinyint" }
const TIME: Record<Dialect, string> = { sqlite: "text", postgres: "timestamptz", mysql: "datetime(3)" }
const INJECTION = "'; DROP TABLE hamur_suite; --"

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface SuiteOptions {
  /** The reason the suite is skipped (a missing server URL). */
  skip?: string
  /** `false` when the connector refuses `transaction` (d1). */
  transactions?: boolean
}

/**
 * The connector suite. `open` makes a fresh connector on an empty database each time it is called; the suite owns the table
 * `hamur_suite` and drops it at the end.
 */
export function connectorSuite(
  label: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  { skip, transactions = true }: SuiteOptions = {},
): void {
  describe.skipIf(skip !== undefined)(`${label} connector${skip ? ` (skipped: ${skip})` : ""}`, () => {
    let db: Database
    let other: Database

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      other = createDatabase("analytics", dialect, open)
      await db.exec("drop table if exists hamur_suite")
      await db.exec(
        `create table hamur_suite (id ${KEY[dialect]}, v text not null, flag ${FLAG[dialect]}, at ${TIME[dialect]}, data ${BYTES[dialect]}, big bigint)`,
      )
    })

    afterAll(async () => {
      await db.exec("drop table if exists hamur_suite").catch(() => {})
      await db.close()
      await other.close()
    })

    const values = async () => (await db.sql<{ v: string }>`select v from hamur_suite order by id`).map((row) => row.v)
    const clear = () => db.run`delete from hamur_suite`

    test("a value is bound, never text: an injection attempt is stored and read back literally", async () => {
      await clear()
      await db.run`insert into hamur_suite (v) values (${INJECTION})`
      expect(await values()).toEqual([INJECTION])
      const found = await db.first<{ v: string }>`select v from hamur_suite where v = ${INJECTION}`
      expect(found?.v).toBe(INJECTION)
      expect(await db.sql`select v from hamur_suite where v = ${"x' or '1'='1"}`).toEqual([])
    })

    test("text and values carry the dialect's placeholders and the values in order", () => {
      const query = db.sql`select v from hamur_suite where v = ${"a"} and id > ${1}`
      expect(query.text).toBe(
        dialect === "postgres"
          ? "select v from hamur_suite where v = $1 and id > $2"
          : "select v from hamur_suite where v = ? and id > ?",
      )
      expect(query.values).toEqual(["a", 1])
    })

    test("a SqlFragment is spliced at its place and its values bound there, in sql, first and run", async () => {
      await clear()
      const mark = (dialect: Dialect, index: number) => (dialect === "postgres" ? `$${index}` : "?")
      const either = createSqlFragment((dialect, firstIndex) => ({
        text: `(v = ${mark(dialect, firstIndex)} or v = ${mark(dialect, firstIndex + 1)})`,
        values: [INJECTION, "b"],
      }))
      const insert = db.run`insert into hamur_suite (v) values (${INJECTION}), (${"b"}), (${"c"})`
      expect((await insert).changes).toBe(3)
      const query = db.sql<{
        v: string
      }>`select v from hamur_suite where id > ${0} and ${either} and v <> ${"c"} order by id`
      expect(query.text).toBe(
        `select v from hamur_suite where id > ${mark(dialect, 1)} and (v = ${mark(dialect, 2)} or v = ${mark(dialect, 3)}) and v <> ${mark(dialect, 4)} order by id`,
      )
      expect(query.values).toEqual([0, INJECTION, "b", "c"])
      expect((await query).map((row) => row.v)).toEqual([INJECTION, "b"])
      expect(await db.first<{ v: string }>`select v from hamur_suite where ${either} and v = ${"b"}`).toEqual({
        v: "b",
      })
      expect((await db.run`update hamur_suite set v = ${"z"} where ${either}`).changes).toBe(2)
      expect(await values()).toEqual(["z", "z", "c"])
      const other = dialect === "postgres" ? "sqlite" : "postgres"
      const foreign = createSqlFragment(() => ({ text: "(1 = 1)", values: [] }), other)
      expect(() => db.sql`select v from hamur_suite where v = ${"a"} and ${foreign}`).toThrow(
        `HAMUR_E5557 db.sql value 2 is a SqlFragment made for ${other}; this connection "default" is ${dialect}; see `,
      )
      const forged = { [Symbol("sqlFragment")]: () => ({ text: "(1 = 1)", values: [] }) }
      expect(() => db.run`delete from hamur_suite where ${forged as never}`).toThrow(
        new TypeError("db.run value 1 is an object; bind JSON.stringify(value) for a json column"),
      )
      expect(await values()).toEqual(["z", "z", "c"])
    })

    test("a query is lazy and runs once", async () => {
      await clear()
      const insert = db.run`insert into hamur_suite (v) values (${"once"})`
      await sleep(5)
      expect(await values()).toEqual([])
      const [first, second] = [await insert, await insert]
      expect(first).toBe(second)
      expect(await values()).toEqual(["once"])
    })

    test("sql returns rows, first the first row or undefined, run the rows written", async () => {
      await clear()
      const inserted = await db.run`insert into hamur_suite (v) values (${"a"}), (${"b"}), (${"c"})`
      expect(inserted.changes).toBe(3)
      if (dialect === "postgres") expect(inserted.lastInsertId).toBeUndefined()
      else expect(typeof inserted.lastInsertId).toBe("number")
      expect((await db.sql<{ v: string }>`select v from hamur_suite order by v`).map((row) => row.v)).toEqual([
        "a",
        "b",
        "c",
      ])
      expect(await db.first<{ v: string }>`select v from hamur_suite order by v desc`).toEqual({ v: "c" })
      expect(await db.first`select v from hamur_suite where v = ${"none"}`).toBeUndefined()
      expect((await db.run`update hamur_suite set v = ${"z"} where v <> ${"a"}`).changes).toBe(2)
      expect((await db.run`delete from hamur_suite where v = ${"none"}`).changes).toBe(0)
    })

    test("each value of the type table binds and reads back as the connector gives it", async () => {
      await clear()
      const at = new Date("2026-11-02T10:00:00.000Z")
      const data = new Uint8Array([0, 1, 255])
      await db.run`insert into hamur_suite (v, flag, at, data, big) values (${"row"}, ${true}, ${at}, ${data}, ${12n})`
      await db.run`insert into hamur_suite (v, flag, at, data, big) values (${"nulls"}, ${false}, ${null}, ${null}, ${null})`
      const row = (await db.first<
        Record<string, unknown>
      >`select flag, at, data, big from hamur_suite where v = ${"row"}`)!
      expect(row.flag).toBe(dialect === "postgres" ? true : 1)
      if (dialect === "sqlite") expect(row.at).toBe(at.toISOString())
      else expect((row.at as Date).getTime()).toBe(at.getTime())
      expect([...(row.data as Uint8Array)]).toEqual([0, 1, 255])
      expect(row.big).toBe(dialect === "postgres" ? "12" : 12)
      const nulls = (await db.first<
        Record<string, unknown>
      >`select flag, at, data, big from hamur_suite where v = ${"nulls"}`)!
      expect(nulls).toEqual({ flag: dialect === "postgres" ? false : 0, at: null, data: null, big: null })
      expect(await db.first`select v from hamur_suite where flag = ${true}`).toEqual({ v: "row" })
    })

    test("an integer above 2^53 reads back as a number that lost precision on sqlite, a string elsewhere", async () => {
      await clear()
      await db.run`insert into hamur_suite (v, big) values (${"huge"}, ${9007199254740993n})`
      const row = (await db.first<{ big: unknown }>`select big from hamur_suite where v = ${"huge"}`)!
      expect(row.big).toBe(dialect === "sqlite" ? 9007199254740992 : "9007199254740993")
    })

    test("exec runs text of several statements over several lines, with comments and blank lines", async () => {
      await db.exec(`-- the suite's own table
create table hamur_exec (
  id ${KEY[dialect]}, -- the key
  v text not null
);

/* a second statement */
insert into hamur_exec (v) values ('a; -- not a comment');
`)
      try {
        expect(await db.sql`select v from hamur_exec`).toEqual([{ v: "a; -- not a comment" }])
      } finally {
        await db.exec("drop table hamur_exec")
      }
    })

    test("a value that cannot bind is refused before the query is sent, numbered from 1", async () => {
      expect(() => db.sql`select ${1}, ${undefined as never}`).toThrow(
        new TypeError("db.sql value 2 is undefined; pass null"),
      )
      expect(() => db.first`select ${Number.NaN}`).toThrow(new TypeError("db.first value 1 is NaN"))
      expect(() => db.run`select ${1}, ${2}, ${{ a: 1 } as never}`).toThrow(
        new TypeError("db.run value 3 is an object; bind JSON.stringify(value) for a json column"),
      )
      if (dialect === "postgres") {
        await clear()
        await db.run`insert into hamur_suite (v) values (${"a"}), (${"b"}), (${"c"})`
        const ids = (await db.sql<{ id: number }>`select id from hamur_suite where v <> ${"b"}`).map((row) => row.id)
        expect(
          (await db.sql<{ v: string }>`select v from hamur_suite where id = any(${ids}) order by v`).map(
            (row) => row.v,
          ),
        ).toEqual(["a", "c"])
      } else {
        await clear()
        await db.run`insert into hamur_suite (v) values (${"a"}), (${"b"}), (${"c"})`
        const ids = (await db.sql<{ id: number }>`select id from hamur_suite where v <> ${"b"}`).map((row) => row.id)
        const json = JSON.stringify(ids)
        const found =
          dialect === "sqlite"
            ? await db.sql<{
                v: string
              }>`select v from hamur_suite where id in (select value from json_each(${json})) order by v`
            : await db.sql<{
                v: string
              }>`select v from hamur_suite where id in (select id from json_table(${json}, '$[*]' columns (id bigint path '$')) as parents) order by v`
        expect(found.map((row) => row.v)).toEqual(["a", "c"])
        const tail = dialect === "sqlite" ? "json_each" : "JSON_TABLE"
        expect(() => db.sql`select ${[1, 2]}`).toThrow(
          new TypeError(
            `db.sql value 1 is an array, which ${dialect} cannot bind; bind one value per placeholder or JSON with ${tail}`,
          ),
        )
      }
    })

    if (transactions) {
      if (dialect === "sqlite") {
        test("SQLite keeps the transaction usable on an ordinary constraint error", async () => {
          await clear()
          await db.transaction(async (tx) => {
            await tx.run`insert into hamur_suite (v) values ('first')`
            await expect(Promise.resolve(tx.run`insert into hamur_suite (v) values (null)`)).rejects.toThrow()
            await tx.run`insert into hamur_suite (v) values ('second')`
          })
          expect(await values()).toEqual(["first", "second"])
        })

        for (const batch of [false, true]) {
          test(`SQLite preserves a statement error after ROLLBACK conflict resolution (batch=${batch})`, async () => {
            await clear()
            let message = ""
            const failed = db.transaction(async (tx) => {
              await tx.run`insert into hamur_suite (v) values ('first')`
              const invalid = tx.run`insert or rollback into hamur_suite (v) values (null)`
              try {
                if (batch) await tx.batch([invalid])
                else await invalid
              } catch (error) {
                message = (error as Error).message
              }
              await tx.run`insert into hamur_suite (v) values ('second')`
            })
            await expect(failed).rejects.toThrow()
            expect(await values()).toEqual([])
            expect(message.includes("NOT NULL")).toBe(true)
          })
        }
      }

      test("transaction commits when fn resolves", async () => {
        await clear()
        const result = await db.transaction(async (tx) => {
          await tx.run`insert into hamur_suite (v) values (${"t1"})`
          await tx.run`insert into hamur_suite (v) values (${"t2"})`
          return (await tx.sql`select v from hamur_suite`).length
        })
        expect(result).toBe(2)
        expect(await values()).toEqual(["t1", "t2"])
      })

      test("transaction rolls back when fn throws, and rethrows", async () => {
        await clear()
        const boom = new Error("boom")
        const failed = db.transaction(async (tx) => {
          await tx.run`insert into hamur_suite (v) values (${"gone"})`
          throw boom
        })
        await expect(failed).rejects.toBe(boom)
        expect(await values()).toEqual([])
      })

      test("db inside its own transaction throws instead of deadlocking", async () => {
        const seen: string[] = []
        await db.transaction(async () => {
          try {
            db.sql`select 1`
          } catch (error) {
            seen.push((error as Error).message)
          }
          await db.transaction(async () => 1).catch((error: Error) => seen.push(error.message))
        })
        expect(seen.length).toBe(2)
        expect(seen[0]!).toStartWith("HAMUR_E5536 db.sql was called inside db.transaction; use the tx argument; see ")
        expect(seen[1]!).toStartWith("HAMUR_E5576 transaction cannot be nested; use the tx argument; see ")
        await other.transaction(async () => {
          expect(await db.first<{ one: number }>`select 1 as one`).toEqual({ one: 1 })
        })
      })

      test("a db query made before the transaction and awaited inside it fails and never runs", async () => {
        await clear()
        const early = db.run`insert into hamur_suite (v) values (${"early"})`
        const seen = await Promise.race([
          db.transaction(async () => {
            try {
              await early
              return "ran"
            } catch (error) {
              return (error as Error).message
            }
          }),
          sleep(2000).then(() => "deadlock"),
        ])
        expect(seen).toStartWith("HAMUR_E5536 db.run was called inside db.transaction; use the tx argument; see ")
        expect(await values()).toEqual([])
      })

      if (dialect === "postgres") {
        test("a failed statement that fn catches rolls the postgres transaction back, and the transaction rejects", async () => {
          await clear()
          const failed = db.transaction(async (tx) => {
            await tx.run`insert into hamur_suite (v) values (${"lost"})`
            await Promise.resolve(tx.run`insert into hamur_suite (v) values (${null})`).catch(() => {})
            return "done"
          })
          await expect(failed).rejects.toThrow(new DiagnosticError(HAMUR_E5578, {}).text)
          expect(await values()).toEqual([])
        })
      }

      test("a tx used after its transaction ended rejects", async () => {
        let leaked!: Parameters<Parameters<Database["transaction"]>[0]>[0]
        await db.transaction(async (tx) => {
          leaked = tx
        })
        await expect(Promise.resolve(leaked.sql`select 1`)).rejects.toThrow(
          "tx.sql was called after its transaction ended; run it inside the transaction function",
        )
        await expect(leaked.exec("select 1")).rejects.toThrow(
          "tx.exec was called after its transaction ended; run it inside the transaction function",
        )
      })

      test("a transaction that returns queries it did not await rolls back and rejects", async () => {
        await clear()
        await expect(
          db.transaction(async (tx) => [tx.run`insert into hamur_suite (v) values (${"late"})`]),
        ).rejects.toThrow(new DiagnosticError(HAMUR_E5577, {}).text)
        expect(await values()).toEqual([])
      })

      test("tx.batch is all or nothing even when its error is caught inside the transaction", async () => {
        await clear()
        await db.transaction(async (tx) => {
          await tx.run`insert into hamur_suite (v) values (${"kept"})`
          await expect(
            tx.batch([
              tx.run`insert into hamur_suite (v) values (${"b1"})`,
              tx.run`insert into hamur_suite (v) values (${null})`,
            ]),
          ).rejects.toThrow()
          const [rows] = await tx.batch([tx.sql<{ v: string }>`select v from hamur_suite order by id`])
          expect(rows.map((row) => row.v)).toEqual(["kept"])
        })
        expect(await values()).toEqual(["kept"])
      })

      test("close inside the transaction rejects instead of waiting for itself", async () => {
        const seen = await db.transaction(async () =>
          db.close().then(
            () => "closed",
            (error: Error) => error.message,
          ),
        )
        expect(seen).toBe("db.close was called inside db.transaction; close it after the transaction ends")
        expect(await db.first<{ one: number }>`select 1 as one`).toEqual({ one: 1 })
      })
    } else {
      test("transaction is refused: the connector has no interactive transactions", async () => {
        await expect(db.transaction(async () => 1)).rejects.toThrow(`HAMUR_E5535 ${HAMUR_E5535.message}; see `)
        expect(await db.first<{ one: number }>`select 1 as one`).toEqual({ one: 1 })
      })
    }

    test("batch runs the queries in order as one unit and resolves to their results", async () => {
      await clear()
      const [inserted, rows, row] = await db.batch([
        db.run`insert into hamur_suite (v) values (${"b1"})`,
        db.sql<{ v: string }>`select v from hamur_suite`,
        db.first<{ v: string }>`select v from hamur_suite`,
      ])
      expect(inserted.changes).toBe(1)
      expect(rows).toEqual([{ v: "b1" }])
      expect(row).toEqual({ v: "b1" })
    })

    test("a failed query rolls the whole batch back and rejects with its error", async () => {
      await clear()
      await expect(
        db.batch([
          db.run`insert into hamur_suite (v) values (${"b1"})`,
          db.run`insert into hamur_suite (v) values (${null})`,
        ]),
      ).rejects.toThrow()
      expect(await values()).toEqual([])
      await expect(db.batch([other.sql`select 1`])).rejects.toThrow(
        'batch takes queries of this database ("default"), got one of "analytics"',
      )
    })

    if (dialect === "sqlite" && transactions) {
      test("other statements of the process wait until the transaction ends", async () => {
        await clear()
        let release!: () => void
        const gate = new Promise<void>((resolve) => (release = resolve))
        const running = db.transaction(async (tx) => {
          await tx.run`insert into hamur_suite (v) values (${"inside"})`
          await gate
          throw new Error("undo")
        })
        await sleep(5)
        let done = false
        const outside = db.run`insert into hamur_suite (v) values (${"outside"})`.then(() => void (done = true))
        await sleep(5)
        expect(done).toBe(false)
        release()
        await expect(running).rejects.toThrow("undo")
        await outside
        expect(await values()).toEqual(["outside"])
      })
    }

    test("close ends the connection; a query after it rejects", async () => {
      const own = createDatabase("closing", dialect, open)
      expect(await own.first<{ one: number }>`select 1 as one`).toEqual({ one: 1 })
      await own.close()
      await expect(Promise.resolve(own.sql`select 1`)).rejects.toThrow('Database "closing" is closed')
    })

    test("a query that starts while close runs rejects and opens no connection", async () => {
      let opened = 0
      const own = createDatabase("racing", dialect, () => (opened++, open()))
      const closing = own.close()
      const late = Promise.resolve(own.sql`select 1`)
      await closing
      await expect(late).rejects.toThrow('Database "racing" is closed')
      expect(opened).toBe(0)
    })
  })
}
