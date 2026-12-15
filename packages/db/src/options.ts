import type { Dialect, DbConfig, ResolvedConnection, ResolvedDbOptions, Secret } from "./types.ts"
import { DiagnosticError, isEnvRef } from "hamur/kit"
import { HAMUR_E5505 } from "./diagnostics/HAMUR_E5505.ts"
import { HAMUR_E5545 } from "./diagnostics/HAMUR_E5545.ts"
import { HAMUR_E5546 } from "./diagnostics/HAMUR_E5546.ts"
import { HAMUR_E5547 } from "./diagnostics/HAMUR_E5547.ts"
import { HAMUR_E5548 } from "./diagnostics/HAMUR_E5548.ts"
import { HAMUR_E5549 } from "./diagnostics/HAMUR_E5549.ts"
import { HAMUR_E5550 } from "./diagnostics/HAMUR_E5550.ts"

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
    throw new DiagnosticError(HAMUR_E5505, {
      subject: `${at}.connector`,
      expected: list(Object.keys(CONNECTORS)),
      shown: shown(connector),
    })
  if (nested && connector === "d1")
    throw new DiagnosticError(HAMUR_E5545, {
      subject: `${at}.connector`,
      expected: `${list(Object.keys(CONNECTORS).filter((name) => name !== "d1"))} (got "d1")`,
    })
  if (nested && connection.dev !== undefined) throw new DiagnosticError(HAMUR_E5546, { at })
  const dev = connection.dev === undefined ? {} : { dev: resolveConnection(`${at}.dev`, connection.dev, true) }
  if (connector === "bun-sqlite" || connector === "node-sqlite") {
    if (typeof connection.path !== "string" || !connection.path)
      throw new DiagnosticError(HAMUR_E5547, { at, connector })
    return { connector, dialect: "sqlite", path: connection.path, ...dev }
  }
  if (connector === "d1") {
    if (typeof connection.binding !== "string" || !BINDING.test(connection.binding))
      throw new DiagnosticError(HAMUR_E5505, {
        subject: `${at}.binding`,
        expected: "a binding name",
        shown: shown(connection.binding),
      })
    return { connector, dialect: "sqlite", binding: connection.binding, ...dev }
  }
  if (connector === "client") {
    const dialect = connection.dialect
    if (dialect === undefined) throw new DiagnosticError(HAMUR_E5548, { at })
    if (!DIALECTS.includes(dialect as Dialect))
      throw new DiagnosticError(HAMUR_E5505, {
        subject: `${at}.dialect`,
        expected: list(DIALECTS),
        shown: shown(dialect),
      })
    if (typeof connection.client !== "string" || !connection.client)
      throw new DiagnosticError(HAMUR_E5505, {
        subject: `${at}.client`,
        expected: "a path to a file",
        shown: shown(connection.client),
      })
    return { connector, dialect: dialect as Dialect, client: connection.client, ...dev }
  }
  const url = connection.url
  if (url !== undefined && typeof url !== "string" && !isEnvRef(url))
    throw new DiagnosticError(HAMUR_E5505, {
      subject: `${at}.url`,
      expected: 'a URL or env("NAME")',
      shown: shown(url),
    })
  const dialect = connection.dialect
  if (dialect !== undefined && !DIALECTS.includes(dialect as Dialect))
    throw new DiagnosticError(HAMUR_E5505, {
      subject: `${at}.dialect`,
      expected: list(DIALECTS),
      shown: shown(dialect),
    })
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
    if (!KEYS.has(key)) throw new DiagnosticError(HAMUR_E5549, { key: JSON.stringify(key) })
  const migrate = options.migrate ?? "dev"
  if (!MIGRATE.includes(migrate as (typeof MIGRATE)[number]))
    throw new DiagnosticError(HAMUR_E5505, {
      subject: "db.migrate",
      expected: '"dev", "start", "build" or false',
      shown: shown(migrate),
    })
  const given = options.connections ?? {}
  if (!isObject(given))
    throw new DiagnosticError(HAMUR_E5505, {
      subject: "db.connections",
      expected: "an object of connections",
      shown: shown(given),
    })
  const connections: Record<string, ResolvedConnection> = {}
  for (const [key, connection] of Object.entries(given)) {
    if (!NAME.test(key)) throw new DiagnosticError(HAMUR_E5550, { key: JSON.stringify(key) })
    connections[key] = resolveConnection(`db.connections.${key}`, connection)
  }
  return { migrate: migrate as ResolvedDbOptions["migrate"], connections }
}
