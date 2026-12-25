import { AsyncLocalStorage } from "node:async_hooks"
import { expect, mock, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import type { HamurServer } from "hamur/server"
import { createHooks } from "../../../hamur/src/hooks/index.ts"
import type { ServerHooks } from "../../../hamur/src/server/plugin.ts"
import { runTask, setTasks, startTask } from "../../../hamur/src/server/task.ts"
import { checksumOf, type Migration } from "../runtime/migrate.ts"

async function migration(file: string, sql: string): Promise<Migration> {
  const [, id, name] = /^(\d+)_(.+)\.sql$/.exec(file)!
  return { id: id!, name: name!, file, sql, checksum: await checksumOf(sql) }
}

const INIT = await migration("0001_init.sql", "create table todos (id integer primary key, title text not null);")
const bundled: Record<string, Migration[]> = { default: [INIT], other: [] }

mock.module("#hamur/db/connections", () => ({
  connections: {
    default: { connector: "bun-sqlite", dialect: "sqlite", path: ":memory:" },
    other: { connector: "bun-sqlite", dialect: "sqlite", path: ":memory:" },
  },
  connectors: { "bun-sqlite": () => import("../connectors/bun-sqlite.ts") },
  clients: {},
  openable: { preset: "bun", presets: {}, connectors: {} },
}))
mock.module("#hamur/db/migrations", () => ({ apply: true, migrations: bundled }))
mock.module("#hamur/db/factories", () => ({ factories: {} }))
mock.module("#hamur/db/queue", () => ({ queue: undefined }))

const hooks = createHooks<ServerHooks>()
setTasks([{ name: "db:migrate", load: () => import("./task.ts") }], { hooks, context: new AsyncLocalStorage() })

test('runTask("db:migrate") applies the pending files of every connection and resolves to them; a call while it runs joins it', async () => {
  const [first, joined] = await Promise.all([runTask("db:migrate"), runTask("db:migrate")])
  expect(first).toEqual({ default: ["0001_init.sql"], other: [] })
  expect(joined).toBe(first)
  expect(await runTask("db:migrate")).toEqual({ default: [], other: [] })
  expect(await runTask("db:migrate", { connection: "other" })).toEqual({ other: [] })
})

test("a failing db:migrate reaches task:error; a bad payload or connection is refused", async () => {
  bundled.other!.push(await migration("0001_bad.sql", "this is not sql;"))
  const errors: string[] = []
  const off = hooks.hook(
    "task:error",
    (error, info) => void errors.push(`${info.name} ${info.trigger}: ${(error as Error).message}`),
  )
  try {
    await startTask("db:migrate", { connection: "other" }, { trigger: "start" })
    expect(errors).toEqual([
      `db:migrate start: ${diagnostic({ code: "HAMUR_E5539", message: 'Migration 0001_bad.sql failed: near "this": syntax error' }, {})}`,
    ])
  } finally {
    off()
    bundled.other!.pop()
  }
  await expect(runTask("db:migrate", { connection: "analytics" })).rejects.toThrow(
    diagnostic(
      { code: "HAMUR_E5529", message: 'No database "analytics": set db.connections.analytics in hamur.config.ts' },
      {},
    ),
  )
  await expect(runTask("db:migrate", "default" as never)).rejects.toThrow(
    diagnostic({ code: "HAMUR_E5571", message: 'db:migrate takes { connection?: string } (got "default")' }, {}),
  )
})

const DEV = "http://localhost:3000/_hamur/devtools/api/db"
const JSON_TYPE: Record<string, string> = { "content-type": "application/json" }

async function answered(response: Response | Promise<Response>): Promise<[number, unknown]> {
  const done = await response
  return [done.status, await done.json()]
}

test("only the dev door exports the devtools routes, so a build has none", async () => {
  expect(Object.keys(await import("./door.ts"))).toEqual(["default"])
  expect(Object.keys(await import("./door-dev.ts")).sort()).toEqual([
    "default",
    "devtoolsDbMigrations",
    "devtoolsDbQuery",
    "devtoolsDbRows",
    "devtoolsDbTables",
  ])
})

test("api/db/tables lists the connection's tables and every connection; api/db/rows answers 50 rows a page", async () => {
  const { answerRows, answerTables } = await import("./devtools.ts")
  const { useDatabase } = await import("./index.ts")
  await useDatabase().exec(
    "with recursive n(i) as (select 1 union all select i + 1 from n where i < 120) insert into todos (title) select 'todo ' || i from n",
  )
  const [status, tables] = await answered(answerTables(new Request(`${DEV}/tables`)))
  expect(status).toBe(200)
  expect(tables).toEqual({
    connection: "default",
    connections: ["default", "other"],
    dialect: "sqlite",
    tables: ["_hamur_migrations", "todos"],
  })

  const first = (await (await answerRows(new Request(`${DEV}/rows?table=todos`))).json()) as {
    total: number
    pageSize: number
    columns: string[]
    rows: Array<{ title: string }>
  }
  expect([first.total, first.pageSize, first.columns, first.rows.length, first.rows[0]!.title]).toEqual([
    120,
    50,
    ["id", "title"],
    50,
    "todo 1",
  ])
  const last = (await (await answerRows(new Request(`${DEV}/rows?table=todos&page=3`))).json()) as {
    page: number
    rows: Array<{ title: string }>
  }
  expect([last.page, last.rows.length, last.rows.at(-1)!.title]).toEqual([3, 20, "todo 120"])

  expect(
    await answered(answerRows(new Request(`${DEV}/rows?table=${encodeURIComponent("todos; drop table todos")}`))),
  ).toEqual([404, { error: 'No table "todos; drop table todos" in database "default"' }])
  expect(await answered(answerRows(new Request(`${DEV}/rows?table=todos&page=0`)))).toEqual([
    400,
    { error: 'page must be a whole number from 1 (got "0")' },
  ])
  expect(await answered(answerTables(new Request(`${DEV}/tables?connection=analytics`)))).toEqual([
    404,
    { error: 'No database "analytics": set db.connections.analytics in hamur.config.ts' },
  ])
  expect((await answerTables(new Request(`${DEV}/tables`, { method: "POST" }))).status).toBe(405)
})

test("api/db/query runs one statement, caps the rows at 500 and refuses a second statement", async () => {
  const { answerQuery } = await import("./devtools.ts")
  const query = (body: unknown, connection?: string) =>
    answerQuery(
      new Request(`${DEV}/query`, {
        method: "POST",
        headers: JSON_TYPE,
        body: JSON.stringify(connection === undefined ? body : { ...(body as object), connection }),
      }),
    )
  const [status, count] = await answered(query({ sql: "select count(*) as n from todos -- every row" }))
  expect(status).toBe(200)
  expect(count).toMatchObject({ columns: ["n"], rows: [{ n: 120 }], truncated: false })
  const many = (await (
    await query({
      sql: "with recursive n(i) as (select 1 union all select i + 1 from n where i < 600) select i from n",
    })
  ).json()) as { rows: unknown[]; truncated: boolean }
  expect([many.rows.length, many.truncated]).toEqual([500, true])
  expect(await answered(query({ sql: "select 1; drop table todos;" }))).toEqual([
    400,
    { error: "The SQL box runs one statement at a time (got 2)" },
  ])
  expect(await answered(query({ sql: " -- nothing\n" }))).toEqual([400, { error: "The SQL box holds no statement" }])
  expect(await answered(query({ sql: 42 }))).toEqual([
    400,
    { error: "The body must be { sql: string, connection?: string }" },
  ])
  expect(await answered(query({ sql: "selec 1" }))).toEqual([400, { error: 'near "selec": syntax error' }])
  expect(await answered(query({ sql: "select 1" }, "analytics"))).toEqual([
    404,
    { error: 'No database "analytics": set db.connections.analytics in hamur.config.ts' },
  ])
  expect(await answered(answerQuery(new Request(`${DEV}/query`, { method: "POST", body: "select 1" })))).toEqual([
    400,
    { error: "The body must be JSON" },
  ])
  const [, tables] = await answered((await import("./devtools.ts")).answerTables(new Request(`${DEV}/tables`)))
  expect((tables as { tables: string[] }).tables).toContain("todos")
  await query({ sql: "with one(i) as (select 1) insert into todos (title) select 'once' from one" })
  expect(await answered(query({ sql: "select count(*) as n from todos where title = 'once'" }))).toMatchObject([
    200,
    { rows: [{ n: 1 }] },
  ])
  await query({ sql: "delete from todos" })
})

test("a read runs wrapped in a limit of 501 rows, so the database stops at the cap; another statement runs as typed", async () => {
  const { capped } = await import("./devtools.ts")
  const seen: string[] = []
  const db = {
    sql: (strings: TemplateStringsArray) => (seen.push(strings[0]!), Promise.resolve([])),
  } as unknown as Parameters<typeof capped>[0]
  await capped(db, "select * from todos order by id")
  await capped(db, "  WITH x AS (select 1) select * from x")
  await capped(db, "delete from todos")
  expect(seen).toEqual([
    "select * from (select * from todos order by id) as hamur_devtools_query limit 501",
    "select * from (  WITH x AS (select 1) select * from x) as hamur_devtools_query limit 501",
    "delete from todos",
  ])
})

test("a percent-encoded path the router decoded to an api/db route is not answered", async () => {
  const { answerMigrations, answerQuery, answerRows, answerTables } = await import("./devtools.ts")
  const encoded = "http://localhost:3000/_hamur/devtool%73/api/db"
  expect((await answerTables(new Request(`${encoded}/tables`))).status).toBe(404)
  expect((await answerRows(new Request(`${encoded}/rows?table=todos`))).status).toBe(404)
  expect((await answerMigrations(new Request(`${encoded}/migrations`))).status).toBe(404)
  const query = await answerQuery(
    new Request("http://localhost:3000/%5Fhamur/devtools/api/db/query", {
      method: "POST",
      headers: JSON_TYPE,
      body: JSON.stringify({ sql: "delete from todos" }),
    }),
  )
  expect([query.status, await query.json()]).toEqual([404, { error: 'No devtools data route "db/query"' }])
})

test("api/db/migrations answers each migration's state", async () => {
  const { answerMigrations } = await import("./devtools.ts")
  const [status, states] = await answered(answerMigrations(new Request(`${DEV}/migrations`)))
  expect(status).toBe(200)
  expect(states).toEqual([{ id: "0001", name: "init", state: "applied", appliedAt: expect.any(String) }])
  expect(await answered(answerMigrations(new Request(`${DEV}/migrations?connection=other`)))).toEqual([200, []])
})

test("the door's plugin applies the migrations before the server answers, and closes every opened connection on close", async () => {
  bundled.default!.push(await migration("0002_more.sql", "insert into todos (title) values ('first');"))
  const { default: door } = await import("./door.ts")
  const { useDatabase } = await import("./index.ts")
  const closers: Record<string, () => unknown> = {}
  const logged: string[] = []
  const server = {
    hooks: { hook: (name: string, fn: () => unknown) => void (closers[name] = fn) },
    log: { info: (line: string) => logged.push(line), warn: (line: string) => logged.push(line) },
  }
  for (const plugin of door.plugins ?? []) await plugin(server as unknown as HamurServer)
  expect(logged).toEqual([expect.stringMatching(/^Applied 0002_more to "default" \(\d+ ms\)$/)])
  expect(await useDatabase().sql`select id, name from _hamur_migrations order by id`).toEqual([
    { id: "0001", name: "init" },
    { id: "0002", name: "more" },
  ])
  await closers.close!()
  await expect(Promise.resolve(useDatabase().sql`select 1`)).rejects.toThrow(
    diagnostic({ code: "HAMUR_E5537", message: 'Database "default" is closed' }, {}),
  )
})
