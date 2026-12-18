import { Database } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createSqlFragment, sqlFragment } from "hamur/server/internal"
import type { ContentEntry } from "../types.ts"
import {
  checkQuery,
  createQuery,
  fieldsOf,
  runQuery,
  type CollectionQuery,
  type CollectionQueryBuilder,
  type QueryDirection,
} from "./query.ts"
import { entry, ORDER_CASES, WHERE_CASES } from "./query-cases.ts"
import { toSql, type SqlTable } from "./sql.ts"

type Dialect = SqlTable["dialect"]
type Row = Record<string, unknown>

const POOLS = {
  n: [1, 2, 10, "10", 2.5, null, undefined, 0, -3, 1000, "2", "abc", true, false, [1]],
  s: [
    ...["apple", "Bananas", "cherry", "date", "éclair", "fig_a", "ab", "Ab", "AB", "a", "xaz", "aé", "a😀", "a_"],
    ...["abc", "aéx", "ba", "äb", "ÄB", "ｚ", "a b", "a ", "", "a%b", "back\\slash", "Z", 5, null, undefined],
  ],
  tags: [["x", "y"], ["y"], [], ["x"], undefined, ["z", 1, true], "x", null, [["x"]], ["Y", "x"]],
  b: [true, false, undefined, 1, "true", null],
  author: [{ name: "Ada" }, { name: "Bob" }, undefined, { name: null }, {}, "Ada", { name: "ada" }, { name: 3 }],
  date: ["2026-01-05", "2026-02-01", "2026-03-01", undefined, "2025-12-31", null, "2026-01-05T10:00"],
  nil: [undefined, undefined, undefined, null],
  v: [105, true, "1x", 1.5, false, undefined, "", [10]],
} as const

/** 200 entries in id order, so the in-memory engine's source order is the SQL engine's `id` order. */
const ENTRIES: ContentEntry[] = (() => {
  let seed = 7
  const next = (length: number) => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return Math.floor(seed / 65536) % length
  }
  return Array.from({ length: 200 }, (_, index) => {
    const id = `e${String(index).padStart(3, "0")}`
    const fields: Record<string, unknown> = { path: `/things/${id}` }
    for (const [key, pool] of Object.entries(POOLS)) {
      const value = pool[next(pool.length)]
      if (value !== undefined) fields[key] = structuredClone(value)
    }
    return entry(id, fields)
  })
})()

const COLUMNS = { id: "id", path: "path" }
const FIELDS = fieldsOf("data", ENTRIES)

interface Backend {
  all(text: string, values: readonly unknown[]): Promise<Row[]>
  run(text: string, values?: readonly unknown[]): Promise<void>
  close(): Promise<void>
}

const TABLE = "hamur_content_sql"

function sqliteBackend(): Backend {
  const db = new Database(":memory:")
  return {
    all: async (text, values) => db.prepare(text).all(...(values as string[])) as Row[],
    run: async (text, values = []) => void db.prepare(text).run(...(values as string[])),
    close: async () => db.close(),
  }
}

function bunSqlBackend(url: string): Backend {
  const sql = new Bun.SQL(url)
  return {
    all: async (text, values) => [...(await sql.unsafe<Row[]>(text, [...values]))],
    run: async (text, values = []) => void (await sql.unsafe(text, [...values])),
    close: () => sql.close(),
  }
}

const CREATE: Record<Dialect, string> = {
  sqlite: `CREATE TABLE ${TABLE} (id TEXT PRIMARY KEY, path TEXT, data TEXT NOT NULL)`,
  postgres: `CREATE TABLE ${TABLE} (id text PRIMARY KEY, path text, data jsonb NOT NULL)`,
  mysql: `CREATE TABLE ${TABLE} (id VARCHAR(16) PRIMARY KEY, path VARCHAR(64), data JSON NOT NULL) CHARACTER SET utf8mb4`,
}

const INSERT: Record<Dialect, string> = {
  sqlite: `INSERT INTO ${TABLE} (id, path, data) VALUES (?, ?, ?)`,
  postgres: `INSERT INTO ${TABLE} (id, path, data) VALUES ($1, $2, CAST($3 AS jsonb))`,
  mysql: `INSERT INTO ${TABLE} (id, path, data) VALUES (?, ?, ?)`,
}

