import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { createDatabase } from "../runtime/database.ts"
import { checksumOf, migrate, type Migration } from "../runtime/migrate.ts"
import { defineDatabaseClient } from "../server/client.ts"
import type { DatabaseClient, Dialect } from "../types.ts"
import openClient from "./client.ts"
import { fakeMysqlPool, fakePgPool, fakeSqliteClient, type MysqlPool, type Pool } from "./client-fakes.ts"
import { connectorSuite } from "./suite.ts"

const open = (dialect: Dialect, factory: unknown, name = "default") =>
  openClient({ name, dialect, client: async () => ({ default: factory }) })

/** A `pg` client on the structural `Pool`. */
const pgClient = (pool: Pool) =>
  defineDatabaseClient(() => {
    const on = (q: Pick<Pool, "query">) => async (text: string, params: unknown[]) => {
      const result = await q.query(text, params)
      // Text of several statements (exec, a migration) resolves to one result per statement.
      const last = Array.isArray(result) ? (result.at(-1) as typeof result) : result
      return { rows: last?.rows ?? [], changes: last?.rowCount ?? 0 }
    }
    return {
      query: on(pool),
      async reserve() {
        const connection = await pool.connect()
        return { query: on(connection), release: (error?: Error) => connection.release(error) }
      },
      end: () => pool.end(),
    }
  })

/** The `mysql2/promise` sample: bound values through `execute` (a prepared statement), text alone through `query`. */
const mysqlClient = (pool: MysqlPool) =>
  defineDatabaseClient(() => {
    const bound = (value: unknown) =>
      value instanceof Uint8Array
        ? Buffer.from(value.buffer, value.byteOffset, value.byteLength)
        : typeof value === "bigint"
          ? String(value)
          : value
    const on = (q: Pick<MysqlPool, "query" | "execute">) => async (text: string, params: unknown[]) => {
      const [result] = params.length ? await q.execute(text, params.map(bound)) : await q.query(text)
      return Array.isArray(result)
        ? { rows: result }
        : { rows: [], changes: result.affectedRows, lastInsertId: result.insertId }
    }
    return {
      query: on(pool),
      async reserve() {
        const connection = await pool.getConnection()
        return {
          query: on(connection),
          release: (error?: Error) => (error ? connection.destroy() : connection.release()),
        }
      },
      end: () => pool.end(),
    }
  })

