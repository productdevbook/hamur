import { afterAll, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Database as SQLite } from "bun:sqlite"
import { createDatabase } from "../runtime/database.ts"
import openBunSqlite from "./bun-sqlite.ts"
import { connectorSuite } from "./suite.ts"

connectorSuite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))

const dir = await mkdtemp(join(tmpdir(), "hamur-db-"))
afterAll(() => rm(dir, { recursive: true, force: true }))

test("a write waits while another process holds the file's write lock, instead of failing", async () => {
  const path = join(dir, "shared.sqlite")
  const db = createDatabase("default", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path }))
  await db.exec("create table t (v text)")
  const holder = Bun.spawn(
    [
      process.execPath,
      "-e",
      `const { Database } = require("bun:sqlite");
const db = new Database(${JSON.stringify(path)});
db.run("BEGIN IMMEDIATE");
db.run("insert into t (v) values ('other')");
console.log("locked");
Bun.sleepSync(300);
db.run("COMMIT");
db.close();`,
    ],
    { stdout: "pipe", stderr: "inherit" },
  )
  try {
    const reader = holder.stdout.getReader()
    let text = ""
    while (!text.includes("locked")) {
      const { value, done } = await reader.read()
      if (done) break
      text += new TextDecoder().decode(value)
    }
    expect(text).toContain("locked")
    expect((await db.run`insert into t (v) values (${"mine"})`).changes).toBe(1)
    expect(await db.sql`select v from t order by rowid`).toEqual([{ v: "other" }, { v: "mine" }])
  } finally {
    holder.kill()
    await holder.exited
    await db.close()
  }
})

test("a file path gets its directory created, runs in WAL, and its rows outlive the connection", async () => {
  const path = join(dir, "nested/app.sqlite")
  const db = createDatabase("default", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path }))
  await db.exec("create table t (v text)")
  await db.run`insert into t (v) values (${"kept"})`
  expect(await db.first`pragma journal_mode`).toEqual({ journal_mode: "wal" })
  await db.close()
  expect(existsSync(path)).toBe(true)
  const raw = new SQLite(path, { readonly: true })
  expect(raw.query("select v from t").all()).toEqual([{ v: "kept" }])
  raw.close()
})
