import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test"
import { DiagnosticError, diagnostic } from "hamur/server/internal"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Database as SQLite } from "bun:sqlite"
import openBunSql from "../connectors/bun-sql.ts"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import type { Database, Dialect } from "../types.ts"
import type { Connector } from "./connector.ts"
import { createDatabase } from "./database.ts"
import { checksumOf, migrate, migrationStatus, mysqlStatements, type Migration } from "./migrate.ts"

const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-"))
afterAll(() => rm(dir, { recursive: true, force: true }))

async function migration(file: string, sql: string, namespace?: string): Promise<Migration> {
  const [, id, name] = /^(\d+)_(.+)\.sql$/.exec(file)!
  return {
    id: id!,
    ...(namespace === undefined ? {} : { namespace }),
    name: name!,
    file,
    sql,
    checksum: await checksumOf(sql),
  }
}

const INIT = "create table m_a (title varchar(64) not null);"
const ADD = "create table m_b (id integer primary key);\ninsert into m_b (id) values (1);"
const BROKEN = "create table m_b (id integer primary key);\nthis is not sql;"

/** Reads `stream` until `count` lines equal to `line` arrived. */
async function waitFor(stream: ReadableStream<Uint8Array>, line: string, count = 1): Promise<void> {
  const reader = stream.getReader()
  let text = ""
  while (text.split("\n").filter((each) => each === line).length < count) {
    const { value, done } = await reader.read()
    if (done) throw new Error(`stream ended before "${line}":\n${text}`)
    text += new TextDecoder().decode(value)
  }
  reader.releaseLock()
}

