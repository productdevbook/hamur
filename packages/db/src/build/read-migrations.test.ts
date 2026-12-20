import { afterAll, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import { createOpenedDatabases } from "../runtime/opened.ts"
import { migrate, migrationStatus } from "../runtime/migrate.ts"
import { readMigrations } from "./migrations.ts"

const dir = await mkdtemp(join(tmpdir(), "hamur-read-migrations-"))
afterAll(() => rm(dir, { recursive: true, force: true }))

test("one directory's files come in number order under the namespace, and migrate an opened database once", async () => {
  await writeFile(join(dir, "0002_add.sql"), "insert into notes (title) values ('first');\n")
  await writeFile(join(dir, "0001_init.sql"), "create table notes (title text not null);\n")
  await writeFile(join(dir, "README.md"), "notes")
  const migrations = await readMigrations(dir, "notes")
  expect(migrations.map(({ id, namespace, name, file }) => [id, namespace, name, file])).toEqual([
    ["0001", "notes", "init", "0001_init.sql"],
    ["0002", "notes", "add", "0002_add.sql"],
  ])

  const databases = createOpenedDatabases(
    {
      preset: "bun",
      presets: { "bun-sql": ["bun"], "bun-sqlite": ["bun"], "node-sqlite": ["node"] },
      connectors: { "bun-sqlite": async () => ({ default: openBunSqlite }) },
    },
    () => undefined,
    () => false,
  )
  const db = databases.open("site", { connector: "bun-sqlite", path: join(dir, "site.sqlite") })
  expect((await migrationStatus(db, migrations)).map((state) => state.state)).toEqual(["pending", "pending"])
  expect((await migrate(db, migrations)).length).toBe(2)
  expect(await migrate(db, migrations)).toEqual([])
  expect(await db.sql`select title from notes`).toEqual([{ title: "first" }])
  await databases.close()
})
