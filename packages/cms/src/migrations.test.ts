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
import { ENTRY_MAX_BYTES, assertEntryFits, entrySize } from "./server/entry-size.ts"
import { ownDatabase } from "../../../tests/utils/own-database.ts"

const DIR = join(import.meta.dir, "../migrations")
const NAME = /^(\d{4,})_([a-z0-9_]+)\.sql$/

const TABLES: Record<string, { columns: string[]; primaryKey: string[] }> = {
  cms_tenants: {
    columns: [
      "id",
      "slug",
      "name",
      "plan",
      "status",
      "settings",
      "created_at",
      "deleted_at",
      "settings_version",
      "settings_write_id",
      "isolation",
    ],
    primaryKey: ["id"],
  },
  cms_removed_tenants: { columns: ["id", "removed_at"], primaryKey: ["id"] },
  cms_domains: {
    columns: ["host", "tenant_id", "verify_token", "verified_at", "lost_at", "is_primary"],
    primaryKey: ["tenant_id", "host"],
  },
  cms_memberships: {
    columns: ["tenant_id", "user_id", "role", "created_at"],
    primaryKey: ["tenant_id", "user_id"],
  },
  cms_invites: {
    columns: ["tenant_id", "token_hash", "email", "role", "invited_by", "expires_at"],
    primaryKey: ["tenant_id", "token_hash"],
  },
  cms_collections: {
    columns: ["tenant_id", "name", "schema", "type", "singleton", "version", "created_at", "updated_at", "read_by"],
    primaryKey: ["tenant_id", "name"],
  },
  cms_entries: {
    columns: [
      "tenant_id",
      "id",
      "collection",
      "locale",
      "path",
      "status",
      "data",
      "body",
      "author",
      "version",
      "write_id",
      "published_at",
      "unpublish_at",
      "announced_version",
      "hidden",
      "trashed_at",
      "translation_of",
      "content_at",
      "review",
      "created_at",
      "updated_at",
    ],
    primaryKey: ["tenant_id", "collection", "id"],
  },
  cms_revisions: {
    columns: ["tenant_id", "collection", "entry_id", "version", "entry", "author", "created_at", "end_announced"],
    primaryKey: ["tenant_id", "collection", "entry_id", "version"],
  },
  cms_deletes: {
    columns: ["tenant_id", "collection", "entry_id", "version", "announced_version"],
    primaryKey: ["tenant_id", "collection", "entry_id", "version"],
  },
  cms_media: {
    columns: [
      "tenant_id",
      "id",
      "key",
      "name",
      "folder",
      "type",
      "bytes",
      "reserved_bytes",
      "width",
      "height",
      "alt",
      "focal_x",
      "focal_y",
      "version",
      "status",
      "trashed_at",
      "created_at",
      "as_is",
      "replaces",
    ],
    primaryKey: ["tenant_id", "id"],
  },
  cms_media_uploads: {
    columns: ["tenant_id", "id", "key", "user_id", "expires_at", "swept"],
    primaryKey: ["tenant_id", "id"],
  },
  cms_media_usage: {
    columns: ["tenant_id", "media_id", "collection", "entry_id"],
    primaryKey: ["tenant_id", "media_id", "collection", "entry_id"],
  },
  cms_menus: {
    columns: ["tenant_id", "id", "name", "items", "version", "updated_at"],
    primaryKey: ["tenant_id", "id"],
  },
  cms_redirects: {
    columns: ["tenant_id", "from_path", "to_path", "status", "source", "collection", "entry_id", "created_at"],
    primaryKey: ["tenant_id", "from_path"],
  },
  cms_redirect_sets: { columns: ["tenant_id", "version", "write_id"], primaryKey: ["tenant_id"] },
  cms_media_writes: { columns: ["tenant_id", "write_id", "rebuild"], primaryKey: ["tenant_id"] },
  cms_menu_writes: { columns: ["tenant_id", "write_id"], primaryKey: ["tenant_id"] },
  cms_search_asks: { columns: ["tenant_id", "collection", "write_id"], primaryKey: ["tenant_id", "collection"] },
  cms_typing: {
    columns: ["tenant_id", "collection", "entry_id", "version", "doc", "changes", "form"],
    primaryKey: ["tenant_id", "collection", "entry_id", "version"],
  },
  cms_retries: {
    columns: ["tenant_id", "id", "what", "body", "attempts", "next_at", "created_at"],
    primaryKey: ["tenant_id", "id"],
  },
  cms_audit: {
    columns: ["tenant_id", "id", "at", "user_id", "action", "collection", "entry_id", "version", "detail"],
    primaryKey: ["tenant_id", "id"],
  },
  cms_usage: { columns: ["tenant_id", "metric", "value"], primaryKey: ["tenant_id", "metric"] },
  cms_submissions: {
    columns: ["tenant_id", "id", "form", "data", "created_at", "status"],
    primaryKey: ["tenant_id", "id"],
  },
  cms_comments: {
    columns: [
      "tenant_id",
      "id",
      "collection",
      "entry_id",
      "parent_id",
      "author_name",
      "user_id",
      "body",
      "status",
      "created_at",
      "account_name",
      "sender",
    ],
    primaryKey: ["tenant_id", "id"],
  },
  cms_comment_authors: { columns: ["tenant_id", "user_id", "name"], primaryKey: ["tenant_id", "user_id"] },
}

