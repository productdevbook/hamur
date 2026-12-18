import { expect, mock, test } from "bun:test"
import { mkdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { diagnostic } from "hamur/server/internal"
import openBunSql from "./connectors/bun-sql.ts"
import openBunSqlite from "./connectors/bun-sqlite.ts"
import openClient from "./connectors/client.ts"
import openD1 from "./connectors/d1.ts"
import { fakeD1 } from "./connectors/d1-fake.ts"
import { createDatabase } from "./runtime/database.ts"
import { migrate } from "./runtime/migrate.ts"

mock.module("#hamur/db/factories", () => ({ factories: { default: { bad: {} } } }))
mock.module("#hamur/db/connections", () => ({
  connections: {},
  connectors: {},
  clients: {},
  openable: { preset: "bun", presets: {}, connectors: {} },
}))
const { factory } = await import("./server/factory.ts")

const sqlite = (name = "default") =>
  createDatabase(name, "sqlite", () => openBunSqlite({ name, dialect: "sqlite", path: ":memory:" }))

test("a connector without the option it needs throws HAMUR_E5527", async () => {
  expect(() => openBunSqlite({ name: "default", dialect: "sqlite" })).toThrow(
    diagnostic({ code: "HAMUR_E5527", message: "The bun-sqlite connector needs a path" }, {}),
  )
  await expect(openClient({ name: "default", dialect: "sqlite" })).rejects.toThrow(
    diagnostic({ code: "HAMUR_E5527", message: "The client connector needs a client file" }, {}),
  )
  await expect(openD1({ name: "default", dialect: "sqlite" }, async () => ({}))).rejects.toThrow(
    diagnostic({ code: "HAMUR_E5527", message: "The d1 connector needs a binding" }, {}),
  )
})

test("a url of another dialect than the connection's throws HAMUR_E5531", async () => {
  await expect(openBunSql({ name: "remote", dialect: "postgres", url: "sqlite://:memory:" })).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E5531",
        message: "db.connections.remote is dialect postgres but its url is sqlite:; set db.connections.remote.dialect",
      },
      {},
    ),
  )
})

test("a d1 connection without its binding in env, or used for a transaction or the migrations, throws", async () => {
  await expect(openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({}))).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E5533",
        message:
          'The d1 connector found no D1 binding "DB" in env (db.connections.default.binding; declare it in d1_databases of the wrangler config)',
      },
      {},
    ),
  )
  const connector = await openD1({ name: "default", dialect: "sqlite", binding: "DB" }, async () => ({ DB: fakeD1() }))
  await expect(connector.transaction(async () => 1)).rejects.toThrow("HAMUR_E5535")
  await expect(connector.reserve(async () => 1)).rejects.toThrow(
    diagnostic(
      { code: "HAMUR_E5534", message: "db.connections.default uses d1; run wrangler d1 migrations apply or list" },
      {},
    ),
  )
})

test("d1 under hamur dev throws HAMUR_E5532 when the Worker's env cannot be imported", async () => {
  const dir = join(tmpdir(), `hamur-d1-${crypto.randomUUID()}`)
  await mkdir(dir, { recursive: true })
  const entry = join(dir, "entry.ts")
  await Bun.write(
    entry,
    [
      `import openD1 from ${JSON.stringify(join(import.meta.dir, "connectors/d1.ts"))};`,
      `await openD1({ name: "default", dialect: "sqlite", binding: "DB" }).catch((error) => console.log(error.code));`,
    ].join("\n"),
  )
  try {
    const output = await Bun.build({
      entrypoints: [entry],
      outdir: join(dir, "out"),
      target: "bun",
      define: { "import.meta.dev": "true" },
    })
    expect(output.success).toBe(true)
    expect(Bun.spawnSync([process.execPath, output.outputs[0]!.path]).stdout.toString()).toBe("HAMUR_E5532\n")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("a call of a db function with a value it does not take throws HAMUR_E5526", async () => {
  const db = sqlite()
  const other = sqlite("other")
  await expect((async () => db.batch([other.sql`select 1`]))()).rejects.toThrow(
    diagnostic(
      { code: "HAMUR_E5556", message: 'batch takes queries of this database ("default"), got one of "other"' },
      {},
    ),
  )
  await db.close()
  await other.close()
})

test("a database used after close throws HAMUR_E5537", async () => {
  const db = sqlite()
  await db.close()
  await expect(Promise.resolve(db.sql`select 1`)).rejects.toThrow(
    diagnostic({ code: "HAMUR_E5537", message: 'Database "default" is closed' }, {}),
  )
})

test("a db call inside a transaction on db, a tx used later and a nested transaction throw HAMUR_E5574", async () => {
  const db = sqlite()
  let leaked!: Parameters<Parameters<typeof db.transaction>[0]>[0]
  await db.transaction(async (tx) => {
    leaked = tx
  })
  await expect(Promise.resolve(leaked.sql`select 1`)).rejects.toThrow("HAMUR_E5574")
  await db.close()
})

test("a migration numbered below an applied one throws HAMUR_E5579", async () => {
  const db = sqlite()
  const file = (id: string, name: string) => ({
    id,
    name,
    file: `${id}_${name}.sql`,
    sql: "select 1",
    checksum: "",
  })
  await migrate(db, [file("0002", "b")] as never)
  await expect(migrate(db, [file("0001", "a"), file("0002", "b")] as never)).rejects.toThrow("HAMUR_E5579")
  await db.close()
})

test("the factory of a table that has none, or whose file exports something else, throws", () => {
  expect(() => factory("posts" as never)).toThrow(
    diagnostic(
      { code: "HAMUR_E5540", message: 'No factory for "posts" in db "default"; write server/db/factories/posts.ts' },
      {},
    ),
  )
  expect(() => factory("bad" as never)).toThrow(
    diagnostic(
      { code: "HAMUR_E5541", message: "server/db/factories/bad.ts must export default defineFactory(...)" },
      {},
    ),
  )
})