function migrationSuite(
  label: string,
  dialect: Dialect,
  open: () => Connector | Promise<Connector>,
  skip?: string,
): void {
  describe.skipIf(skip !== undefined)(`migrations on ${label}${skip ? ` (skipped: ${skip})` : ""}`, () => {
    const opened: Database[] = []
    const database = () => {
      const db = createDatabase("default", dialect, open)
      opened.push(db)
      return db
    }

    beforeEach(async () => {
      const db = database()
      for (const table of ["_hamur_migrations", "m_a", "m_b", "m_c"]) await db.exec(`drop table if exists ${table}`)
      await db.close()
    })
    // Bun.SQL opens its whole pool on the first query; a test's databases held to the end would outnumber the server's connections.
    afterEach(async () => {
      for (const db of opened.splice(0)) await db.close()
    })

    test("each file runs once, in order, recorded with its checksum; a second run applies nothing", async () => {
      const db = database()
      const list = [await migration("0001_init.sql", INIT), await migration("0002_add.sql", ADD)]
      const seen: string[] = []
      expect((await migrate(db, list, { applied: (m) => seen.push(m.file) })).map((m) => m.file)).toEqual([
        "0001_init.sql",
        "0002_add.sql",
      ])
      expect(seen).toEqual(["0001_init.sql", "0002_add.sql"])
      expect(await migrate(db, list)).toEqual([])
      const rows = await db.sql<{
        id: string
        name: string
        checksum: string
        applied_at: string
      }>`select id, name, checksum, applied_at from _hamur_migrations order by id`
      expect(rows.map(({ id, name, checksum }) => ({ id, name, checksum }))).toEqual(
        list.map(({ id, name, checksum }) => ({ id, name, checksum })),
      )
      expect(new Date(rows[0]!.applied_at).toISOString()).toBe(rows[0]!.applied_at)
      expect(await db.sql`select id from m_b`).toEqual([{ id: 1 }])
    })

    test("a file whose second statement fails stops the run with its name and the driver's message; the earlier files are kept", async () => {
      const db = database()
      const list = [
        await migration("0001_init.sql", INIT),
        await migration("0002_add.sql", BROKEN),
        await migration("0003_later.sql", "create table m_c (id integer);"),
      ]
      const error = await migrate(db, list).then(
        () => undefined,
        (failure: Error) => failure,
      )
      const head = "Migration 0002_add.sql failed: "
      expect((error as DiagnosticError).code).toBe("HAMUR_E5539")
      expect((error as DiagnosticError).text).toStartWith(head)
      expect((error as DiagnosticError).text.length).toBeGreaterThan(head.length)
      if (dialect === "mysql")
        expect((error as DiagnosticError).text).toEndWith(
          " (mysql commits DDL one statement at a time; check the database)",
        )
      expect((await db.sql<{ id: string }>`select id from _hamur_migrations`).map((row) => row.id)).toEqual(["0001"])
      // MySQL commits each DDL statement, so the file's first statement stays; elsewhere the file's transaction rolled it back.
      if (dialect === "mysql") expect(await db.sql`select id from m_b`).toEqual([])
      else await expect(Promise.resolve(db.sql`select id from m_b`)).rejects.toThrow()
      await expect(Promise.resolve(db.sql`select id from m_c`)).rejects.toThrow()
      expect(await db.sql`select title from m_a`).toEqual([])
    })

    test("an applied file whose content changed fails before anything runs; CRLF and a BOM alone are no change", async () => {
      const db = database()
      await migrate(db, [await migration("0001_init.sql", INIT)])
      expect(await migrate(db, [await migration("0001_init.sql", `﻿${INIT.replace(/\n/g, "\r\n")}`)])).toEqual([])
      const changed = [await migration("0001_init.sql", `${INIT}\n-- edited`), await migration("0002_add.sql", ADD)]
      await expect(migrate(db, changed)).rejects.toThrow("Migration 0001_init.sql changed after it was applied")
      expect((await db.sql<{ id: string }>`select id from _hamur_migrations`).map((row) => row.id)).toEqual(["0001"])
    })

    test("a renamed applied file never runs again: re-padded it is the same number, renumbered it fails naming both", async () => {
      const db = database()
      await migrate(db, [await migration("0001_init.sql", INIT), await migration("0002_add.sql", ADD)])
      const warnings: string[] = []
      expect(
        await migrate(db, [await migration("00001_init.sql", INIT), await migration("0002_add.sql", ADD)], {
          warn: (line) => warnings.push(line),
        }),
      ).toEqual([])
      expect(warnings).toEqual([])
      await expect(
        migrate(db, [await migration("0001_init.sql", INIT), await migration("0003_add.sql", ADD)]),
      ).rejects.toThrow(
        diagnostic(
          {
            code: "HAMUR_E5538",
            message: "Migration 0003_add.sql was applied as 0002_add.sql; give it its old name back",
          },
          {},
        ),
      )
      expect(await db.sql`select id from m_b`).toEqual([{ id: 1 }])
    })

    test("a pending file numbered below the highest applied one fails naming both", async () => {
      const db = database()
      await migrate(db, [await migration("0001_init.sql", INIT), await migration("0003_add.sql", ADD)])
      const list = [
        await migration("0001_init.sql", INIT),
        await migration("0002_mid.sql", "create table m_c (id integer);"),
        await migration("0003_add.sql", ADD),
      ]
      await expect(migrate(db, list)).rejects.toThrow(
        "Migration 0002_mid.sql is numbered below 0003_add.sql, which is already applied; renumber it after 0003",
      )
      await expect(Promise.resolve(db.sql`select id from m_c`)).rejects.toThrow()
    })

    test("a module's file and the app's of one number both apply, each module's numbers kept apart in the table", async () => {
      const db = database()
      const list = [
        await migration("0001_tenants.sql", "create table m_b (id integer primary key);", "cms"),
        await migration("0001_init.sql", INIT),
        await migration("0002_add.sql", "insert into m_b (id) values (1);"),
      ]
      expect((await migrate(db, list)).map((m) => m.file)).toEqual([
        "0001_tenants.sql",
        "0001_init.sql",
        "0002_add.sql",
      ])
      expect((await db.sql<{ id: string }>`select id from _hamur_migrations order by id`).map((row) => row.id)).toEqual(
        ["0001", "0002", "cms:0001"],
      )
      expect(await migrate(db, list)).toEqual([])
      const states = await migrationStatus(db, list)
      expect(states.map((state) => [state.namespace, state.id, state.state])).toEqual([
        ["cms", "0001", "applied"],
        [undefined, "0001", "applied"],
        [undefined, "0002", "applied"],
      ])
    })

    test("a module's pending file below its own highest applied one fails; below the app's it does not", async () => {
      const db = database()
      await migrate(db, [
        await migration("0001_init.sql", INIT),
        await migration("0003_add.sql", ADD),
        await migration("0001_tenants.sql", "-- tenants\n", "cms"),
      ])
      const second = await migration("0002_media.sql", "create table m_c (id integer);", "cms")
      expect(
        (await migrate(db, [await migration("0002_x.sql", "-- x\n", "other"), second])).map((m) => m.file),
      ).toEqual(["0002_x.sql", "0002_media.sql"])
      await migrate(db, [await migration("0005_late.sql", "-- late\n", "cms")])
      await expect(migrate(db, [await migration("0004_mid.sql", "-- mid\n", "cms")])).rejects.toThrow(
        "Migration 0004_mid.sql is numbered below 0005_late.sql, which is already applied; renumber it after 0005",
      )
    })

    test("status lists applied, pending, changed and missing files; an applied id without a file is a warning, not a failure", async () => {
      const db = database()
      await migrate(db, [await migration("0001_init.sql", INIT), await migration("0002_add.sql", ADD)])
      const later = [
        await migration("0002_add.sql", `${ADD}\n-- edited`),
        await migration("0003_more.sql", "-- more\n"),
      ]
      const states = await migrationStatus(db, later)
      expect(states.map((state) => [`${state.id}_${state.name}`, state.state])).toEqual([
        ["0001_init", "missing file"],
        ["0002_add", "changed"],
        ["0003_more", "pending"],
      ])
      const warnings: string[] = []
      expect((await migrate(db, [later[1]!], { warn: (line) => warnings.push(line) })).map((m) => m.file)).toEqual([
        "0003_more.sql",
      ])
      expect(warnings).toEqual([
        'Migration 0001_init.sql is applied on "default" but its file is missing',
        'Migration 0002_add.sql is applied on "default" but its file is missing',
      ])
      const applied = await migrationStatus(db, [later[1]!])
      expect(applied.at(-1)).toMatchObject({ id: "0003", name: "more", state: "applied" })
    })

    // bun:sqlite waits for a lock synchronously, so two SQLite connections of one thread would block each other; processes test it below.
    test.skipIf(dialect === "sqlite")("two instances started at once apply each file once", async () => {
      const list = await Promise.all(
        Array.from({ length: 12 }, (_, i) =>
          migration(
            `${String(i + 1).padStart(4, "0")}_step.sql`,
            i === 0 ? INIT : `insert into m_a (title) values ('${i}');`,
          ),
        ),
      )
      const [a, b] = await Promise.all([migrate(database(), list), migrate(database(), list)])
      expect(a.length + b.length).toBe(12)
      const db = database()
      expect((await db.sql`select title from m_a`).length).toBe(11)
      expect((await db.sql`select id from _hamur_migrations`).length).toBe(12)
    })
  })
}