/** The indexes of a table, other than the primary key; `unique` ones keep a path, a slug or a name once per tenant. */
const INDEXES: Record<string, Array<{ unique: boolean; columns: string[] }>> = {
  cms_tenants: [{ unique: true, columns: ["slug"] }],
  cms_domains: [
    { unique: true, columns: ["tenant_id", "is_primary"] },
    { unique: true, columns: ["host"] },
  ],
  cms_memberships: [{ unique: false, columns: ["user_id"] }],
  cms_entries: [
    { unique: true, columns: ["tenant_id", "collection", "locale", "path"] },
    { unique: false, columns: ["tenant_id", "collection", "status", "published_at"] },
    { unique: false, columns: ["tenant_id", "path"] },
    { unique: false, columns: ["tenant_id", "hidden", "trashed_at"] },
    { unique: false, columns: ["tenant_id", "collection", "translation_of"] },
    { unique: false, columns: ["tenant_id", "collection", "hidden", "trashed_at", "updated_at", "id"] },
  ],
  cms_media: [
    { unique: true, columns: ["tenant_id", "folder", "name"] },
    { unique: false, columns: ["tenant_id", "status", "trashed_at", "created_at", "id"] },
  ],
  cms_media_uploads: [{ unique: false, columns: ["expires_at"] }],
  cms_media_usage: [{ unique: false, columns: ["tenant_id", "collection", "entry_id"] }],
  cms_retries: [{ unique: false, columns: ["next_at"] }],
  cms_audit: [{ unique: false, columns: ["tenant_id", "at"] }],
  cms_submissions: [
    { unique: false, columns: ["tenant_id", "form", "created_at"] },
    { unique: false, columns: ["status", "created_at"] },
  ],
  cms_comments: [
    { unique: false, columns: ["tenant_id", "collection", "entry_id", "status"] },
    { unique: false, columns: ["tenant_id", "status", "created_at"] },
    { unique: false, columns: ["tenant_id", "parent_id"] },
    { unique: false, columns: ["tenant_id", "user_id"] },
    { unique: false, columns: ["tenant_id", "sender"] },
    { unique: false, columns: ["status", "created_at"] },
  ],
}

/** Milliseconds for a test that applies every file again, which MySQL syncs to disk one statement at a time. */
const MIGRATE_TIMEOUT = 60_000

const DIALECTS: Dialect[] = ["sqlite", "postgres", "mysql"]

