import { DiagnosticError, isEnvRef } from "hamur/server/internal"
import { HAMUR_E5505 } from "../diagnostics/HAMUR_E5505.ts"
import { HAMUR_E5517 } from "../diagnostics/HAMUR_E5517.ts"
import { HAMUR_E5531 } from "../diagnostics/HAMUR_E5531.ts"
import { HAMUR_E5537 } from "../diagnostics/HAMUR_E5537.ts"
import { HAMUR_E5547 } from "../diagnostics/HAMUR_E5547.ts"
import { HAMUR_E5586 } from "../diagnostics/HAMUR_E5586.ts"
import { HAMUR_E5587 } from "../diagnostics/HAMUR_E5587.ts"
import { HAMUR_E5588 } from "../diagnostics/HAMUR_E5588.ts"
import type { Database, Dialect, RuntimeConnection, Secret } from "../types.ts"
import { dialectOf, type Connector } from "./connector.ts"
import { createDatabase } from "./database.ts"
import { secret, type ConnectorLoaders, type EnvReader } from "./registry.ts"

export type RuntimeConnector = RuntimeConnection["connector"]

export const RUNTIME_CONNECTORS: RuntimeConnector[] = ["bun-sqlite", "node-sqlite", "bun-sql"]

/** What the preset the server was built for can open at run time: the loaders of the connectors it runs, and where each runs. */
export interface Openable {
  preset: string
  presets: Record<RuntimeConnector, string[]>
  connectors: Partial<Record<RuntimeConnector, ConnectorLoaders[string]>>
}