const file = (name: string) => join(dir, `${name}.sqlite`)
let fileCount = 0
let current = ""
beforeEach(() => void (current = file(`db${++fileCount}`)))

migrationSuite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: current }))
migrationSuite("bun-sql (sqlite://)", "sqlite", () =>
  openBunSql({ name: "default", dialect: "sqlite", url: `sqlite://${current}` }),
)

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
migrationSuite(
  "bun-sql (postgres)",
  "postgres",
  () => openBunSql({ name: "default", dialect: "postgres", url: postgres }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)
const mysql = process.env.HAMUR_TEST_MYSQL_URL
migrationSuite(
  "bun-sql (mysql)",
  "mysql",
  () => openBunSql({ name: "default", dialect: "mysql", url: mysql }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)

test("checksums ignore a UTF-8 BOM and CRLF", async () => {
  expect(await checksumOf("﻿a;\r\nb;")).toBe(await checksumOf("a;\nb;"))
})

test("mysql statements split at ; outside quotes, backticks and comments, comments dropped", () => {
  expect(
    mysqlStatements(
      "-- head; note\ncreate table `a;b` (v text default 'x;''y');\n# hash; note\ninsert into t values (\"q;\\\"r\"); /* c; */ select 1;\n\n-- tail",
    ),
  ).toEqual(["create table `a;b` (v text default 'x;''y')", 'insert into t values ("q;\\"r")', "select 1"])
  expect(mysqlStatements("-- only a comment\n")).toEqual([])
  expect(
    mysqlStatements(
      "/*!40101 SET NAMES utf8mb4 */;\ncreate table p (id int) /*!50100 PARTITION BY HASH (id) */;\nselect /*+ MAX_EXECUTION_TIME(1000) */ 1;",
    ),
  ).toEqual([
    "/*!40101 SET NAMES utf8mb4 */",
    "create table p (id int) /*!50100 PARTITION BY HASH (id) */",
    "select /*+ MAX_EXECUTION_TIME(1000) */ 1",
  ])
})

test("sqlite: a failing file names the driver's error exactly", async () => {
  const db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await expect(migrate(db, [await migration("0002_add.sql", BROKEN)])).rejects.toThrow(
    'Migration 0002_add.sql failed: near "this": syntax error',
  )
  await db.close()
})

test("sqlite: a file of comments only is recorded without running", async () => {
  const db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  expect((await migrate(db, [await migration("0001_empty.sql", "-- empty\n/* nothing */\n")])).length).toBe(1)
  expect(await db.sql`select id from _hamur_migrations`).toEqual([{ id: "0001" }])
  await db.close()
})

test("a lock release that fails after a failed file keeps the file's error and logs the release's", async () => {
  const db = createDatabase("default", "sqlite", () => {
    const connector = openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" })
    const reserve = connector.reserve
    connector.reserve = (fn) =>
      reserve((session) =>
        fn({
          ...session,
          exec: (text) =>
            text === "PRAGMA busy_timeout = 5000" ? Promise.reject(new Error("connection lost")) : session.exec(text),
        }),
      )
    return connector
  })
  const warnings: string[] = []
  await expect(
    migrate(db, [await migration("0001_add.sql", BROKEN)], { warn: (line) => warnings.push(line) }),
  ).rejects.toThrow('Migration 0001_add.sql failed: near "this": syntax error')
  expect(warnings).toEqual(['Releasing the migration lock of "default" failed: connection lost'])
  await db.close()
})

test("sqlite: a run waits for another process's write lock, and fails naming the connection when it is not freed in time", async () => {
  const path = file("locked")
  const db = createDatabase("default", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path }))
  await db.exec("create table other (v text)")
  const holder = Bun.spawn(
    [
      process.execPath,
      "-e",
      `const { Database } = require("bun:sqlite");
const db = new Database(${JSON.stringify(path)});
db.run("BEGIN IMMEDIATE");
db.run("insert into other (v) values ('held')");
console.log("locked");
await Bun.stdin.text();
db.run("COMMIT");
db.close();`,
    ],
    { stdin: "pipe", stdout: "pipe", stderr: "inherit" },
  )
  try {
    await waitFor(holder.stdout, "locked")
    await expect(migrate(db, [await migration("0001_init.sql", INIT)], { lockTimeout: 1000 })).rejects.toThrow(
      `Migrations of "default" waited 1 s for another instance's lock`,
    )
    await holder.stdin.end()
    expect((await migrate(db, [await migration("0001_init.sql", INIT)], { lockTimeout: 30_000 })).length).toBe(1)
    expect(await db.sql`select v from other`).toEqual([{ v: "held" }])
    expect(await db.first`pragma busy_timeout`).toEqual({ timeout: 5000 })
  } finally {
    holder.kill()
    await holder.exited
    await db.close()
  }
})