async function migrationsOf(dialect: Dialect): Promise<Migration[]> {
  const files = (await readdir(join(DIR, dialect))).sort()
  return Promise.all(
    files.map(async (file) => {
      const [, id, name] = NAME.exec(file)!
      const sql = await readFile(join(DIR, dialect, file), "utf8")
      return { id: id!, name: name!, file, sql, checksum: await checksumOf(sql) }
    }),
  )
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

interface IndexRow {
  unique: boolean
  columns: string[]
}

/** The indexes of a table other than its primary key. `columns` is empty for an index over an expression (the MySQL form of a partial index). */
async function indexesOf(db: Database, table: string): Promise<IndexRow[]> {
  if (db.dialect === "sqlite") {
    const list = await db.sql<{
      name: string
      unique: number
    }>`select name, "unique" from pragma_index_list(${table}) where origin = 'c'`
    return Promise.all(
      list.map(async (index) => ({
        unique: Number(index.unique) === 1,
        columns: names(await db.sql`select name from pragma_index_info(${index.name}) order by seqno`),
      })),
    )
  }
  if (db.dialect === "postgres") {
    const rows = await db.sql<{
      is_unique: boolean
      columns: string
    }>`select i.indisunique as is_unique, array_to_string(array_agg(a.attname order by k.ord), ',') as columns from pg_index i join pg_class t on t.oid = i.indrelid join pg_namespace n on n.oid = t.relnamespace cross join lateral unnest(i.indkey) with ordinality as k(attnum, ord) join pg_attribute a on a.attrelid = t.oid and a.attnum = k.attnum where n.nspname = current_schema() and t.relname = ${table} and not i.indisprimary group by i.indexrelid, i.indisunique`
    return rows.map((row) => ({ unique: row.is_unique, columns: row.columns.split(",") }))
  }
  const rows = await db.sql<{
    nonunique: number | string
    columns: string | null
  }>`select non_unique as nonunique, group_concat(column_name order by seq_in_index) as columns from information_schema.statistics where table_schema = database() and table_name = ${table} and index_name <> 'PRIMARY' group by index_name, non_unique`
  return rows.map((row) => ({
    unique: Number(row.nonunique) === 0,
    columns: row.columns ? String(row.columns).split(",") : [],
  }))
}

const sameColumns = (found: IndexRow, wanted: IndexRow, dialect: Dialect) =>
  found.unique === wanted.unique &&
  (dialect === "mysql" && found.columns.length === 0 ? true : found.columns.join() === wanted.columns.join())

async function readBack(db: Database): Promise<void> {
  for (const [table, shape] of Object.entries(TABLES)) {
    expect((await columnsOf(db, table)).sort(), `${table} columns`).toEqual([...shape.columns].sort())
    expect(await primaryKeyOf(db, table), `${table} primary key`).toEqual(shape.primaryKey)
    const found = await indexesOf(db, table)
    const wanted = INDEXES[table] ?? []
    const lookup = table === "cms_domains" && db.dialect === "mysql" ? 1 : 0
    expect(found.length, `${table} indexes`).toBe(wanted.length + lookup)
    for (const index of wanted)
      expect(
        found.some((candidate) => sameColumns(candidate, index, db.dialect)),
        `${table} index on ${index.columns.join(", ")}`,
      ).toBe(true)
  }
}

const iso = "2026-12-18 00:00:00.000"

function entryRow(tenant: string, id: string, path: string, size?: number): Record<string, unknown> {
  const row: Record<string, unknown> = {
    tenant_id: tenant,
    id,
    collection: "posts",
    locale: "",
    path,
    status: "draft",
    data: "",
    created_at: iso,
    updated_at: iso,
  }
  if (size !== undefined) row.data = "x".repeat(size - entrySize(row))
  return row
}

async function save(db: Database, row: Record<string, unknown>): Promise<void> {
  assertEntryFits(row)
  await db.run`insert into cms_entries (tenant_id, id, collection, locale, path, status, data, created_at, updated_at) values (${row.tenant_id as string}, ${row.id as string}, ${row.collection as string}, ${row.locale as string}, ${row.path as string}, ${row.status as string}, ${JSON.stringify(row.data)}, ${row.created_at as string}, ${row.updated_at as string})`
}

const fails = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: { status?: number; message: string }) => ({ status: error.status, message: error.message }),
  )

