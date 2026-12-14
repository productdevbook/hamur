import { DiagnosticError } from "hamur/server/internal"
import {
  insertId,
  type ClientLoader,
  type Connector,
  type ConnectorOptions,
  type ConnectorSession,
  type ReservedSession,
  type TransactionSession,
} from "../runtime/connector.ts"
import { mysqlStatements } from "../runtime/migrate.ts"
import type { DatabaseClient, Dialect, RunResult } from "../types.ts"
import { sqliteStatements } from "./d1.ts"
import { HAMUR_E5527 } from "../diagnostics/HAMUR_E5527.ts"
import { HAMUR_E5530 } from "../diagnostics/HAMUR_E5530.ts"

type Query = DatabaseClient["query"]
type Reserved = Awaited<ReturnType<NonNullable<DatabaseClient["reserve"]>>>

const BEGIN: Record<Dialect, string> = { postgres: "BEGIN", mysql: "START TRANSACTION", sqlite: "BEGIN IMMEDIATE" }

/** A client the factory made that is not a `DatabaseClient`: the factory is not called again for that file. */
const refused = new WeakMap<ClientLoader, Error>()

/**
 * A driver that prepares its text (`mysql2`'s `execute`, `better-sqlite3`) refuses several statements in one call, so mysql and
 * sqlite text goes one statement at a time. Postgres text goes whole: `pg` runs a query without parameters on the simple
 * protocol, which takes several statements, and a split would have to read dollar-quoted bodies.
 */
function statementsOf(dialect: Dialect, text: string): string[] {
  if (dialect === "mysql") return mysqlStatements(text)
  if (dialect === "sqlite") return sqliteStatements(text)
  return [text]
}

/** `error`, carrying `cause` when it has none of its own: the error that came first stays reachable. */
function after(error: unknown, cause: unknown): unknown {
  if (error instanceof Error && error.cause === undefined) error.cause = cause
  return error
}

const asError = (value: unknown) => (value instanceof Error ? value : new Error(String(value)))

/** The app's file, its default export `defineDatabaseClient(() => client)` called once at the connection's first query. */
export default async function openClient({ name, dialect, client: load }: ConnectorOptions): Promise<Connector> {
  if (!load) throw new DiagnosticError(HAMUR_E5527, { text: "The client connector needs a client file" })
  const at = `db.connections.${name}`
  const known = refused.get(load)
  if (known) throw known
  const factory = ((await load()) as { default?: unknown }).default
  if (typeof factory !== "function")
    throw new DiagnosticError(HAMUR_E5530, {
      text: `The database client of ${at} must export default defineDatabaseClient(() => client)`,
    })
  const client = (await factory()) as DatabaseClient
  if (typeof client !== "object" || client === null || typeof client.query !== "function") {
    const error = new DiagnosticError(HAMUR_E5530, {
      text: `The database client of ${at} has no query(text, params); return { query, reserve?, end? } from defineDatabaseClient`,
    })
    refused.set(load, error)
    await (client as Partial<DatabaseClient> | null)?.end?.().catch(() => {})
    throw error
  }

  const call = async (query: Query, text: string, params: unknown[]) => {
    const result = await query(text, params)
    if (typeof result !== "object" || result === null || !Array.isArray(result.rows)) {
      throw new DiagnosticError(HAMUR_E5530, {
        text: `The database client of ${at} returned no rows array from query(); return { rows, changes?, lastInsertId? }`,
      })
    }
    return result
  }
  /** Text whose result is not read: `exec`, `BEGIN`, `COMMIT`. A driver may answer several statements with a list of results (`pg`). */
  const send = async (query: Query, text: string) => void (await query(text, []))

  const sessionOf = (query: Query): ConnectorSession => ({
    all: async (text, params) => (await call(query, text, params)).rows,
    async run(text, params): Promise<RunResult> {
      const result = await call(query, text, params)
      const changes = result.changes ?? 0
      const id = dialect === "postgres" ? undefined : insertId(result.lastInsertId)
      return id === undefined ? { changes } : { changes, lastInsertId: id }
    },
    async exec(text) {
      for (const statement of statementsOf(dialect, text)) await send(query, statement)
    },
  })

  /** Runs `fn` on a reserved connection; `fn` reports through `broken` an error that leaves the connection unusable, which `release` gets. */
  const reserved = async <R>(
    needs: string,
    fn: (query: Query, broken: (error: unknown) => void) => Promise<R>,
  ): Promise<R> => {
    if (typeof client.reserve !== "function")
      throw new DiagnosticError(HAMUR_E5530, { text: `${needs} a client with reserve(); the client of ${at} has none` })
    const connection: Reserved = await client.reserve()
    let bad: Error | undefined
    let result: R
    try {
      result = await fn(connection.query.bind(connection), (error) => void (bad ??= asError(error)))
    } catch (error) {
      try {
        await connection.release(bad)
      } catch (released) {
        throw after(released, error)
      }
      throw error
    }
    await connection.release(bad)
    return result
  }

  const inTransaction = async <R>(query: Query, broken: (error: unknown) => void, fn: () => Promise<R>): Promise<R> => {
    await send(query, BEGIN[dialect])
    try {
      const result = await fn()
      await send(query, "COMMIT")
      return result
    } catch (error) {
      await send(query, "ROLLBACK").catch((failed: unknown) => broken(after(failed, error)))
      throw error
    }
  }

  const savepoint =
    (query: Query) =>
    async <S>(fn: (session: ConnectorSession) => Promise<S>): Promise<S> => {
      await send(query, "SAVEPOINT hamur_batch")
      try {
        const result = await fn(sessionOf(query))
        await send(query, "RELEASE SAVEPOINT hamur_batch")
        return result
      } catch (error) {
        try {
          await send(query, "ROLLBACK TO SAVEPOINT hamur_batch")
          await send(query, "RELEASE SAVEPOINT hamur_batch")
        } catch (failed) {
          throw after(failed, error)
        }
        throw error
      }
    }

  return {
    ...sessionOf(client.query.bind(client)),
    transaction: <R>(fn: (session: TransactionSession) => Promise<R>) =>
      reserved("transaction needs", (query, broken) =>
        inTransaction(query, broken, () => fn({ ...sessionOf(query), savepoint: savepoint(query) })),
      ),
    reserve: <R>(fn: (session: ReservedSession) => Promise<R>) =>
      reserved("migrations need", async (query, broken) => {
        const session = sessionOf(query)
        try {
          return await fn({ ...session, transaction: (inner) => inTransaction(query, broken, () => inner(session)) })
        } catch (error) {
          // A failed run may leave its lock (pg_advisory_lock, GET_LOCK) on the connection.
          broken(error)
          throw error
        }
      }),
    async close() {
      await client.end?.()
    },
  }
}
