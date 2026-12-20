import { Database } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createSqlFragment, sqlFragment } from "hamur/server/internal"
import type { ContentEntry } from "../types.ts"
import {
  checkQuery,
  createQuery,
  fieldsOf,
  QUERY_LIMITS,
  QueryError,
  runQuery,
  type CollectionQuery,
  type CollectionQueryBuilder,
  type QueryDirection,
  type QueryGroupBuilder,
} from "./query.ts"
import { rowPage } from "./page-fields.ts"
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
  v: [
    105,
    true,
    "1x",
    1.5,
    false,
    undefined,
    "",
    [10],
    1e-7,
    1e21,
    0.30000000000000004,
    -2.5e-8,
    123456789012345680000,
  ],
  o: [
    ...[{ b: 1, aa: 2 }, { b: 1 }, { aa: [1.5, "x, y"], b: { c: "d: e" } }, ["x", "y"], ["x,y"], [-2, 100, true, null]],
    ...[{}, [], "x", undefined, 1e-7, { 'x"y': "q", "a\\b": 1, "[0]": 2 }],
  ],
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

function bunSqlBackend(url: string, connection?: Record<string, string>): Backend {
  const sql = new Bun.SQL({ url, connection })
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
  postgres: `INSERT INTO ${TABLE} (id, path, data) VALUES ($1, $2, CAST(CAST($3 AS text) AS jsonb))`,
  mysql: `INSERT INTO ${TABLE} (id, path, data) VALUES (?, ?, ?)`,
}

const capture = async (
  call: (q: CollectionQueryBuilder) => Promise<unknown>,
  fields: ReadonlySet<string> = FIELDS,
): Promise<CollectionQuery> => {
  let seen: CollectionQuery | undefined
  await call(
    createQuery((query) => {
      seen = query
      return Promise.resolve(query.count ? 0 : [])
    }),
  )
  return checkQuery(seen, fields, "things")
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
  ["order by tags.0: a path never indexes an array", (q) => q.order("tags.0", "DESC").all()],
  ['o LIKE "%","%": an array\'s JSON has no spaces', (q) => q.where("o", "LIKE", '%","%').all()],
  ['o LIKE "{"b":1%": an object\'s JSON', (q) => q.where("o", "LIKE", '{"b":1%').all()],
  ['o NOT LIKE "%: %"', (q) => q.where("o", "NOT LIKE", "%: %").all()],
  ["order by o: arrays and objects by their JSON", (q) => q.order("o", "ASC").all()],
  ['v LIKE "%e%": a number reads as String(n)', (q) => q.where("v", "LIKE", "%e%").all()],
  ['v LIKE "0.3%" and "1234%"', (q) => q.where("v", "LIKE", "0.3%").orWhere("v", "LIKE", "1234%").all()],
  ['o.x"y = "q": a key with a quote', (q) => q.where('o.x"y', "=", "q").all()],
  ["o.a\\b = 1: a key with a backslash", (q) => q.where("o.a\\b", "=", 1).all()],
  ["o.[0] IS NOT NULL: a key with a bracket", (q) => q.where("o.[0]", "IS NOT NULL").all()],
  [
    "an empty group is true",
    (q) =>
      q
        .where(() => undefined)
        .orWhere("n", "=", 2)
        .all(),
  ],
]