const TOO_BIG = (mb: string) =>
  `This entry is ${mb} MB; an entry holds at most 1.9 MB of text and blocks. Move images to the media library or split the page.`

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
    const apply = (database: Database, files: Migration[]) =>
      wrangler
        ? files.reduce((done, file) => done.then(() => database.exec(file.sql)), Promise.resolve())
        : migrate(database, files)

    const reset = async () => {
      for (const table of [...Object.keys(TABLES), "_hamur_migrations"]) await db.exec(`drop table if exists ${table}`)
    }

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      if (dialect !== "sqlite") await reset()
      await apply(db, await migrationsOf(dialect))
    })

    afterAll(async () => {
      if (dialect !== "sqlite") await reset()
      await db.close()
    })

    test(
      "a redirect stored before the rules of its target came is there after them, as a hand-made one",
      async () => {
        const files = await migrationsOf(dialect)
        const before = files.findIndex(({ id }) => id === "0006")
        await reset()
        await apply(db, files.slice(0, before))
        await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at)
        values ('a', '/hand', '/x', 302, 'manual', ${iso}), ('a', '/moved', '/y', 301, 'slug', ${iso})`
        await apply(db, wrangler ? files.slice(before) : files)
        expect(
          await db.sql`select from_path, to_path, source, collection, entry_id from cms_redirects order by from_path`,
        ).toEqual([
          { from_path: "/hand", to_path: "/x", source: "manual", collection: null, entry_id: null },
          { from_path: "/moved", to_path: "/y", source: "manual", collection: null, entry_id: null },
        ])
        await db.exec("delete from cms_redirects")
      },
      MIGRATE_TIMEOUT,
    )

    test(
      "a domain stored before two sites could claim one is there after, and only one of them has it verified",
      async () => {
        const files = await migrationsOf(dialect)
        const before = files.findIndex(({ name }) => name === "domain_claims")
        await reset()
        await apply(db, files.slice(0, before))
        await db.run`insert into cms_domains (host, tenant_id, verify_token, verified_at, is_primary)
        values ('a.com', 'a', 't', ${iso}, 1)`
        await apply(db, wrangler ? files.slice(before) : files)
        const claim = async (host: string, tenant: string, verified: string | null, primary = 0) =>
          await db.run`insert into cms_domains (host, tenant_id, verify_token, verified_at, is_primary)
          values (${host}, ${tenant}, 't', ${verified}, ${primary})`
        await claim("a.com", "b", null)
        await claim("a.com", "c", null)
        await expect(claim("a.com", "d", iso)).rejects.toThrow()
        await expect(claim("a.com", "b", null)).rejects.toThrow()
        await expect(claim("other.com", "a", iso, 1)).rejects.toThrow()
        expect(
          await db.sql`select tenant_id from cms_domains where host = 'a.com' and verified_at is not null`,
        ).toEqual([{ tenant_id: "a" }])
        await db.exec("delete from cms_domains")
      },
      MIGRATE_TIMEOUT,
    )

    test(
      "the entries and the members a site had before they were counted are counted after",
      async () => {
        const files = await migrationsOf(dialect)
        const before = files.findIndex(({ name }) => name === "usage_counts")
        await reset()
        await apply(db, files.slice(0, before))
        for (const id of ["one", "two", "three", "four"]) await save(db, entryRow("a", id, `/${id}`))
        await save(db, entryRow("b", "one", "/one"))
        await db.run`update cms_entries set trashed_at = ${iso} where id = 'three'`
        await db.run`update cms_entries set hidden = 1 where id = 'four'`
        await db.run`insert into cms_memberships (tenant_id, user_id, role, created_at) values ('a', 'ada', 'admin', ${iso}), ('a', 'bob', 'editor', ${iso})`
        await db.run`insert into cms_usage (tenant_id, metric, value) values ('a', 'entries', 9), ('a', 'media_bytes', 7)`
        await apply(db, wrangler ? files.slice(before) : files)
        const rows = await db.sql<{
          tenant_id: string
          metric: string
          value: number | string
        }>`select tenant_id, metric, value from cms_usage order by tenant_id, metric`
        expect(rows.map(({ tenant_id, metric, value }) => [tenant_id, metric, Number(value)])).toEqual([
          ["a", "entries", 2],
          ["a", "media_bytes", 7],
          ["a", "users", 2],
          ["b", "entries", 1],
        ])
        for (const table of ["cms_entries", "cms_memberships", "cms_usage"]) await db.exec(`delete from ${table}`)
      },
      MIGRATE_TIMEOUT,
    )

    test("every table's columns, primary key and indexes read back as designed", async () => {
      await readBack(db)
    })

    test("a path is unique per tenant, collection and locale, not across tenants", async () => {
      await save(db, entryRow("a", "posts/one", "/one"))
      await save(db, entryRow("b", "posts/one", "/one"))
      await expect(save(db, entryRow("a", "posts/two", "/one"))).rejects.toThrow()
      await save(db, entryRow("a", "posts/three", "/three"))
    })

    test("an entry id is unique per tenant and collection, so two collections may each hold one id", async () => {
      await save(db, { ...entryRow("a", "index", "/docs"), collection: "docs" })
      await save(db, { ...entryRow("a", "index", "/blog"), collection: "blog" })
      await expect(save(db, { ...entryRow("a", "index", "/docs-again"), collection: "docs" })).rejects.toThrow()
      const [found] = await db.sql<{
        n: number
      }>`select count(*) as n from cms_entries where tenant_id = 'a' and id = 'index'`
      expect(Number(found!.n)).toBe(2)
    })

    test("a cms_redirects row is refused unless to_path is a path on this site", async () => {
      const insert = async (to: string) =>
        await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, created_at) values ('a', ${`/r${to}`}, ${to}, 301, 'manual', ${iso})`
      for (const to of ["//evil.test", "/\\evil.test", "https://evil.test", "evil.test", ""])
        await expect(insert(to), to).rejects.toThrow()
      await insert("/")
      await insert("/a//b?x=1")
      await expect(
        (async () => await db.run`update cms_redirects set to_path = '//evil.test' where to_path = '/'`)(),
      ).rejects.toThrow()
    })

    test("a redirect has a target or the entry it follows, as its source says", async () => {
      const insert = async (from: string, source: string, to: string | null, entry: string | null) =>
        await db.run`insert into cms_redirects (tenant_id, from_path, to_path, status, source, collection, entry_id, created_at)
          values ('check', ${from}, ${to}, 301, ${source}, ${entry && "posts"}, ${entry}, ${iso})`
      await insert("/manual", "manual", "/x", null)
      await insert("/slug", "slug", null, "a")
      await expect(insert("/1", "manual", null, null)).rejects.toThrow()
      await expect(insert("/2", "manual", "/x", "a")).rejects.toThrow()
      await expect(insert("/3", "slug", "/x", null)).rejects.toThrow()
      await expect(insert("/4", "slug", "/x", "a")).rejects.toThrow()
    })

    test("a row of 1,900,000 bytes is saved, one of 1,900,001 answers 413", async () => {
      const fits = entryRow("a", "posts/fits", "/fits", ENTRY_MAX_BYTES)
      expect(entrySize(fits)).toBe(1_900_000)
      await save(db, fits)
      const [saved] = await db.sql<{
        n: number
      }>`select count(*) as n from cms_entries where tenant_id = 'a' and id = 'posts/fits'`
      expect(Number(saved!.n)).toBe(1)

      const over = entryRow("a", "posts/over", "/over", ENTRY_MAX_BYTES + 1)
      expect(entrySize(over)).toBe(1_900_001)
      expect(await fails(save(db, over))).toEqual({ status: 413, message: TOO_BIG("1.9") })
      const [kept] = await db.sql<{ n: number }>`select count(*) as n from cms_entries where id = 'posts/over'`
      expect(Number(kept!.n)).toBe(0)

      expect(await fails(save(db, entryRow("a", "posts/huge", "/huge", 2_100_000)))).toEqual({
        status: 413,
        message: TOO_BIG("2.1"),
      })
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
const postgresDatabase = ownDatabase(postgres, "hamur_cms_migrations")
suite(
  "bun-sql (postgres)",
  "postgres",
  async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
  postgres ? {} : { skip: "HAMUR_TEST_POSTGRES_URL is not set" },
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
const mysqlDatabase = ownDatabase(mysql, "hamur_cms_migrations")
suite(
  "bun-sql (mysql)",
  "mysql",
  async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
  mysql ? {} : { skip: "HAMUR_TEST_MYSQL_URL is not set" },
)

describe("the files", () => {
  test("each dialect has the same numbered files, named as db reads them", async () => {
    const [sqlite, ...others] = await Promise.all(
      DIALECTS.map(async (dialect) => (await migrationsOf(dialect)).map((m) => m.file)),
    )
    expect(sqlite!.length).toBeGreaterThan(0)
    expect(sqlite![0]).toStartWith("0001_")
    for (const other of others) expect(other).toEqual(sqlite!)
    for (const file of sqlite!) expect(file).toMatch(NAME)
  })

  test("every dialect creates the same tables, with its tenant first in the key", async () => {
    for (const dialect of DIALECTS) {
      const sql = (await migrationsOf(dialect)).map((migration) => migration.sql).join("\n")
      const renamed = new Map(
        [...sql.matchAll(/^alter table (\w+) rename to (\w+);/gm)].map((match) => [match[1]!, match[2]!]),
      )
      const created = [
        ...new Set([...sql.matchAll(/^create table (\w+) \(/gm)].map((match) => renamed.get(match[1]!) ?? match[1]!)),
      ]
      expect(created.sort(), dialect).toEqual(Object.keys(TABLES).sort())
    }
    for (const [table, shape] of Object.entries(TABLES))
      expect(shape.primaryKey[0], table).toBe(
        ["cms_tenants", "cms_removed_tenants"].includes(table) ? "id" : "tenant_id",
      )
  })

  test("a dialect's files use its own types", async () => {
    const text = async (dialect: Dialect) => (await migrationsOf(dialect)).map((migration) => migration.sql).join("\n")
    expect(await text("postgres")).toContain("jsonb")
    expect(await text("postgres")).toContain("timestamptz")
    expect(await text("mysql")).toContain("datetime(3)")
    expect(await text("mysql")).toContain("json not null")
    expect(await text("mysql")).toContain("`key`")
    expect(await text("sqlite")).not.toContain("jsonb")
  })
})
