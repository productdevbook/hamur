import { expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { defineTask, runTask } from "hamur/server"
import { createAppHandler } from "../../../hamur/src/runtime/handler.ts"
import { createDatabase } from "../runtime/database.ts"
import openD1, { sqliteStatements } from "./d1.ts"
import { fakeD1 } from "./d1-fake.ts"
import { connectorSuite } from "./suite.ts"

const open = (env: Record<string, unknown>) =>
  openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => env)

connectorSuite("d1 (fake env.DB over bun:sqlite)", "sqlite", () => open({ DB: fakeD1() }), { transactions: false })

test("batch is one call of D1's batch, and statements take no process lock", async () => {
  const fake = fakeD1()
  let batches = 0
  let prepared = 0
  const DB = {
    ...fake,
    prepare: (text: string) => (prepared++, fake.prepare(text)),
    batch: (statements: Parameters<typeof fake.batch>[0]) => (batches++, fake.batch(statements)),
  }
  const db = createDatabase("default", "sqlite", () => open({ DB }))
  await db.exec("create table t (v text)")
  ;[batches, prepared] = [0, 0]
  const [inserted, rows, first] = await db.batch([
    db.run`insert into t (v) values (${"a"})`,
    db.sql`select v from t`,
    db.first`select v from t`,
  ])
  expect([batches, prepared]).toEqual([1, 3])
  expect(inserted).toEqual({ changes: 1, lastInsertId: 1 })
  expect(rows).toEqual([{ v: "a" }])
  expect(first).toEqual({ v: "a" })

  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  const slow = {
    ...fake,
    prepare(text: string) {
      const statement = fake.prepare(text)
      const all = statement.all.bind(statement)
      statement.all = async () => (await gate, all())
      return statement
    },
  }
  const waiting = createDatabase("waiting", "sqlite", () => open({ DB: slow }))
  await waiting.exec("create table if not exists t (v text)")
  const held = Promise.resolve(waiting.sql`select 1`)
  expect(await waiting.run`insert into t (v) values (${"b"})`).toMatchObject({ changes: 1 })
  release()
  await held
})

test("the fake refuses a LIKE or GLOB pattern over 50 bytes, as D1 does", async () => {
  const db = createDatabase("default", "sqlite", () => open({ DB: fakeD1() }))
  await db.exec("create table t (v text)")
  const [fits, long] = ["a".repeat(50), "é".repeat(26)]
  expect(await db.sql`select v from t where v <> ${long} and v like ${fits} escape '!'`).toEqual([])
  for (const query of [
    db.sql`select v from t where v = ${"b"} and v like ${long}`,
    db.sql`select v from t where v glob ${long}`,
    db.sql`select v from t where v like '%aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa%'`,
  ])
    await expect(Promise.resolve(query)).rejects.toThrow("LIKE or GLOB pattern too complex")
})

test("the fake finds the pattern past comments, parentheses and numbered parameters, and in exec", async () => {
  const d1 = fakeD1()
  const [fits, long] = ["a".repeat(50), "a".repeat(51)]
  const run = async (text: string, ...values: string[]) =>
    d1
      .prepare(text)
      .bind(...values)
      .all()
      .then(
        () => "ran",
        () => "refused",
      )
  expect(await run(`select 1 /* ? like '${long}' */ where 'x' like ?`, fits)).toBe("ran")
  expect(await run("select 'x' like /* a pattern */ ?", long)).toBe("refused")
  expect(await run("select 'x' like -- a pattern\n ?", long)).toBe("refused")
  expect(await run("select ?2, ?1, 'x' like ?", fits, long, fits)).toBe("ran")
  expect(await run("select ?2, ?1, 'x' like ?", fits, fits, long)).toBe("refused")
  expect(await run("select 'x' like ((?))", fits)).toBe("ran")
  expect(await run("select 'x' like ((?))", long)).toBe("refused")
  await expect(d1.exec(`select 'x' like '${long}'`)).rejects.toThrow(/^D1_EXEC_ERROR: .*pattern too complex/)
  d1.close()
})

test("a bigint binds as D1 takes it, and a blob reads back as a Uint8Array", async () => {
  const db = createDatabase("default", "sqlite", () => open({ DB: fakeD1() }))
  await db.exec("create table t (n integer, data blob)")
  await db.run`insert into t (n, data) values (${12n}, ${new Uint8Array([7, 8])})`
  await db.run`insert into t (n) values (${9007199254740993n})`
  const rows = await db.sql<{ n: number; data: Uint8Array | null }>`select n, data from t order by rowid`
  expect(rows[0]).toEqual({ n: 12, data: new Uint8Array([7, 8]) })
  expect(rows[0]!.data).toBeInstanceOf(Uint8Array)
  expect(await db.first`select typeof(n) as type from t where rowid = 2`).toEqual({ type: "integer" })
})

test("the fake's exec splits lines as D1's does, so db.exec sends statements, not lines; a trigger keeps its body", async () => {
  const DB = fakeD1()
  await expect(DB.exec("create table t (\n  v text\n)")).rejects.toThrow(
    "D1_EXEC_ERROR: Error in line 1: create table t (: incomplete input",
  )
  const db = createDatabase("default", "sqlite", () => open({ DB }))
  await db.exec(`create table t (
  v text
);
create table log (v text);
create trigger t_log after insert on t begin
  insert into log (v) values (new.v);
  insert into log (v) values ('[' || new.v || ']');
end;`)
  await db.run`insert into t (v) values (${"x"})`
  expect(await db.sql`select v from log order by rowid`).toEqual([{ v: "x" }, { v: "[x]" }])
  expect(sqliteStatements(`select 'a;b' as "c;d", [e;f] from x; -- tail ;\n/* ; */ select 2`)).toEqual([
    `select 'a;b' as "c;d", [e;f] from x`,
    "select 2",
  ])
})

test("a trigger whose statements end in a CASE keeps its body, and the statement after it is one of its own", async () => {
  const db = createDatabase("default", "sqlite", () => open({ DB: fakeD1() }))
  await db.exec(`create table t (n integer);
create table log (v text);
create trigger t_log after insert on t begin
  insert into log (v) select case when new.n > 0 then 'plus' else '; end' end;
  insert into log (v) select case new.n when 0 then 'zero' else 'other' end; -- ; end
END;
insert into t (n) values (0)`)
  expect(await db.sql`select v from log order by rowid`).toEqual([{ v: "; end" }, { v: "zero" }])
})

test("a missing binding or a runtime without cloudflare:workers is a clear error", async () => {
  await expect(open({})).rejects.toThrow(
    'The d1 connector found no D1 binding "DB" in env (db.connections.default.binding; declare it in d1_databases of the wrangler config)',
  )
  await expect(openD1({ name: "default", dialect: "sqlite", binding: "DB" })).rejects.toThrow(
    'db.connections.default uses the d1 binding "DB", which exists only in the deployed worker',
  )
})

test("inside a task on Bun (hamur task run --prod) a d1 connection fails naming the task and tasks.http", async () => {
  createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    asyncContext: () => new AsyncLocalStorage<never>(),
    writeLine: () => {},
    tasks: [{ name: "db:seed", load: async () => ({ default: defineTask({ run: () => db.sql`select 1` }) }) }],
  })
  const db = createDatabase("default", "sqlite", () => openD1({ name: "default", dialect: "sqlite", binding: "DB" }))
  await expect(runTask("db:seed")).rejects.toThrow(
    'db.connections.default uses the d1 binding "DB", which exists only in the deployed worker; run the task there through tasks.http (POST /_hamur/tasks/db:seed)',
  )
})
