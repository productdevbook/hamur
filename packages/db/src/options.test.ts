import { expect, test } from "bun:test"
import { resolveOptions } from "./options.ts"
import { diagnostic } from "hamur/kit"

const fails = (input: unknown) => {
  try {
    resolveOptions(input as never)
  } catch (error) {
    return (error as Error).message
  }
  return ""
}

test("defaults: migrate dev, no connections", () => {
  expect(resolveOptions(undefined)).toEqual({ migrate: "dev", connections: {} })
})

test("each connector resolves with its dialect", () => {
  const { connections } = resolveOptions({
    connections: {
      default: { connector: "bun-sql", url: { "~env": "DATABASE_URL" } },
      mysql: { connector: "bun-sql", url: "mysql://localhost/app" },
      maria: { connector: "bun-sql", url: "mariadb://localhost/app" },
      lite: { connector: "bun-sql", url: "sqlite://:memory:" },
      file: { connector: "bun-sql", url: "file:///tmp/x.sqlite" },
      env: { connector: "bun-sql" },
      forced: { connector: "bun-sql", url: { "~env": "OTHER" }, dialect: "mysql" },
      local: { connector: "bun-sqlite", path: ".data/app.sqlite" },
      onNode: { connector: "node-sqlite", path: ".data/app.sqlite" },
      edge: { connector: "d1", binding: "DB" },
      analytics: { connector: "client", dialect: "mysql", client: "./server/db/analytics-client.ts" },
    },
  })
  expect(connections).toEqual({
    default: { connector: "bun-sql", dialect: "postgres", url: { "~env": "DATABASE_URL" } },
    mysql: { connector: "bun-sql", dialect: "mysql", url: "mysql://localhost/app" },
    maria: { connector: "bun-sql", dialect: "mysql", url: "mariadb://localhost/app" },
    lite: { connector: "bun-sql", dialect: "sqlite", url: "sqlite://:memory:" },
    file: { connector: "bun-sql", dialect: "sqlite", url: "file:///tmp/x.sqlite" },
    env: { connector: "bun-sql", dialect: "postgres" },
    forced: { connector: "bun-sql", dialect: "mysql", url: { "~env": "OTHER" } },
    local: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/app.sqlite" },
    onNode: { connector: "node-sqlite", dialect: "sqlite", path: ".data/app.sqlite" },
    edge: { connector: "d1", dialect: "sqlite", binding: "DB" },
    analytics: { connector: "client", dialect: "mysql", client: "./server/db/analytics-client.ts" },
  })
})

