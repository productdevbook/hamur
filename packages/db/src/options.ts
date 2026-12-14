import type { Dialect, DbConfig, ResolvedConnection, ResolvedDbOptions, Secret } from "./types.ts"
import { DiagnosticError, isEnvRef } from "hamur/kit"
import { HAMUR_E5505 } from "./diagnostics/HAMUR_E5505.ts"

/** Each connector and the presets it runs on (`static` runs the server only at build, on Bun). */
export const CONNECTORS: Record<ResolvedConnection["connector"], { presets: string[] }> = {
  "bun-sql": { presets: ["bun", "static"] },
  "bun-sqlite": { presets: ["bun", "static"] },
  "node-sqlite": { presets: ["node"] },
  d1: { presets: ["cloudflare"] },
  client: { presets: ["bun", "node", "static", "vercel", "netlify", "cloudflare"] },
}

const MIGRATE = ["dev", "start", "build", false] as const
const DIALECTS: Dialect[] = ["postgres", "mysql", "sqlite"]
const NAME = /^[A-Za-z0-9_]+$/
const BINDING = /^[A-Za-z_$][A-Za-z0-9_$]*$/
const KEYS = new Set(["migrate", "connections"])

function fail(message: string): never {
  throw new DiagnosticError(HAMUR_E5505, { text: message })
}

function shown(value: unknown): string {
  if (Array.isArray(value)) return "an array"
  if (typeof value === "function") return "a function"
  if (value === undefined) return "undefined"
  return JSON.stringify(value)
}

function list(values: readonly unknown[]): string {
  const quoted = values.map((value) => JSON.stringify(value))
  return `${quoted.slice(0, -1).join(", ")} or ${quoted.at(-1)}`
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The dialect a literal url names by its scheme, else postgres. */
export function dialectOf(url: Secret | undefined): Dialect {
  if (typeof url !== "string") return "postgres"
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase()
  if (scheme === "mysql" || scheme === "mariadb") return "mysql"
  if (scheme === "sqlite" || scheme === "file") return "sqlite"
  return "postgres"
}

function resolveConnection(at: string, input: unknown, nested = false): ResolvedConnection {
  const connection = isObject(input) ? input : {}
  const connector = connection.connector
  if (typeof connector !== "string" || !Object.hasOwn(CONNECTORS, connector))
    fail(`${at}.connector must be ${list(Object.keys(CONNECTORS))} (got ${shown(connector)})`)
  if (nested && connector === "d1")
    fail(`${at}.connector must be ${list(Object.keys(CONNECTORS).filter((name) => name !== "d1"))} (got "d1")`)
  if (nested && connection.dev !== undefined) fail(`${at}.dev is not allowed; a dev connection has no dev of its own`)
  const dev = connection.dev === undefined ? {} : { dev: resolveConnection(`${at}.dev`, connection.dev, true) }
  if (connector === "bun-sqlite" || connector === "node-sqlite") {
    if (typeof connection.path !== "string" || !connection.path)
      fail(`${at}.path is required for the ${connector} connector`)
    return { connector, dialect: "sqlite", path: connection.path, ...dev }
  }
  if (connector === "d1") {
    if (typeof connection.binding !== "string" || !BINDING.test(connection.binding))
      fail(`${at}.binding must be a binding name (got ${shown(connection.binding)})`)
    return { connector, dialect: "sqlite", binding: connection.binding, ...dev }
  }
  if (connector === "client") {
    const dialect = connection.dialect
    if (dialect === undefined) fail(`${at}.dialect is required for the client connector`)
    if (!DIALECTS.includes(dialect as Dialect)) fail(`${at}.dialect must be ${list(DIALECTS)} (got ${shown(dialect)})`)
    if (typeof connection.client !== "string" || !connection.client)
      fail(`${at}.client must be a path to a file (got ${shown(connection.client)})`)
    return { connector, dialect: dialect as Dialect, client: connection.client, ...dev }
  }
  const url = connection.url
  if (url !== undefined && typeof url !== "string" && !isEnvRef(url))
    fail(`${at}.url must be a URL or env("NAME") (got ${shown(url)})`)
  const dialect = connection.dialect
  if (dialect !== undefined && !DIALECTS.includes(dialect as Dialect))
    fail(`${at}.dialect must be ${list(DIALECTS)} (got ${shown(dialect)})`)
  return {
    connector: "bun-sql",
    dialect: (dialect as Dialect | undefined) ?? dialectOf(url as Secret | undefined),
    ...(url === undefined ? {} : { url: url as Secret }),
    ...dev,
  }
}

/** The checked options, or the build error of the first value that is wrong. */
export function resolveOptions(input: Partial<DbConfig> | undefined): ResolvedDbOptions {
  const options = (input ?? {}) as Record<string, unknown>
  for (const key of Object.keys(options))
    if (!KEYS.has(key)) fail(`db has no ${JSON.stringify(key)}; connections go under db.connections`)
  const migrate = options.migrate ?? "dev"
  if (!MIGRATE.includes(migrate as (typeof MIGRATE)[number]))
    fail(`db.migrate must be "dev", "start", "build" or false (got ${shown(migrate)})`)
  const given = options.connections ?? {}
  if (!isObject(given)) fail(`db.connections must be an object of connections (got ${shown(given)})`)
  const connections: Record<string, ResolvedConnection> = {}
  for (const [key, connection] of Object.entries(given)) {
    if (!NAME.test(key)) fail(`db.connections[${JSON.stringify(key)}]: a connection name holds A-Z, a-z, 0-9 and _`)
    connections[key] = resolveConnection(`db.connections.${key}`, connection)
  }
  return { migrate: migrate as ResolvedDbOptions["migrate"], connections }
}
