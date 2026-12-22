import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createSqlFragment, diagnostic } from "hamur/server/internal"
import openBunSql from "../connectors/bun-sql.ts"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import type { Connector } from "../runtime/connector.ts"
import { createDatabase } from "../runtime/database.ts"
import { compile } from "../runtime/query.ts"
import type { Database, Dialect, SqlFragment } from "../types.ts"
import { cursorQuery, offsetQuery } from "./page.ts"

const ORDER = [
  ["created_at", "desc"],
  ["id", "asc"],
] as const

function text(dialect: Dialect, fragment: SqlFragment) {
  const strings = Object.assign(["", ""], { raw: ["", ""] }) as TemplateStringsArray
  const { text, values } = compile("sql", "default", dialect, strings, [fragment])
  return { text, values }
}

function cursorOf(rows: Array<{ created_at: string | null; id: number }>) {
  return cursorQuery({ limit: 1 }, { orderBy: ORDER }).page(rows).nextCursor!
}

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
const rejected = {
  status: 400,
  message: "Validation failed",
  data: { issues: [{ in: "query", path: ["cursor"], message: "cursor must be a cursor this API returned" }] },
}
const failure = (work: PromiseLike<unknown>) =>
  Promise.resolve(work).then(
    () => undefined,
    (error: unknown) => error,
  )