connectorSuite("client (a driver over bun:sqlite)", "sqlite", () => open("sqlite", () => fakeSqliteClient()))

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const mysql = process.env.HAMUR_TEST_MYSQL_URL
connectorSuite(
  "client (pg's Pool over Bun.SQL, postgres)",
  "postgres",
  () => open("postgres", pgClient(fakePgPool(postgres!))),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
connectorSuite(
  "client (mysql2's Pool over Bun.SQL, mysql)",
  "mysql",
  () => open("mysql", mysqlClient(fakeMysqlPool(mysql!, { supportBigNumbers: true }))),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)

test.skipIf(!postgres)(
  "pg: several statements in exec and in a migration; a value reads back as postgres types it",
  async () => {
    const db = createDatabase("default", "postgres", () => open("postgres", pgClient(fakePgPool(postgres!))))
    try {
      await db.exec(
        "drop table if exists hamur_pg_a; drop table if exists hamur_pg_b; create table hamur_pg_a (id int); create table hamur_pg_b (id int)",
      )
      const sql = "create table if not exists hamur_pg_m (id int);\ninsert into hamur_pg_m values (1);\n"
      await db.exec("drop table if exists hamur_pg_m; drop table if exists _hamur_migrations")
      expect(
        (await migrate(db, [{ id: "0001", name: "m", file: "0001_m.sql", sql, checksum: await checksumOf(sql) }]))
          .length,
      ).toBe(1)
      expect(await db.first`select count(*)::int as n from hamur_pg_m`).toEqual({ n: 1 })
      // pg sends each value as untyped text: the server types `$1` alone as text.
      expect(await db.first`select ${1} as one`).toEqual({ one: "1" })
    } finally {
      await db.exec(
        "drop table if exists hamur_pg_a; drop table if exists hamur_pg_b; drop table if exists hamur_pg_m; drop table if exists _hamur_migrations",
      )
      await db.close()
    }
  },
)

test.skipIf(!mysql)("mysql2: a ? inside quotes stays text and bytes bind as bytes through execute", async () => {
  const pool = fakeMysqlPool(mysql!, { supportBigNumbers: true })
  const db = createDatabase("default", "mysql", () => open("mysql", mysqlClient(pool)))
  try {
    expect(await db.first`select '?' as q, ${1} as one`).toEqual({ q: "?", one: 1 })
    expect(await db.first`select hex(${new Uint8Array([0, 1, 255])}) as h`).toEqual({ h: "0001FF" })
    // The fake does as mysql2's query would: the value goes into the first ?, the one inside the quotes.
    await expect(pool.query("select '?' as q, ? as one", [1])).rejects.toThrow()
  } finally {
    await db.close()
  }
})

function recorder(): DatabaseClient & { calls: Array<[string, unknown[]]> } {
  const calls: Array<[string, unknown[]]> = []
  return { calls, query: async (text, params) => (calls.push([text, params]), { rows: [] }) }
}

test("a tagged query reaches the client as text with the dialect's placeholders and the values in order, never interpolated", async () => {
  for (const [dialect, text] of [
    ["postgres", "select * from t where id = $1"],
    ["mysql", "select * from t where id = ?"],
  ] as const) {
    const client = recorder()
    const db = createDatabase("default", dialect, () => open(dialect, () => client))
    await db.sql`select * from t where id = ${7}`
    expect(client.calls).toEqual([[text, [7]]])
  }
})

test("exec reads no result: a driver answering several statements with a list passes", async () => {
  const calls: string[] = []
  const query: DatabaseClient["query"] = async (text) => (calls.push(text), [{ rows: [] }, { rows: [] }] as never)
  const db = createDatabase("default", "postgres", () => open("postgres", () => ({ query })))
  await db.exec("create table a (id int); create table b (id int)")
  expect(calls).toEqual(["create table a (id int); create table b (id int)"])
})

test("mysql exec keeps versioned comments and optimizer hints", async () => {
  const client = recorder()
  const db = createDatabase("default", "mysql", () => open("mysql", () => client))
  await db.exec("/*!40101 SET NAMES utf8mb4 */;\n/* a note; */ select /*+ BKA(t) */ 1;")
  expect(client.calls).toEqual([
    ["/*!40101 SET NAMES utf8mb4 */", []],
    ["select /*+ BKA(t) */ 1", []],
  ])
})

test("a postgres-dialect driver over bun:sqlite runs $n queries, a transaction and a batch", async () => {
  const db = createDatabase("default", "postgres", () => open("postgres", () => fakeSqliteClient()))
  await db.exec("create table t (id integer primary key, v text not null)")
  await db.run`insert into t (v) values (${"a"}), (${"b"})`
  expect(await db.first`select v from t where id = ${2} and v = ${"b"}`).toEqual({ v: "b" })
  await expect(
    db.transaction(async (tx) => (await tx.run`insert into t (v) values (${"c"})`, Promise.reject(new Error("undo")))),
  ).rejects.toThrow("undo")
  const [written, rows] = await db.batch([
    db.run`delete from t where v = ${"a"}`,
    db.sql<{ v: string }>`select v from t`,
  ])
  expect(written).toEqual({ changes: 1 })
  expect(rows).toEqual([{ v: "b" }])
  await db.close()
})

test("the factory runs once, at the first query; close calls end, and never runs the factory", async () => {
  let made = 0
  const client = fakeSqliteClient()
  const db = createDatabase("default", "sqlite", () => open("sqlite", () => (made++, client)))
  expect(made).toBe(0)
  await Promise.all([db.sql`select 1 as one`, db.sql`select 2 as two`])
  await db.first`select 1 as one`
  expect(made).toBe(1)
  await db.close()
  expect(client.ended).toBe(true)

  const unused = createDatabase("unused", "sqlite", () => open("sqlite", () => (made++, client)))
  await unused.close()
  expect(made).toBe(1)
})

test("a factory that returns no client fails once: it is ended and not called again", async () => {
  let made = 0
  let ended = 0
  const load = async () => ({ default: () => (made++, { end: async () => void ended++ }) })
  const db = createDatabase("analytics", "postgres", () =>
    openClient({ name: "analytics", dialect: "postgres", client: load }),
  )
  const message = diagnostic(
    {
      code: "HAMUR_E5542",
      message:
        "The database client of db.connections.analytics has no query(text, params); return { query, reserve?, end? } from defineDatabaseClient",
    },
    {},
  )
  await expect(Promise.resolve(db.sql`select 1`)).rejects.toThrow(message)
  await expect(Promise.resolve(db.sql`select 1`)).rejects.toThrow(message)
  expect([made, ended]).toEqual([1, 1])
})

test("without reserve, transaction and batch throw, and a single query still runs", async () => {
  const { query } = fakeSqliteClient()
  const db = createDatabase("analytics", "postgres", () => open("postgres", () => ({ query }), "analytics"))
  const refused = diagnostic(
    {
      code: "HAMUR_E5544",
      message: "transaction needs a client with reserve(); the client of db.connections.analytics has none",
    },
    {},
  )
  await expect(db.transaction(async () => 1)).rejects.toThrow(refused)
  await expect(db.batch([db.sql`select 1 as one`])).rejects.toThrow(refused)
  expect(await db.first`select ${1} as one`).toEqual({ one: 1 })
  await expect(migrate(db, [])).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E5544",
        message: "migrations need a client with reserve(); the client of db.connections.analytics has none",
      },
      {},
    ),
  )
})

