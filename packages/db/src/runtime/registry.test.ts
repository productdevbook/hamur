import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import type { ConnectorOptions } from "./connector.ts"
import { createDatabases } from "./registry.ts"

function setup(env: Record<string, unknown> = {}) {
  const opened: ConnectorOptions[] = []
  let closed = 0
  const databases = createDatabases(
    {
      default: { connector: "bun-sqlite", dialect: "sqlite", path: ":memory:" },
      remote: { connector: "bun-sql", dialect: "sqlite", url: { "~env": "REMOTE_URL" } },
    },
    {
      "bun-sqlite": async () => ({
        default: (options) => {
          opened.push(options)
          const connector = openBunSqlite(options)
          return { ...connector, close: () => connector.close().then(() => void closed++) }
        },
      }),
      "bun-sql": async () => ({
        default: (options) => (opened.push(options), openBunSqlite({ ...options, path: ":memory:" })),
      }),
    },
    (name) => env[name],
  )
  return { databases, opened, closed: () => closed }
}

test("a name the config does not have throws", () => {
  const { databases } = setup()
  expect(() => databases.use("analytics")).toThrow(
    diagnostic(
      { code: "HAMUR_E5529", message: 'No database "analytics": set db.connections.analytics in hamur.config.ts' },
      {},
    ),
  )
})

test("one Database per name, its connector opened once at the first query", async () => {
  const { databases, opened } = setup()
  expect(databases.use()).toBe(databases.use("default"))
  expect(opened).toEqual([])
  await Promise.all([databases.use().sql`select 1`, databases.use().sql`select 2`])
  expect(opened).toEqual([{ name: "default", dialect: "sqlite", path: ":memory:" }])
})

test('a url from env("NAME") is read when the connection opens', async () => {
  const { databases, opened } = setup({ REMOTE_URL: "sqlite://:memory:" })
  await databases.use("remote").sql`select 1`
  expect(opened).toEqual([{ name: "remote", dialect: "sqlite", url: "sqlite://:memory:" }])
  const missing = setup()
  await expect(Promise.resolve(missing.databases.use("remote").sql`select 1`)).rejects.toThrow(
    diagnostic(
      { code: "HAMUR_E5528", message: 'db.connections.remote.url reads env "REMOTE_URL", which is not set' },
      {},
    ),
  )
})

test("close closes every opened connection", async () => {
  const { databases, closed } = setup()
  await databases.use().sql`select 1`
  await databases.close()
  expect(closed()).toBe(1)
  await expect(Promise.resolve(databases.use().sql`select 1`)).rejects.toThrow('Database "default" is closed')
})