describe("cursorQuery", () => {
  test("limit is one more than asked, a missing cursor matches everything and orderBy is quoted per dialect", () => {
    const query = cursorQuery(
      { limit: 7 },
      {
        orderBy: [
          ["d.created_at", "desc"],
          ["id", "asc"],
        ],
      },
    )
    expect(query.limit).toBe(8)
    expect(text("sqlite", query.where)).toEqual({ text: "(1 = 1)", values: [] })
    expect(text("sqlite", query.orderBy).text).toBe('"d"."created_at" DESC, "id" ASC')
    expect(text("postgres", query.orderBy).text).toBe('"d"."created_at" DESC, "id" ASC')
    expect(text("mysql", query.orderBy).text).toBe("`d`.`created_at` DESC, `id` ASC")
  })

  test("page keeps limit rows and encodes the last kept row's key by the column's last segment", () => {
    const query = cursorQuery<{ id: number; created_at: string }>(
      { limit: 2 },
      {
        orderBy: [
          ["d.created_at", "desc"],
          ["d.id", "asc"],
        ],
      },
    )
    const page = query.page([
      { id: 1, created_at: "b" },
      { id: 2, created_at: "b" },
      { id: 3, created_at: "a" },
    ])
    expect(page.items.map((row) => row.id)).toEqual([1, 2])
    expect(JSON.parse(atob(page.nextCursor!.replace(/-/g, "+").replace(/_/g, "/")))).toEqual(["b", 2])
    expect(query.page([{ id: 1, created_at: "b" }])).toEqual({ items: [{ id: 1, created_at: "b" }], nextCursor: null })
  })

  test("the keyset of mixed directions binds every value, numbered from the fragment's place", () => {
    const where = cursorQuery(
      {
        cursor: cursorOf([
          { created_at: "b", id: 2 },
          { created_at: "a", id: 3 },
        ]),
        limit: 5,
      },
      { orderBy: ORDER },
    ).where
    expect(text("sqlite", where)).toEqual({
      text: '(("created_at" < ? OR "created_at" IS NULL) OR ("created_at" = ? AND "id" > ?))',
      values: ["b", "b", 2],
    })
    const pg = compile("sql", "default", "postgres", Object.assign(["x = ", " and ", ""], { raw: [] }) as never, [
      9,
      where,
    ])
    expect(pg.text).toBe('x = $1 and (("created_at" < $2) OR ("created_at" = $3 AND ("id" > $4 OR "id" IS NULL)))')
    expect(pg.values).toEqual([9, "b", "b", 2])
  })

  test("a null in the cursor is IS NULL, never a bound null", () => {
    const where = cursorQuery(
      {
        cursor: cursorOf([
          { created_at: null, id: 4 },
          { created_at: null, id: 5 },
        ]),
        limit: 5,
      },
      { orderBy: ORDER },
    ).where
    expect(text("sqlite", where)).toEqual({ text: '((1 = 0) OR ("created_at" IS NULL AND "id" > ?))', values: [4] })
    expect(text("postgres", where)).toEqual({
      text: '(("created_at" IS NOT NULL) OR ("created_at" IS NULL AND ("id" > $1 OR "id" IS NULL)))',
      values: [4],
    })
  })

  const bad = (cursor: string) => () => cursorQuery({ cursor, limit: 5 }, { orderBy: ORDER })

  for (const [name, cursor] of [
    ["not base64url", "a b"],
    ["not JSON", Buffer.from("nope").toString("base64url")],
    ["not UTF-8", Buffer.from([0xff, 0xfe]).toString("base64url")],
    ["not an array", encode({ 0: "a", 1: 2 })],
    ["the wrong length", encode(["a"])],
    ["an object value", encode(["a", { $: "x" }])],
    ["an array value", encode(["a", [1]])],
    ["a length of one more", encode(["a", 1, 2])],
  ] as const) {
    test(`a cursor that is ${name} is the 400 issue`, () => {
      expect(bad(cursor)).toThrow(expect.objectContaining(rejected))
    })
  }

  test("a value the database refuses for its column is the 400 issue; any other error, and one without a cursor, stays", async () => {
    const answering = (error: unknown) => {
      const session = { all: () => Promise.reject(error) }
      return createDatabase("default", "postgres", () => {
        const transaction = (fn: (inner: unknown) => unknown) => fn(session)
        return { ...session, transaction } as unknown as Connector
      })
    }
    const where = (cursor?: string) => cursorQuery({ cursor, limit: 5 }, { orderBy: ORDER }).where
    const forged = encode(["b", "not a number"])
    for (const error of [
      Object.assign(new Error("invalid input syntax"), { code: "ERR_POSTGRES_SERVER_ERROR", errno: "22P02" }),
      Object.assign(new Error("operator does not exist"), { code: "42883" }),
    ]) {
      const db = answering(error)
      const refused = await failure(db.sql`select * from t where ${where(forged)}`)
      expect(refused).toMatchObject(rejected)
      expect((refused as Error).cause).toBe(error)
      expect(await failure(db.batch([db.sql`select * from t where ${where(forged)}`]))).toMatchObject(rejected)
      expect(await failure(db.sql`select * from t where ${where()}`)).toBe(error)
    }
    const other = Object.assign(new Error("relation does not exist"), { errno: "42P01" })
    expect(await failure(answering(other).sql`select * from t where ${where(forged)}`)).toBe(other)
  })

  test("an integer sqlite cannot hold is the 400 issue", () => {
    const where = (value: bigint) =>
      cursorQuery({ cursor: encode([{ bigint: String(value) }]), limit: 5 }, { orderBy: [["id", "asc"]] }).where
    expect(text("sqlite", where(2n ** 63n - 1n)).values).toEqual([2n ** 63n - 1n])
    expect(() => text("sqlite", where(2n ** 63n))).toThrow(expect.objectContaining(rejected))
  })

  test("a cursor carrying SQL stays a bound value", () => {
    const where = cursorQuery({ cursor: encode(["x') OR 1=1 --", 1]), limit: 5 }, { orderBy: ORDER }).where
    const compiled = text("sqlite", where)
    expect(compiled.text).not.toContain("OR 1=1")
    expect(compiled.values).toEqual(["x') OR 1=1 --", "x') OR 1=1 --", 1])
  })

  test("an orderBy column that is no identifier is a TypeError, and so is a bad direction", () => {
    expect(() => cursorQuery({ limit: 1 }, { orderBy: [["a b", "asc"]] })).toThrow(
      diagnostic({ code: "HAMUR_E5551", message: 'cursorQuery orderBy column "a b" is not an identifier' }, {}),
    )
    expect(() => cursorQuery({ limit: 1 }, { orderBy: [['id"; drop table t; --', "asc"]] })).toThrow("HAMUR_E5551")
    expect(() => cursorQuery({ limit: 1 }, { orderBy: [["a.b.c", "asc"]] })).toThrow("HAMUR_E5551")
    expect(() => cursorQuery({ limit: 1 }, { orderBy: [["id", "up" as "asc"]] })).toThrow("HAMUR_E5526")
    expect(() => cursorQuery({ limit: 1 }, { orderBy: [] })).toThrow("HAMUR_E5552")
  })

  test("a row without an orderBy column throws naming it", () => {
    const query = cursorQuery<Record<string, unknown>>({ limit: 1 }, { orderBy: ORDER })
    expect(() => query.page([{ id: 1 }, { id: 2 }])).toThrow(
      diagnostic(
        { code: "HAMUR_E5570", message: 'cursorQuery: the row has no "created_at"; select every orderBy column' },
        {},
      ),
    )
  })

  test("a Date key is refused: it keeps milliseconds only", () => {
    const query = cursorQuery<Record<string, unknown>>({ limit: 1 }, { orderBy: [["created_at", "asc"]] })
    expect(() => query.page([{ created_at: new Date(0) }, { created_at: new Date(1) }])).toThrow(
      diagnostic(
        {
          code: "HAMUR_E5568",
          message:
            'cursorQuery: "created_at" is a Date, which keeps milliseconds only; end orderBy with a unique column and select the timestamp as text, or order by a column that is not a timestamp',
        },
        {},
      ),
    )
  })

  test("a bigint key travels exactly and is bound as a bigint; a text key stays text", () => {
    const query = cursorQuery<{ id: bigint }>({ limit: 1 }, { orderBy: [["id", "asc"]] })
    const cursor = query.page([{ id: 9007199254740993n }, { id: 9007199254740994n }]).nextCursor!
    const where = cursorQuery({ cursor, limit: 1 }, { orderBy: [["id", "asc"]] }).where
    expect(text("sqlite", where).values).toEqual([9007199254740993n])
    const text64 = cursorQuery<{ id: string }>({ limit: 1 }, { orderBy: [["id", "asc"]] }).page([
      { id: "0009007199254740993" },
      { id: "0009007199254740994" },
    ]).nextCursor!
    const padded = cursorQuery({ cursor: text64, limit: 1 }, { orderBy: [["id", "asc"]] }).where
    expect(text("mysql", padded).values).toEqual(["0009007199254740993"])
  })

  test("a limit, page or perPage that is not a positive integer is a TypeError", () => {
    expect(() => cursorQuery({ limit: 0 }, { orderBy: ORDER })).toThrow(
      diagnostic({ code: "HAMUR_E5526", message: "cursorQuery limit must be an integer from 1" }, {}),
    )
    expect(() => offsetQuery({ page: 0, perPage: 10 })).toThrow(
      diagnostic({ code: "HAMUR_E5526", message: "offsetQuery page must be an integer from 1" }, {}),
    )
    expect(() => offsetQuery({ page: 1, perPage: 0 })).toThrow(
      diagnostic({ code: "HAMUR_E5526", message: "offsetQuery perPage must be an integer from 1" }, {}),
    )
  })

  test("in dev a page with two equal keys warns, in production it does not", async () => {
    const dir = join(tmpdir(), `hamur-page-${crypto.randomUUID()}`)
    const entry = join(dir, "entry.ts")
    await Bun.write(
      entry,
      [
        `import { cursorQuery } from ${JSON.stringify(join(import.meta.dir, "page.ts"))};`,
        `const query = cursorQuery({ limit: 5 }, { orderBy: [["id", "asc"]] });`,
        `query.page([{ id: 3 }, { id: 3 }]);`,
        `query.page([{ id: 3 }, { id: 4 }]);`,
      ].join("\n"),
    )
    const run = async (dev: boolean) => {
      const output = await Bun.build({
        entrypoints: [entry],
        outdir: join(dir, `out-${dev}`),
        target: "bun",
        define: { "import.meta.dev": String(dev) },
      })
      expect(output.success).toBe(true)
      return Bun.spawnSync([process.execPath, output.outputs[0]!.path]).stderr.toString()
    }
    try {
      expect(await run(true)).toBe("cursorQuery: two rows share the key [3]; end orderBy with a unique column\n")
      expect(await run(false)).toBe("")
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

test("offsetQuery gives limit, offset and the page with its page count", () => {
  const query = offsetQuery<{ id: number }>({ page: 3, perPage: 10 })
  expect(query.limit).toBe(10)
  expect(query.offset).toBe(20)
  expect(query.page([{ id: 1 }], 25)).toEqual({ items: [{ id: 1 }], page: 3, perPage: 10, total: 25, pages: 3 })
  expect(offsetQuery({ page: 1, perPage: 10 }).page([], 0).pages).toBe(0)
})

const TIES = 40
const ROWS = 1000
const PAGE = 7

function walkSuite(label: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) {
  describe.skipIf(skip !== undefined)(`${label}: walking pages${skip ? ` (skipped: ${skip})` : ""}`, () => {
    let db: Database

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      await db.exec("drop table if exists hamur_pages")
      await db.exec(
        "create table hamur_pages (id integer primary key, created_at varchar(32), score integer, title varchar(16) not null)",
      )
      const inserts = []
      for (let id = 1; id <= ROWS; id++) {
        const created = id % 13 === 0 ? null : `2026-01-${String(1 + (id % TIES)).padStart(2, "0")}T00:00:00.000Z`
        const score = id % 5 === 0 ? null : id % 9
        inserts.push(
          db.run`insert into hamur_pages (id, created_at, score, title) values (${id}, ${created}, ${score}, ${`t${id % 17}`})`,
        )
      }
      await db.batch(inserts)
    })

    afterAll(async () => {
      await db.exec("drop table if exists hamur_pages").catch(() => {})
      await db.close()
    })

    type Row = { id: number; created_at: string | null; score: number | null; title: string }

    async function walk(orderBy: Array<readonly [string, "asc" | "desc"]>, order: string) {
      const expected = (
        await db.sql<Row>`select id, created_at, score, title from hamur_pages order by ${createSqlFragment(() => ({ text: order, values: [] }))}`
      ).map((row) => row.id)
      const seen: number[] = []
      let cursor: string | undefined
      for (let pages = 0; pages < ROWS; pages++) {
        const query = cursorQuery<Row>({ cursor, limit: PAGE }, { orderBy })
        const rows =
          await db.sql<Row>`select id, created_at, score, title from hamur_pages where ${query.where} order by ${query.orderBy} limit ${query.limit}`
        const page = query.page(rows)
        seen.push(...page.items.map((row) => row.id))
        if (page.nextCursor === null) break
        cursor = page.nextCursor
      }
      expect(seen.length).toBe(ROWS)
      expect(new Set(seen).size).toBe(ROWS)
      expect(seen).toEqual(expected)
    }

    test("created_at desc, id asc returns every row once and in order, with ties", () =>
      walk(
        [
          ["created_at", "desc"],
          ["id", "asc"],
        ],
        "created_at desc, id asc",
      ))
    test("created_at asc, id desc", () =>
      walk(
        [
          ["created_at", "asc"],
          ["id", "desc"],
        ],
        "created_at asc, id desc",
      ))
    test("a nullable score then a nullable created_at, both directions", async () => {
      await walk(
        [
          ["score", "asc"],
          ["created_at", "desc"],
          ["id", "asc"],
        ],
        "score asc, created_at desc, id asc",
      )
      await walk(
        [
          ["score", "desc"],
          ["created_at", "asc"],
          ["id", "desc"],
        ],
        "score desc, created_at asc, id desc",
      )
    })
    test.skipIf(dialect === "sqlite")(
      "microsecond timestamps and ids above 2^53 page without a skip or a repeat",
      async () => {
        await db.exec("drop table if exists hamur_precise")
        await db.exec(
          dialect === "postgres"
            ? "create table hamur_precise (id bigint primary key, created_at timestamptz(6) not null)"
            : "create table hamur_precise (id bigint primary key, created_at datetime(6) not null)",
        )
        const stamps = ["2026-01-01 00:00:00.123456", "2026-01-01 00:00:00.123400", "2026-01-01 00:00:00.123450"]
        const base = 9007199254740990n
        const inserts = []
        for (let index = 0; index < 12; index++)
          inserts.push(
            db.run`insert into hamur_precise (id, created_at) values (${base + BigInt(index)}, ${stamps[index % 3]})`,
          )
        await db.batch(inserts)
        const idText = dialect === "postgres" ? "t.id::text" : "cast(t.id as char)"
        const select =
          dialect === "postgres" ? "t.created_at::text" : "date_format(t.created_at, '%Y-%m-%d %H:%i:%s.%f')"
        for (const direction of ["asc", "desc"] as const) {
          const orderBy = [
            ["t.created_at", direction],
            ["t.id", direction],
          ] as const
          const seen: string[] = []
          let cursor: string | undefined
          for (let pages = 0; pages < 12; pages++) {
            const query = cursorQuery<{ id: string; created_at: string }>(
              { cursor, limit: 5 },
              { orderBy: [...orderBy] },
            )
            const rows = await db.sql<{ id: string; created_at: string }>(
              Object.assign(
                [
                  `select ${idText} as id, ${select} as created_at from hamur_precise t where `,
                  " order by ",
                  " limit ",
                  "",
                ],
                { raw: [] },
              ) as never,
              query.where,
              query.orderBy,
              query.limit,
            )
            const page = query.page(rows)
            seen.push(...page.items.map((row) => row.id))
            if (page.nextCursor === null) break
            cursor = page.nextCursor
          }
          const expected = (
            await db.sql<{ id: string }>(
              Object.assign(
                [`select ${idText} as id from hamur_precise t order by created_at ${direction}, id ${direction}`],
                { raw: [] },
              ) as never,
            )
          ).map((row) => row.id)
          expect(seen).toEqual(expected)
          expect(new Set(seen).size).toBe(12)
        }
        await db.exec("drop table if exists hamur_precise")
      },
    )

    test.skipIf(dialect !== "postgres")(
      "a cursor whose value is of another kind than its column is the 400 issue",
      async () => {
        for (const [column, value] of [
          ["id", "one"],
          ["id", true],
          ["title", 1],
        ] as const) {
          const { where } = cursorQuery({ cursor: encode([value]), limit: 5 }, { orderBy: [[column, "asc"]] })
          expect(await failure(db.sql`select id from hamur_pages where ${where}`), column).toMatchObject(rejected)
        }
      },
    )

    test("a qualified column reads its row by the last segment", async () => {
      const query = cursorQuery<{ id: number }>({ limit: 3 }, { orderBy: [["p.id", "desc"]] })
      const rows = await db.sql<{
        id: number
      }>`select p.id from hamur_pages p where ${query.where} order by ${query.orderBy} limit ${query.limit}`
      const page = query.page(rows)
      expect(page.items.map((row) => row.id)).toEqual([ROWS, ROWS - 1, ROWS - 2])
      const next = cursorQuery<{ id: number }>({ cursor: page.nextCursor!, limit: 3 }, { orderBy: [["p.id", "desc"]] })
      const more = await db.sql<{
        id: number
      }>`select p.id from hamur_pages p where ${next.where} order by ${next.orderBy} limit ${next.limit}`
      expect(next.page(more).items.map((row) => row.id)).toEqual([ROWS - 3, ROWS - 4, ROWS - 5])
    })
  })
}

walkSuite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
walkSuite(
  "bun-sql (postgres)",
  "postgres",
  () => openBunSql({ name: "default", dialect: "postgres", url: postgres }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)

const mysql = process.env.HAMUR_TEST_MYSQL_URL
walkSuite(
  "bun-sql (mysql)",
  "mysql",
  () => openBunSql({ name: "default", dialect: "mysql", url: mysql }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)