/** The largest number of bound values each database takes in one statement. */
const BIND_LIMIT: Record<Dialect, number> = { sqlite: 32766, postgres: 65535, mysql: 65535 }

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

    /** The entries as the table holds them: a jsonb or MySQL JSON column keeps an object's keys in an order of its own. */
    let stored: ContentEntry[] = []

    const entriesOf = (rows: Row[]): ContentEntry[] =>
      rows.map((row) => {
        const data = typeof row.data === "string" ? JSON.parse(row.data) : row.data
        return { ...data, id: row.id, path: row.path } as ContentEntry
      })

    /** What the in-memory engine answers over the stored entries, with the collection's order when the query has none. */
    const inMemory = (query: CollectionQuery, order?: [string, QueryDirection]): unknown =>
      runQuery("things", { type: "data", ...(order ? { order } : {}) }, stored, query)

    /** The rows as entries, through `select` as the in-memory engine picks. */
    async function answer(
      query: CollectionQuery,
      conditions?: SqlTable["conditions"],
      all: Backend["all"] = backend.all,
    ): Promise<unknown> {
      const { text, values } = toSql(query, table(conditions))[sqlFragment](dialect, 1)
      const rows = await all(text, values)
      if (query.count) return Number(rows[0]!.count)
      const entries = entriesOf(rows)
      if (!query.select) return entries
      // The rows come first and `limit` keeps only them; the stored entries make every selected field known, as a row may lack it.
      return runQuery("things", { type: "data" }, [...entries, ...stored], {
        select: query.select,
        limit: entries.length,
      })
    }

    beforeAll(async () => {
      backend = open()
      await backend.run(`DROP TABLE IF EXISTS ${TABLE}`)
      await backend.run(CREATE[dialect])
      for (const { id, path, ...data } of ENTRIES) await backend.run(INSERT[dialect], [id, path, JSON.stringify(data)])
      stored = entriesOf(await backend.all(`SELECT id, path, data FROM ${TABLE} ORDER BY id`, []))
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

    test("the largest query checkQuery accepts binds fewer values than the database takes", async () => {
      const deep = `o${".x".repeat(99)}`
      const list = Array.from({ length: QUERY_LIMITS.values }, (_, index) =>
        index % 3 === 0 ? `x${index}` : index % 3 === 1 ? index : index % 2 === 0,
      )
      const shapes: Array<(q: CollectionQueryBuilder) => CollectionQueryBuilder> = [
        (q) => {
          for (let index = 0; index < QUERY_LIMITS.conditions; index++) q.orWhere("tags", "NOT IN", list)
          return q
        },
        (q) => {
          for (let index = 0; index < QUERY_LIMITS.conditions; index++) q.orWhere(deep, "NOT LIKE", "%x%")
          return q
        },
        (q) => {
          for (let index = 0; index < QUERY_LIMITS.conditions; index++)
            if (index % 2) q.where("tags", "NOT IN", list)
            else q.orWhere("tags", "NOT IN", list)
          return q
        },
        (q) => {
          const nest = (group: QueryGroupBuilder, depth: number): void => {
            if (depth < QUERY_LIMITS.depth) group.where((inner) => nest(inner, depth + 1))
            else group.where("tags", "NOT IN", list)
            group.orWhere("tags", "IN", list).where("tags", "NOT IN", list)
          }
          return q.where((group) => nest(group, 2))
        },
      ]
      for (const shape of shapes) {
        const query = await capture((q) => {
          const built = shape(q)
          for (let index = 0; index < QUERY_LIMITS.order; index++) built.order(deep, "ASC")
          return built.all()
        })
        const { values } = toSql(query, table())[sqlFragment](dialect, 1)
        expect(values.length).toBeLessThan(BIND_LIMIT[dialect])
        expect(await answer(query)).toEqual(inMemory(query))
      }
    })

    test("draft, navigation and extension of pages are read as a page has them", async () => {
      const pages = `${TABLE}_pages`
      const saved = [undefined, true, false, null, "yes", 1, ["x"], { title: "Setup" }]
      const rows = saved.map((value, index) =>
        entry(`p${index}`, {
          path: `/p${index}`,
          ...(value === undefined ? {} : { draft: value, navigation: value, extension: value }),
        }),
      )
      const read = rows.map((row) => rowPage(row))
      await backend.run(`DROP TABLE IF EXISTS ${pages}`)
      try {
        await backend.run(CREATE[dialect].replace(TABLE, pages))
        for (const { id, path, ...data } of rows)
          await backend.run(INSERT[dialect].replace(TABLE, pages), [id, path, JSON.stringify(data)])
        for (const call of [
          (q: CollectionQueryBuilder) => q.where("draft", "=", false).all(),
          (q: CollectionQueryBuilder) => q.where("draft", "<>", false).all(),
          (q: CollectionQueryBuilder) => q.where("draft", "IN", [true, "yes"]).all(),
          (q: CollectionQueryBuilder) => q.where("draft", "IS NULL").all(),
          (q: CollectionQueryBuilder) => q.where("draft", "=", ["x"]).all(),
          (q: CollectionQueryBuilder) => q.where("navigation", "=", true).all(),
          (q: CollectionQueryBuilder) => q.where("navigation", "<>", false).all(),
          (q: CollectionQueryBuilder) => q.where("navigation", "LIKE", "%setup%").all(),
          (q: CollectionQueryBuilder) => q.where("navigation", "LIKE", "1").all(),
          (q: CollectionQueryBuilder) => q.where("navigation.title", "=", "Setup").all(),
          (q: CollectionQueryBuilder) => q.where("extension", "=", "").all(),
          (q: CollectionQueryBuilder) => q.where("extension", "IN", ["", "md"]).all(),
          (q: CollectionQueryBuilder) => q.where("extension", "<>", "").all(),
          (q: CollectionQueryBuilder) => q.where("extension", "LIKE", "%").all(),
          (q: CollectionQueryBuilder) => q.order("draft", "DESC").order("navigation", "ASC").all(),
          (q: CollectionQueryBuilder) => q.order("extension", "ASC").order("path", "DESC").all(),
        ]) {
          const query = await capture(call, new Set([...FIELDS, "draft", "navigation", "extension"]))
          const { text, values } = toSql(query, { ...table(), name: pages, pages: true })[sqlFragment](dialect, 1)
          const found = runQuery("things", { type: "page" }, read, query) as ContentEntry[]
          expect((await backend.all(text, values)).map(({ id }) => id)).toEqual(found.map(({ id }) => id))
        }
      } finally {
        await backend.run(`DROP TABLE IF EXISTS ${pages}`)
      }
    })

    test.skipIf(dialect !== "mysql")("LIKE reads the same under NO_BACKSLASH_ESCAPES", async () => {
      const own = new Bun.SQL({ url: process.env.HAMUR_TEST_MYSQL_URL!, max: 1 })
      try {
        await own.unsafe("SET SESSION sql_mode = CONCAT(@@SESSION.sql_mode, ',NO_BACKSLASH_ESCAPES')")
        const all: Backend["all"] = async (text, values) => [...(await own.unsafe<Row[]>(text, [...values]))]
        for (const call of [
          (q: CollectionQueryBuilder) => q.where("s", "LIKE", "%\\%").all(),
          (q: CollectionQueryBuilder) => q.where("s", "NOT LIKE", "%e%").all(),
          (q: CollectionQueryBuilder) => q.where("o", "LIKE", '%","%').all(),
        ]) {
          const query = await capture(call)
          expect(await answer(query, [], all)).toEqual(inMemory(query))
        }
      } finally {
        await own.close()
      }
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

test("the SQL text holds no backslash, so no sql_mode or string setting reads it another way", async () => {
  for (const dialect of ["sqlite", "postgres", "mysql"] as const)
    for (const [, call] of CALLS) {
      const table: SqlTable = { name: TABLE, dialect, columns: COLUMNS, data: "data", conditions: [] }
      expect(toSql(await capture(call), table)[sqlFragment](dialect, 1).text).not.toContain("\\")
    }
})

test("on sqlite and postgres a value written again in one statement is bound once", async () => {
  for (const dialect of ["sqlite", "postgres"] as const)
    for (const [, call] of CALLS) {
      const table: SqlTable = { name: TABLE, dialect, columns: COLUMNS, data: "data", conditions: [] }
      const { values } = toSql(await capture(call), table)[sqlFragment](dialect, 1)
      expect(new Set(values.map((value) => `${typeof value} ${value}`)).size).toBe(values.length)
    }
})

test("a field named like SQL is refused by checkQuery before any SQL is written", () => {
  expect(() =>
    checkQuery({ where: [{ join: "AND", field: "x' OR 1=1 --", operator: "=", value: 1 }] }, FIELDS, "things"),
  ).toThrow(`unknown field "x' OR 1=1 --" in collection "things"`)
})

test('a LIKE pattern over the table\'s bytes is refused before any SQL is written, its text lower-cased and each "!" doubled', () => {
  const ask = (operator: "LIKE" | "NOT LIKE", value: string, maxPattern?: number) =>
    toSql(
      { where: [{ join: "AND", field: "title", operator, value }] },
      {
        name: TABLE,
        dialect: "sqlite",
        columns: COLUMNS,
        data: "data",
        conditions: [],
        ...(maxPattern === undefined ? {} : { maxPattern }),
      },
    )
  const refused = (bytes: number) =>
    `LIKE takes a pattern of at most 50 bytes on D1, where a "!" counts twice (got ${bytes} bytes)`
  for (const operator of ["LIKE", "NOT LIKE"] as const) {
    for (const fits of ["a".repeat(50), "é".repeat(25), "!".repeat(25)]) ask(operator, fits, 50)
    expect(() => ask(operator, "a".repeat(51), 50)).toThrow(new QueryError(refused(51)))
    expect(() => ask(operator, "é".repeat(26), 50)).toThrow(refused(52))
    expect(() => ask(operator, "!".repeat(26), 50)).toThrow(refused(52))
    ask(operator, "a".repeat(200))
  }
})

test("a fragment is made for its table's dialect", () => {
  const fragment = toSql({}, { name: TABLE, dialect: "mysql", columns: COLUMNS, data: "data", conditions: [] })
  expect((fragment as unknown as { dialect: Dialect }).dialect).toBe("mysql")
  expect(fragment[sqlFragment]("mysql", 1).text).toStartWith("SELECT `id` AS `id`, `path` AS `path`, `data` FROM")
})

suite("sqlite", sqliteBackend)

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
// PostgreSQL's JIT spends seconds compiling the largest queries; these tests read the answers, not the compile time.
suite(
  "postgres",
  () => bunSqlBackend(postgres!, { jit: "off" }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)

const mysql = process.env.HAMUR_TEST_MYSQL_URL
suite("mysql", () => bunSqlBackend(mysql!), mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set")