test("a wrong value fails naming its key", () => {
  expect(fails({ default: { connector: "bun-sqlite", path: "x" } })).toBe(
    diagnostic({ code: "HAMUR_E5549", message: 'db has no "default"; connections go under db.connections' }, {}),
  )
  expect(fails({ migrate: true })).toBe(
    diagnostic({ code: "HAMUR_E5505", message: 'db.migrate must be "dev", "start", "build" or false (got true)' }, {}),
  )
  expect(fails({ connections: [] })).toBe(
    diagnostic({ code: "HAMUR_E5505", message: "db.connections must be an object of connections (got an array)" }, {}),
  )
  expect(fails({ connections: { "my db": { connector: "bun-sqlite", path: "x" } } })).toBe(
    diagnostic(
      { code: "HAMUR_E5550", message: 'db.connections["my db"]: a connection name holds A-Z, a-z, 0-9 and _' },
      {},
    ),
  )
  expect(fails({ connections: { default: { connector: "postgres" } } })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5505",
        message:
          'db.connections.default.connector must be "bun-sql", "bun-sqlite", "node-sqlite", "d1" or "client" (got "postgres")',
      },
      {},
    ),
  )
  expect(fails({ connections: { default: { connector: "bun-sqlite" } } })).toBe(
    diagnostic(
      { code: "HAMUR_E5547", message: "db.connections.default.path is required for the bun-sqlite connector" },
      {},
    ),
  )
  expect(fails({ connections: { default: { connector: "node-sqlite", path: "" } } })).toBe(
    diagnostic(
      { code: "HAMUR_E5547", message: "db.connections.default.path is required for the node-sqlite connector" },
      {},
    ),
  )
  expect(fails({ connections: { default: { connector: "d1", binding: "" } } })).toBe(
    diagnostic({ code: "HAMUR_E5505", message: 'db.connections.default.binding must be a binding name (got "")' }, {}),
  )
  expect(fails({ connections: { default: { connector: "d1" } } })).toBe(
    diagnostic(
      { code: "HAMUR_E5505", message: "db.connections.default.binding must be a binding name (got undefined)" },
      {},
    ),
  )
  expect(fails({ connections: { default: { connector: "d1", binding: "my db" } } })).toBe(
    diagnostic(
      { code: "HAMUR_E5505", message: 'db.connections.default.binding must be a binding name (got "my db")' },
      {},
    ),
  )
  expect(fails({ connections: { default: { connector: "bun-sql", dialect: "oracle" } } })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5505",
        message: 'db.connections.default.dialect must be "postgres", "mysql" or "sqlite" (got "oracle")',
      },
      {},
    ),
  )
  expect(fails({ connections: { default: { connector: "bun-sql", url: { "~env": 5 } } } })).toBe(
    diagnostic(
      { code: "HAMUR_E5505", message: 'db.connections.default.url must be a URL or env("NAME") (got {{"~env":5}})' },
      {},
    ),
  )
  const client = (connection: Record<string, unknown>) =>
    fails({ connections: { analytics: { connector: "client", ...connection } } })
  expect(client({ dialect: "postgres", client: () => ({}) })).toBe(
    diagnostic(
      { code: "HAMUR_E5505", message: "db.connections.analytics.client must be a path to a file (got a function)" },
      {},
    ),
  )
  expect(client({ dialect: "postgres" })).toBe(
    diagnostic(
      { code: "HAMUR_E5505", message: "db.connections.analytics.client must be a path to a file (got undefined)" },
      {},
    ),
  )
  expect(client({ client: "./x.ts" })).toBe(
    diagnostic(
      { code: "HAMUR_E5548", message: "db.connections.analytics.dialect is required for the client connector" },
      {},
    ),
  )
  expect(client({ dialect: "oracle", client: "./x.ts" })).toBe(
    diagnostic(
      {
        code: "HAMUR_E5505",
        message: 'db.connections.analytics.dialect must be "postgres", "mysql" or "sqlite" (got "oracle")',
      },
      {},
    ),
  )
})

test("a connection's dev resolves beside it and has no dev of its own", () => {
  const { connections } = resolveOptions({
    connections: {
      default: {
        connector: "bun-sql",
        url: "postgres://x",
        dev: { connector: "bun-sqlite", path: ".data/dev.sqlite" },
      },
    },
  })
  expect(connections.default).toEqual({
    connector: "bun-sql",
    dialect: "postgres",
    url: "postgres://x",
    dev: { connector: "bun-sqlite", dialect: "sqlite", path: ".data/dev.sqlite" },
  })
  expect(
    fails({
      connections: {
        default: {
          connector: "bun-sql",
          dev: { connector: "bun-sqlite", path: "x", dev: { connector: "bun-sqlite", path: "y" } },
        },
      },
    }),
  ).toBe(
    diagnostic(
      {
        code: "HAMUR_E5546",
        message: "db.connections.default.dev.dev is not allowed; a dev connection has no dev of its own",
      },
      {},
    ),
  )
  expect(
    fails({ connections: { default: { connector: "d1", binding: "DB", dev: { connector: "d1", binding: "DB" } } } }),
  ).toBe(
    diagnostic(
      {
        code: "HAMUR_E5545",
        message:
          'db.connections.default.dev.connector must be "bun-sql", "bun-sqlite", "node-sqlite" or "client" (got "d1")',
      },
      {},
    ),
  )
  expect(fails({ connections: { default: { connector: "bun-sql", dev: { connector: "bun-sqlite" } } } })).toBe(
    diagnostic(
      { code: "HAMUR_E5547", message: "db.connections.default.dev.path is required for the bun-sqlite connector" },
      {},
    ),
  )
})