const capture = async (call: (q: CollectionQueryBuilder) => Promise<unknown>): Promise<CollectionQuery> => {
  let seen: CollectionQuery | undefined
  await call(
    createQuery((query) => {
      seen = query
      return Promise.resolve(query.count ? 0 : [])
    }),
  )
  return checkQuery(seen, FIELDS, "things")
}

const CALLS: Array<[string, (q: CollectionQueryBuilder) => Promise<unknown>]> = [
  ...[...WHERE_CASES, ...ORDER_CASES].map(
    ([name, build]): [string, (q: CollectionQueryBuilder) => Promise<unknown>] => [name, (q) => build(q).all()],
  ),
  ["first", (q) => q.where("b", "=", false).first()],
  ["first of none", (q) => q.where("s", "=", "nope").first()],
  ["count ignores limit", (q) => q.where("tags", "IN", ["y"]).limit(1).count()],
  ["count of all", (q) => q.count()],
  ["select returns the fields asked for and id", (q) => q.where("n", "=", 1).select("s", "nil").all()],
  ["select a dotted path keeps its object", (q) => q.where("n", "=", 2).select("author.name").all()],
  ["select a path and its object", (q) => q.where("n", "=", 2).select("author.name", "author").all()],
  ["select never replaces id", (q) => q.where("n", "=", 1).select("id.x", "s").all()],
  ["path(p) reads the path column", (q) => q.path("/things/e007").all()],
  ['s LIKE "%a_" over ASCII and other letters', (q) => q.where("s", "LIKE", "%a_").all()],
  ['v LIKE "1%" reads a number and a boolean as text', (q) => q.where("v", "LIKE", "1%").all()],
  ['s LIKE "%\\%": a backslash is literal', (q) => q.where("s", "LIKE", "%\\%").all()],
  ["s > a string, ordered by code point", (q) => q.where("s", ">", "a").order("s", "DESC").all()],
  ['s = "a": no space padding', (q) => q.where("s", "=", "a").all()],
  ["v = [10]: an array equals an equal array only", (q) => q.where("v", "=", [10]).all()],
  ["b <> true: other types are not equal", (q) => q.where("b", "<>", true).all()],
  ["b >= false", (q) => q.where("b", ">=", false).all()],
  ["n < 2 OR n IS NULL, skip and limit", (q) => q.where("n", "<", 2).orWhere("n", "IS NULL").skip(3).limit(5).all()],
  ["n BETWEEN [null, 10] is never true", (q) => q.where("n", "BETWEEN", [null, 10]).all()],
  ["n NOT BETWEEN [0, null]: false below the low end", (q) => q.where("n", "NOT BETWEEN", [0, null]).all()],
  ["tags IN mixed types", (q) => q.where("tags", "IN", ["x", 1, true]).all()],
  ["tags NOT IN [1]", (q) => q.where("tags", "NOT IN", [1]).all()],
  [
    "author.name IN, order by author.name",
    (q) => q.where("author.name", "IN", ["Ada", "ada", 3]).order("author.name", "ASC").all(),
  ],
  ["author.name.first is null under a string", (q) => q.where("author.name.first", "IS NULL").count()],
  ["path LIKE on a column", (q) => q.where("path", "LIKE", "/THINGS/E01%").all()],
  ["id >= on a column, order by path DESC", (q) => q.where("id", ">=", "e190").order("path", "DESC").all()],
  ["order by date, v and b", (q) => q.order("date", "ASC").order("v", "DESC").order("b", "ASC").all()],
  ["skip without limit", (q) => q.order("s", "ASC").skip(195).all()],
  [
    "an empty group is true",
    (q) =>
      q
        .where(() => undefined)
        .orWhere("n", "=", 2)
        .all(),
  ],
]

/** What the in-memory engine answers, with the collection's order when the query has none. */
function inMemory(query: CollectionQuery, order?: [string, QueryDirection]): unknown {
  return runQuery("things", { type: "data", ...(order ? { order } : {}) }, ENTRIES, query)
}

