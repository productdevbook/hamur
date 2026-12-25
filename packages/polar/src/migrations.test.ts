import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import openBunSql from "../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import openD1 from "../../db/src/connectors/d1.ts"
import { fakeD1 } from "../../db/src/connectors/d1-fake.ts"
import type { Connector } from "../../db/src/runtime/connector.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import { checksumOf, migrate, type Migration } from "../../db/src/runtime/migrate.ts"
import type { Database, Dialect } from "../../db/src/types.ts"
import { ownDatabase } from "../../../tests/utils/own-database.ts"
import { MIGRATIONS_DIR } from "./build/migrations.ts"

const FILES = [
  "0001_polar.sql",
  "0002_interval_count.sql",
  "0003_links.sql",
  "0004_checkout_intent.sql",
  "0005_members.sql",
  "0006_quantity.sql",
  "0007_seat_claims.sql",
  "0008_disputes.sql",
]
const DIALECTS: Dialect[] = ["sqlite", "postgres", "mysql"]

const TABLES: Record<string, { columns: string[]; primaryKey: string[] }> = {
  polar_customers: {
    columns: [
      "server",
      "id",
      "polar_id",
      "state",
      "as_of",
      "check_at",
      "delete_at",
      "deleted_at",
      "version",
      "waiting",
      "telling_until",
    ],
    primaryKey: ["server", "id"],
  },
  polar_products: {
    columns: [
      "server",
      "polar_id",
      "external_id",
      "title",
      "description",
      "billing_interval",
      "trial_days",
      "amount",
      "currency",
      "on_sale",
      "as_of",
      "interval_count",
      "pricing",
    ],
    primaryKey: ["server", "polar_id"],
  },
  polar_checkouts: {
    columns: [
      "server",
      "customer_id",
      "product",
      "guest",
      "checkout_id",
      "url",
      "to_path",
      "back_path",
      "expires_at",
      "paid_at",
      "order_id",
      "check_at",
      "checked_from",
      "seat_user",
      "seat_email",
      "seat_due",
      "quantity",
    ],
    primaryKey: ["server", "customer_id", "product"],
  },
  polar_disputes: {
    columns: ["server", "dispute_id", "order_id", "status", "as_of"],
    primaryKey: ["server", "dispute_id"],
  },
  polar_seat_claims: {
    columns: ["server", "member_id", "purchase", "subscription", "replacing", "seat_id", "due_at"],
    primaryKey: ["server", "member_id", "purchase"],
  },
  polar_members: {
    columns: [
      "server",
      "member_id",
      "customer_id",
      "polar_id",
      "owner",
      "user_id",
      "email",
      "seat_of",
      "due_at",
      "ended_at",
      "unused_since",
    ],
    primaryKey: ["server", "member_id"],
  },
  polar_links: {
    columns: ["server", "id", "customer", "polar_id", "orders_from", "ended_at", "due_at"],
    primaryKey: ["server", "id"],
  },
  polar_guests: {
    columns: ["server", "address", "minute", "used"],
    primaryKey: ["server", "address", "minute"],
  },
  polar_events: {
    columns: ["server", "id", "name", "payload", "due_at", "emitted_at", "recipient"],
    primaryKey: ["server", "id"],
  },
  polar_usage: {
    columns: [
      "server",
      "id",
      "call_id",
      "customer_id",
      "meter",
      "amount",
      "used_at",
      "due_at",
      "claim",
      "error",
      "polar_id",
    ],
    primaryKey: ["server", "id"],
  },
  polar_sync: { columns: ["server", "name", "due_at", "since", "seen_to"], primaryKey: ["server", "name"] },
}

async function migrationsOf(dialect: Dialect): Promise<Migration[]> {
  const own = "create table todos (id integer primary key);\n"
  const files = FILES.map(async (file) => {
    const sql = await readFile(join(MIGRATIONS_DIR, dialect, file), "utf8")
    const [id, name] = [file.slice(0, 4), file.slice(5, -4)]
    return { id, name, file, sql, checksum: await checksumOf(sql), namespace: "polar" }
  })
  return [
    ...(await Promise.all(files)),
    { id: "0001", name: "init", file: "0001_init.sql", sql: own, checksum: await checksumOf(own) },
  ]
}

const names = (rows: Array<Record<string, unknown>>) => rows.map((row) => String(row.name))

