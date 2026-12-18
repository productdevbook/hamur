import { afterAll, expect, mock, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

const dir = await mkdtemp(join(tmpdir(), "hamur-use-opened-"))

mock.module("#hamur/db/connections", () => ({
  connections: { default: { connector: "bun-sqlite", dialect: "sqlite", path: ":memory:" } },
  connectors: { "bun-sqlite": () => import("../connectors/bun-sqlite.ts") },
  clients: {},
  openable: {
    preset: "bun",
    presets: { "bun-sql": ["bun", "static"], "bun-sqlite": ["bun", "static"], "node-sqlite": ["node"] },
    connectors: { "bun-sqlite": () => import("../connectors/bun-sqlite.ts") },
  },
}))
mock.module("#hamur/db/migrations", () => ({ apply: false, migrations: {} }))
mock.module("#hamur/db/factories", () => ({ factories: {} }))
mock.module("#hamur/db/queue", () => ({ queue: undefined }))

const { openDatabase, useDatabase } = await import("./index.ts")
const { databases, opened } = await import("./databases.ts")

afterAll(async () => {
  await Promise.all([databases.close(), opened.close()])
  await rm(dir, { recursive: true, force: true })
})

test("useDatabase finds a database openDatabase opened, by its name", async () => {
  const db = openDatabase("tenant_a", { connector: "bun-sqlite", path: join(dir, "tenant_a.sqlite") })
  expect(useDatabase("tenant_a")).toBe(db)
  await useDatabase("tenant_a").exec("create table notes (title text)")
  await db.run`insert into notes (title) values (${"a"})`
  expect(await useDatabase("tenant_a").sql`select title from notes`).toEqual([{ title: "a" }])
  expect(useDatabase().name).toBe("default")
  expect(() => useDatabase("tenant_b")).toThrow(
    'No database "tenant_b": set db.connections.tenant_b in hamur.config.ts',
  )
})

test("openDatabase refuses a name of db.connections", () => {
  expect(() => openDatabase("default", { connector: "bun-sqlite", path: join(dir, "default.sqlite") })).toThrow(
    'Database "default" is set in db.connections; openDatabase opens a name the config does not use',
  )
})
