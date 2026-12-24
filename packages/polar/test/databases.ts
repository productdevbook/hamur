import { afterAll, beforeAll, describe } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { ownDatabase } from "../../../tests/utils/own-database.ts"
import openBunSql from "../../db/src/connectors/bun-sql.ts"
import openBunSqlite from "../../db/src/connectors/bun-sqlite.ts"
import { fakeD1 } from "../../db/src/connectors/d1-fake.ts"
import openD1 from "../../db/src/connectors/d1.ts"
import type { Connector } from "../../db/src/runtime/connector.ts"
import { createDatabase } from "../../db/src/runtime/database.ts"
import type { Database, Dialect } from "../../db/src/types.ts"
import { MIGRATIONS_DIR } from "../src/build/migrations.ts"

/** The SQL of every migration of the module for `dialect`, in order. */
export async function tablesOf(dialect: Dialect): Promise<string> {
  const dir = join(MIGRATIONS_DIR, dialect)
  const files = (await readdir(dir)).sort()
  return (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
}

/** Runs the tests of `suite` on each database the module supports, with its tables made; `name` names the databases on the servers. */
export function onEachDatabase(name: string, suite: (db: () => Database) => void): void {
  const run = (label: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) =>
    describe.skipIf(skip !== undefined)(`${label}${skip ? ` (skipped: ${skip})` : ""}`, () => {
      let db: Database
      beforeAll(async () => {
        db = createDatabase("default", dialect, open)
        await db.exec(await tablesOf(dialect))
      })
      afterAll(() => db.close())
      suite(() => db)
    })

  run("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))
  run("d1 (fake env.DB over bun:sqlite)", "sqlite", () =>
    openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() })),
  )
  const postgres = process.env.HAMUR_TEST_POSTGRES_URL
  const postgresDatabase = ownDatabase(postgres, name)
  run(
    "bun-sql (postgres)",
    "postgres",
    async () => openBunSql({ name: "default", dialect: "postgres", url: await postgresDatabase() }),
    postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
  )
  const mysql = process.env.HAMUR_TEST_MYSQL_URL
  const mysqlDatabase = ownDatabase(mysql, name)
  run(
    "bun-sql (mysql)",
    "mysql",
    async () => openBunSql({ name: "default", dialect: "mysql", url: await mysqlDatabase() }),
    mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
  )
}