test("release gets the error when ROLLBACK fails, and the transaction's own error keeps it as its cause", async () => {
  const released: unknown[] = []
  const query: DatabaseClient["query"] = async (text) => {
    if (text === "ROLLBACK") throw new Error("connection lost")
    return { rows: [] }
  }
  const db = createDatabase("default", "postgres", () =>
    open("postgres", () => ({
      query,
      reserve: async () => ({ query, release: (error?: Error) => void released.push(error) }),
    })),
  )
  const boom = new Error("boom")
  await expect(db.transaction(async () => Promise.reject(boom))).rejects.toBe(boom)
  expect((released[0] as Error).message).toBe("connection lost")
  expect((released[0] as Error).cause).toBe(boom)

  await db.transaction(async () => 1)
  expect(released[1]).toBeUndefined()
})

test("a release that throws after a failure carries the failure as its cause", async () => {
  const query: DatabaseClient["query"] = async () => ({ rows: [] })
  const db = createDatabase("default", "postgres", () =>
    open("postgres", () => ({
      query,
      reserve: async () => ({
        query,
        release() {
          throw new Error("pool closed")
        },
      }),
    })),
  )
  const boom = new Error("boom")
  const error = await db.transaction(async () => Promise.reject(boom)).catch((caught: Error) => caught)
  expect(error.message).toBe("pool closed")
  expect(error.cause).toBe(boom)
})

test("a file that is not defineDatabaseClient, a client without query and a result without rows fail naming the connection", async () => {
  await expect(open("postgres", { query() {} }, "analytics")).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E5530",
        message:
          "The database client of db.connections.analytics must export default defineDatabaseClient(() => client)",
      },
      {},
    ),
  )
  await expect(open("postgres", () => ({}), "analytics")).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E5542",
        message:
          "The database client of db.connections.analytics has no query(text, params); return { query, reserve?, end? } from defineDatabaseClient",
      },
      {},
    ),
  )
  const db = createDatabase("analytics", "postgres", () =>
    open("postgres", () => ({ query: async () => [{ one: 1 }] }), "analytics"),
  )
  await expect(Promise.resolve(db.sql`select 1`)).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E5543",
        message:
          "The database client of db.connections.analytics returned no rows array from query(); return { rows, changes?, lastInsertId? }",
      },
      {},
    ),
  )
})

test("migrations run on a reserved connection of the client and apply each file once", async () => {
  const sql =
    "create table todos (id integer primary key, title text not null);\ninsert into todos (title) values ('a; b');\n"
  const files: Migration[] = [{ id: "0001", name: "init", file: "0001_init.sql", sql, checksum: await checksumOf(sql) }]
  const db = createDatabase("default", "sqlite", () => open("sqlite", () => fakeSqliteClient()))
  expect((await migrate(db, files)).map((file) => file.file)).toEqual(["0001_init.sql"])
  expect(await migrate(db, files)).toEqual([])
  expect(await db.sql`select title from todos`).toEqual([{ title: "a; b" }])
  await db.close()
})