function suite(dialect: Dialect, open: () => Backend, skip?: string): void {
  describe.skipIf(Boolean(skip))(`toSql on ${dialect}${skip ? ` (${skip})` : ""}`, () => {
    let backend: Backend
    const table = (conditions: SqlTable["conditions"] = []): SqlTable => ({
      name: TABLE,
      dialect,
      columns: COLUMNS,
      data: "data",
      conditions,
    })

    /** The rows as entries, through `select` as the in-memory engine picks. */
    async function answer(query: CollectionQuery, conditions?: SqlTable["conditions"]): Promise<unknown> {
      const { text, values } = toSql(query, table(conditions))[sqlFragment](dialect, 1)
      const rows = await backend.all(text, values)
      if (query.count) return Number(rows[0]!.count)
      const entries = rows.map((row) => {
        const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data
        return { ...data, id: row.id, path: row.path } as ContentEntry
      })
      if (!query.select) return entries
      // The rows come first and `limit` keeps only them; ENTRIES make every selected field known, as a row may lack it.
      return runQuery("things", { type: "data" }, [...entries, ...ENTRIES], {
        select: query.select,
        limit: entries.length,
      })
    }

    beforeAll(async () => {
      backend = open()
      await backend.run(`DROP TABLE IF EXISTS ${TABLE}`)
      await backend.run(CREATE[dialect])
      for (const { id, path, ...data } of ENTRIES) await backend.run(INSERT[dialect], [id, path, JSON.stringify(data)])
    })

    afterAll(async () => {
      await backend.run(`DROP TABLE IF EXISTS ${TABLE}`)
      await backend.close()
    })

    for (const [name, call] of CALLS)
      test(`${name} answers as in memory`, async () => {
        const query = await capture(call)
        expect(await answer(query)).toEqual(inMemory(query))
      })

    test("without order the collection's order applies when the caller passes it, else id order", async () => {
      const order: [string, QueryDirection] = ["date", "DESC"]
      for (const query of [{}, { order: [["n", "ASC"]] }] as CollectionQuery[])
        expect(await answer({ ...query, order: query.order ?? [order] })).toEqual(inMemory(query, order))
      expect(await answer({})).toEqual(inMemory({}))
    })

    test("conditions are added with AND, their values bound in place", async () => {
      const notSeven = createSqlFragment((_, first) => ({
        text: dialect === "postgres" ? `path <> CAST($${first} AS text)` : "path <> ?",
        values: ["/things/e007"],
      }))
      const query = await capture((q) => q.where("n", "=", 2).orWhere("s", "LIKE", "a%").all())
      const expected = (inMemory(query) as ContentEntry[]).filter((item) => item.id !== "e007")
      expect(await answer(query, [notSeven])).toEqual(expected)
      expect(await answer({ count: true }, [notSeven])).toBe(199)
    })

    test("a value that would be SQL is bound and matches nothing", async () => {
      const injected = "x' OR 1=1 --"
      for (const call of [
        (q: CollectionQueryBuilder) => q.where("s", "=", injected).all(),
        (q: CollectionQueryBuilder) => q.where("s", "LIKE", "%' OR 1=1 --").all(),
        (q: CollectionQueryBuilder) => q.where("s", "IN", [injected, "') OR (1=1"]).all(),
        (q: CollectionQueryBuilder) => q.where(`author.${injected}`, "IS NOT NULL").all(),
      ]) {
        const query = await capture(call)
        const { text, values } = toSql(query, table())[sqlFragment](dialect, 1)
        expect(text).not.toContain("1=1")
        expect(values.join("\n")).toContain("1=1")
        expect(await answer(query)).toEqual([])
      }
    })
  })
}

test("a field named like SQL is refused by checkQuery before any SQL is written", () => {
  expect(() =>
    checkQuery({ where: [{ join: "AND", field: "x' OR 1=1 --", operator: "=", value: 1 }] }, FIELDS, "things"),
  ).toThrow(`unknown field "x' OR 1=1 --" in collection "things"`)
})

test("a fragment is made for its table's dialect", () => {
  const fragment = toSql({}, { name: TABLE, dialect: "mysql", columns: COLUMNS, data: "data", conditions: [] })
  expect((fragment as unknown as { dialect: Dialect }).dialect).toBe("mysql")
  expect(fragment[sqlFragment]("mysql", 1).text).toStartWith("SELECT `id` AS `id`, `path` AS `path`, `data` FROM")
})

suite("sqlite", sqliteBackend)

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
suite("postgres", () => bunSqlBackend(postgres!), postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set")

const mysql = process.env.HAMUR_TEST_MYSQL_URL
suite("mysql", () => bunSqlBackend(mysql!), mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set")