test("sqlite: two processes started at once on one file apply each file once", async () => {
  const path = file("processes")
  const script = join(dir, "run.ts")
  await Bun.write(
    script,
    `import openBunSqlite from ${JSON.stringify(join(import.meta.dir, "../connectors/bun-sqlite.ts"))};
import { createDatabase } from ${JSON.stringify(join(import.meta.dir, "database.ts"))};
import { checksumOf, migrate } from ${JSON.stringify(join(import.meta.dir, "migrate.ts"))};
const list = [];
for (let i = 1; i <= 30; i++) {
  const sql = i === 1 ? "create table hits (n integer not null);" : "insert into hits (n) values (" + i + ");";
  list.push({ id: String(i).padStart(4, "0"), name: "step", file: String(i).padStart(4, "0") + "_step.sql", sql, checksum: await checksumOf(sql) });
}
const db = createDatabase("default", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ${JSON.stringify(path)} }));
await db.first\`select 1\`;
console.log("ready");
await Bun.stdin.text();
console.log((await migrate(db, list)).length);
await db.close();
`,
  )
  const children = [0, 1].map(() =>
    Bun.spawn([process.execPath, script], { stdin: "pipe", stdout: "pipe", stderr: "pipe" }),
  )
  try {
    const outputs = children.map((child) => {
      const [ready, rest] = child.stdout.tee()
      return { ready, rest }
    })
    await Promise.all(
      outputs.map(({ ready }, index) =>
        waitFor(ready, "ready").catch(async (error: Error) => {
          throw new Error(`${error.message}\nstderr: ${await new Response(children[index]!.stderr).text()}`)
        }),
      ),
    )
    await Promise.all(children.map((child) => child.stdin.end()))
    const done = await Promise.all(
      children.map(async (child, index) => ({
        code: await child.exited,
        out: await new Response(outputs[index]!.rest).text(),
        err: await new Response(child.stderr).text(),
      })),
    )
    expect(done.map((child) => [child.code, child.err])).toEqual([
      [0, ""],
      [0, ""],
    ])
    expect(done.reduce((sum, child) => sum + Number(child.out.trim().split("\n").at(-1)), 0)).toBe(30)
    const check = new SQLite(path, { readonly: true })
    expect(check.query("select count(*) as n from hits").get()).toEqual({ n: 29 })
    expect(check.query("select count(*) as n from _hamur_migrations").get()).toEqual({ n: 30 })
    check.close()
  } finally {
    for (const child of children) child.kill()
  }
})