export interface IdleTimers {
  setTimeout(fn: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

export interface OpenedDatabases {
  open(name: string, connection: RuntimeConnection, options?: { idleTimeout?: number }): Database
  /** The database opened as `name`, until its own `close()`. */
  find(name: string): Database | undefined
  /** Closes every database opened; `open` throws after it. */
  close(): Promise<void>
}

const DEFAULT_IDLE_TIMEOUT = 300
// setTimeout fires at once for a delay above 2^31 - 1 ms.
const MAX_IDLE_TIMEOUT = Math.floor((2 ** 31 - 1) / 1000)

const GLOBAL_TIMERS: IdleTimers = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
}

function shown(value: unknown): string {
  if (Array.isArray(value)) return "an array"
  if (typeof value === "function") return "a function"
  if (value === undefined) return "undefined"
  return JSON.stringify(value)
}

/** What a wrong url is, never its text: a URL object or an options object holds the password. */
function kindOf(value: unknown): string {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return shown(value)
  const name = (Object.getPrototypeOf(value) as { constructor?: { name?: string } } | null)?.constructor?.name
  return name && name !== "Object" ? `a ${name} object` : "an object"
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const sameUrl = (a: Secret, b: Secret): boolean =>
  typeof a === "string" || typeof b === "string" ? a === b : a["~env"] === b["~env"]

function sameConnection(a: RuntimeConnection, b: RuntimeConnection): boolean {
  if (a.connector === "bun-sql")
    return b.connector === "bun-sql" && sameUrl(a.url, b.url) && a.searchPath === b.searchPath && a.max === b.max
  return b.connector !== "bun-sql" && b.connector === a.connector && b.path === a.path
}

/** A `bun-sql` url's dialect by its scheme; an `env("NAME")` url is read for it, and one not set yet reads as postgres. */
function dialectFor(connection: RuntimeConnection, env: EnvReader): Dialect {
  if (connection.connector !== "bun-sql") return "sqlite"
  if (typeof connection.url === "string") return dialectOf(connection.url)
  const read = env(connection.url["~env"])
  return dialectOf(typeof read === "string" ? read : undefined)
}

function checked(at: string, input: unknown): RuntimeConnection {
  const connection = isObject(input) ? input : {}
  const connector = connection.connector
  if (typeof connector !== "string" || !RUNTIME_CONNECTORS.includes(connector as RuntimeConnector))
    throw new DiagnosticError(HAMUR_E5505, {
      subject: `${at}.connector`,
      expected: '"bun-sqlite", "node-sqlite" or "bun-sql"',
      shown: shown(connector),
    })
  if (connector !== "bun-sql") {
    if (typeof connection.path !== "string" || !connection.path)
      throw new DiagnosticError(HAMUR_E5547, { at, connector })
    return { connector: connector as "bun-sqlite" | "node-sqlite", path: connection.path }
  }
  const { url, searchPath, max } = connection
  if ((typeof url !== "string" || !url) && !isEnvRef(url))
    throw new DiagnosticError(HAMUR_E5505, {
      subject: `${at}.url`,
      expected: 'a URL string or env("NAME")',
      shown: kindOf(url),
    })
  if (searchPath !== undefined && (typeof searchPath !== "string" || !searchPath))
    throw new DiagnosticError(HAMUR_E5505, {
      subject: `${at}.searchPath`,
      expected: "a schema name",
      shown: shown(searchPath),
    })
  if (max !== undefined && !(Number.isSafeInteger(max) && (max as number) > 0))
    throw new DiagnosticError(HAMUR_E5505, {
      subject: `${at}.max`,
      expected: "a number of connections of at least 1",
      shown: shown(max),
    })
  return {
    connector,
    url: url as Secret,
    ...(searchPath === undefined ? {} : { searchPath: searchPath as string }),
    ...(max === undefined ? {} : { max: max as number }),
  }
}

/**
 * A connector that opens on first use, counts the calls in flight, and closes `ms` after the last one settles; the next call
 * opens it again.
 */
function idleConnector(start: () => Promise<Connector>, ms: number, timers: IdleTimers): Connector {
  let open: Promise<Connector> | undefined
  let busy = 0
  let timer: unknown
  let ended = false

  const stop = () => {
    if (timer === undefined) return
    timers.clearTimeout(timer)
    timer = undefined
  }
  const idle = () => {
    timer = undefined
    if (busy) return
    const closing = open
    open = undefined
    // Nothing awaits an idle close; a failure leaves nothing to clean up.
    void closing?.then(
      (connector) => connector.close().catch(() => {}),
      () => {},
    )
  }
  const use = async <R>(fn: (connector: Connector) => Promise<R>): Promise<R> => {
    busy++
    stop()
    try {
      open ??= start().catch((error: unknown) => {
        open = undefined
        throw error
      })
      return await fn(await open)
    } finally {
      busy--
      if (!busy && !ended) {
        timer = timers.setTimeout(idle, ms)
        // The idle close never keeps a bun or node process alive.
        ;(timer as { unref?: () => void } | undefined)?.unref?.()
      }
    }
  }

  return {
    all: (text, params) => use((connector) => connector.all(text, params)),
    run: (text, params) => use((connector) => connector.run(text, params)),
    exec: (text) => use((connector) => connector.exec(text)),
    transaction: (fn) => use((connector) => connector.transaction(fn)),
    reserve: (fn) => use((connector) => connector.reserve(fn)),
    async close() {
      ended = true
      stop()
      const closing = open
      open = undefined
      await (await closing?.catch(() => undefined))?.close()
    },
  }
}

/**
 * The databases `openDatabase` opens by name at run time: one `Database` per name until its own `close()` or the drain, its
 * connection closed after its idle time and opened again by the next query.
 */
export function createOpenedDatabases(
  openable: Openable,
  env: EnvReader,
  configured: (name: string) => boolean,
  timers: IdleTimers = GLOBAL_TIMERS,
): OpenedDatabases {
  const opened = new Map<string, { database: Database; connection: RuntimeConnection; close: () => Promise<void> }>()
  let drained = false

  return {
    open(name, connection, options = {}) {
      if (typeof name !== "string" || !name)
        throw new DiagnosticError(HAMUR_E5505, {
          subject: "The name of openDatabase",
          expected: "a non-empty string",
          shown: shown(name),
        })
      const at = `openDatabase(${JSON.stringify(name)})`
      const given = checked(at, connection)
      const idleTimeout = options.idleTimeout ?? DEFAULT_IDLE_TIMEOUT
      if (
        typeof idleTimeout !== "number" ||
        !Number.isFinite(idleTimeout) ||
        idleTimeout < 0 ||
        idleTimeout > MAX_IDLE_TIMEOUT
      )
        throw new DiagnosticError(HAMUR_E5505, {
          subject: `${at}.idleTimeout`,
          expected: `a number of seconds from 0 to ${MAX_IDLE_TIMEOUT}`,
          shown: shown(idleTimeout),
        })
      const loader = openable.connectors[given.connector]
      if (!loader)
        throw new DiagnosticError(HAMUR_E5517, {
          name,
          connector: given.connector,
          preset: openable.preset,
          presets: openable.presets[given.connector].join(", "),
        })
      if (configured(name)) throw new DiagnosticError(HAMUR_E5586, { name })
      if (drained) throw new DiagnosticError(HAMUR_E5537, { name })
      const existing = opened.get(name)
      if (existing) {
        if (!sameConnection(existing.connection, given)) throw new DiagnosticError(HAMUR_E5587, { at })
        return existing.database
      }

      const dialect = dialectFor(given, env)
      const connector = idleConnector(
        async () => {
          const url = given.connector === "bun-sql" ? await secret(at, given.url, env) : undefined
          const { default: start } = await loader()
          try {
            return await start({
              name,
              dialect,
              ...(url === undefined ? {} : { url }),
              ...(given.connector === "bun-sql" ? {} : { path: given.path }),
              ...(given.connector === "bun-sql" && given.searchPath !== undefined
                ? { searchPath: given.searchPath }
                : {}),
              ...(given.connector === "bun-sql" && given.max !== undefined ? { max: given.max } : {}),
            })
          } catch (error) {
            if ((error as { code?: unknown } | null)?.code === HAMUR_E5531.code)
              throw new DiagnosticError(HAMUR_E5588, { at }, { cause: error })
            throw error
          }
        },
        idleTimeout * 1000,
        timers,
      )
      const database = createDatabase(name, dialect, () => connector)
      const close = database.close
      database.close = () => {
        if (opened.get(name)?.database === database) opened.delete(name)
        return close()
      }
      opened.set(name, { database, connection: given, close })
      return database
    },
    find: (name) => opened.get(name)?.database,
    async close() {
      drained = true
      await Promise.all([...opened.values()].map((entry) => entry.close()))
    },
  }
}