async function columnsOf(db: Database, table: string): Promise<string[]> {
  if (db.dialect === "sqlite") return names(await db.sql`select name from pragma_table_info(${table}) order by cid`)
  if (db.dialect === "postgres")
    return names(
      await db.sql`select column_name as name from information_schema.columns where table_schema = current_schema() and table_name = ${table} order by ordinal_position`,
    )
  return names(
    await db.sql`select column_name as name from information_schema.columns where table_schema = database() and table_name = ${table} order by ordinal_position`,
  )
}

async function primaryKeyOf(db: Database, table: string): Promise<string[]> {
  if (db.dialect === "sqlite")
    return names(await db.sql`select name from pragma_table_info(${table}) where pk > 0 order by pk`)
  if (db.dialect === "postgres")
    return names(
      await db.sql`select kcu.column_name as name from information_schema.table_constraints tc join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema and kcu.table_name = tc.table_name where tc.constraint_type = 'PRIMARY KEY' and tc.table_schema = current_schema() and tc.table_name = ${table} order by kcu.ordinal_position`,
    )
  return names(
    await db.sql`select column_name as name from information_schema.key_column_usage where table_schema = database() and table_name = ${table} and constraint_name = 'PRIMARY' order by ordinal_position`,
  )
}

interface SuiteOptions {
  skip?: string
  /** D1 has no transaction; wrangler applies a file by running its statements, as `exec` does. */
  wrangler?: boolean
}

function suite(
  label: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  { skip, wrangler = false }: SuiteOptions = {},
): void {
  describe.skipIf(skip !== undefined)(`${label}${skip ? ` (skipped: ${skip})` : ""}`, () => {
    let db: Database

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      const files = await migrationsOf(dialect)
      if (wrangler) for (const file of files) await db.exec(file.sql)
      else await migrate(db, files)
    })

    afterAll(() => db.close())

    test("the files make the tables beside the app's own 0001_init.sql", async () => {
      expect(await columnsOf(db, "todos")).toEqual(["id"])
      for (const [table, shape] of Object.entries(TABLES)) {
        expect(await columnsOf(db, table), `${table} columns`).toEqual(shape.columns)
        expect(await primaryKeyOf(db, table), `${table} primary key`).toEqual(shape.primaryKey)
      }
      if (!wrangler) expect(await migrate(db, await migrationsOf(dialect))).toEqual([])
    })

    test("one customer has a row for each of Polar's servers, and no fourth server is taken", async () => {
      const insert = (server: string) => db.run`insert into polar_customers (server, id) values (${server}, 'u1')`
      for (const server of ["production", "sandbox", "fake"]) await insert(server)
      await expect((async () => insert("fake"))()).rejects.toThrow()
      await expect((async () => insert("test"))()).rejects.toThrow()
      const [row] = await db.sql<{ n: number }>`select count(*) as n from polar_customers where id = 'u1'`
      expect(Number(row!.n)).toBe(3)
    })

    test("usage keeps the largest whole number and a fraction", async () => {
      const at = "2026-12-18 00:00:00.000"
      for (const [id, amount] of [
        ["whole", Number.MAX_SAFE_INTEGER],
        ["part", 0.25],
      ] as const)
        await db.run`insert into polar_usage (server, id, customer_id, meter, amount, used_at) values ('fake', ${id}, 'u1', 'api-calls', ${amount}, ${at})`
      const rows = await db.sql<{ amount: number }>`select amount from polar_usage order by amount`
      expect(rows.map(({ amount }) => Number(amount))).toEqual([0.25, Number.MAX_SAFE_INTEGER])
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
suite(
  "d1 (fake env.DB over bun:sqlite)",
  "sqlite",
  () => openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
  { wrangler: true },
)
const postgres = process.env.HAMUR_TEST_POSTGRES_URL
const postgresDatabase = ownDatabase(postgres, "hamur_polar_migrations")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_polar_migrations")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)

test("each dialect has the same files, and every key starts with server", async () => {
  for (const dialect of DIALECTS) {
    expect((await readdir(join(MIGRATIONS_DIR, dialect))).sort()).toEqual(FILES)
    const sql = (await migrationsOf(dialect)).map((file) => (file.namespace ? file.sql : "")).join("\n")
    expect([...sql.matchAll(/^create table (\w+) \(/gm)].map((match) => match[1]!).toSorted()).toEqual(
      Object.keys(TABLES).toSorted(),
    )
    expect(sql.match(/^ {2}primary key \(server, /gm)).toHaveLength(Object.keys(TABLES).length)
  }
})
