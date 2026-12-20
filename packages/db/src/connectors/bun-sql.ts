import { DiagnosticError } from "hamur/server/internal"
import type { SQL } from "bun"
import {
  insertId,
  type Connector,
  type ConnectorOptions,
  type ConnectorSession,
  type ReservedSession,
  type TransactionSession,
} from "../runtime/connector.ts"
import type { Dialect } from "../types.ts"
import { HAMUR_E5531 } from "../diagnostics/HAMUR_E5531.ts"

const ADAPTER: Record<string, Dialect> = { postgres: "postgres", mysql: "mysql", mariadb: "mysql", sqlite: "sqlite" }

/** `new Bun.SQL(url)`, or `Bun.SQL`'s own env default without one; the adapter it chose must be the connection's dialect. */
export default async function openBunSql({
  name,
  dialect,
  url,
  searchPath,
  max,
}: ConnectorOptions): Promise<Connector> {
  const options = {
    ...(searchPath === undefined ? {} : { connection: { search_path: searchPath } }),
    ...(max === undefined ? {} : { max }),
  }
  const sql = url === undefined ? new Bun.SQL(options) : new Bun.SQL(url, options)
  const adapter = String(sql.options.adapter ?? "postgres")
  if (ADAPTER[adapter] !== dialect) {
    await sql.close()
    throw new DiagnosticError(HAMUR_E5531, { name, dialect, adapter, name2: name })
  }
  const sessionOf = (client: SQL): ConnectorSession => {
    const bind = (params: unknown[]) =>
      dialect === "postgres" ? params.map((value) => (Array.isArray(value) ? client.array(value) : value)) : params
    return {
      all: async (text, params) => [...(await client.unsafe<Record<string, unknown>[]>(text, bind(params)))],
      async run(text, params) {
        const result = await client.unsafe(text, bind(params))
        const id = dialect === "postgres" ? undefined : insertId(result.lastInsertRowid)
        return id === undefined ? { changes: result.affectedRows } : { changes: result.affectedRows, lastInsertId: id }
      },
      async exec(text) {
        await client.unsafe(text).simple()
      },
    }
  }
  const reservedOf = (client: SQL): ReservedSession => ({
    ...sessionOf(client),
    transaction: <R>(fn: (session: ConnectorSession) => Promise<R>) =>
      (dialect === "sqlite"
        ? client.begin("immediate", (tx) => fn(sessionOf(tx)))
        : client.begin((tx) => fn(sessionOf(tx)))) as Promise<R>,
  })
  return {
    ...sessionOf(sql),
    async reserve(fn) {
      // Bun.SQL on SQLite has one connection and no reserve(); the Database's process lock already holds it.
      if (dialect === "sqlite") return fn(reservedOf(sql))
      const reserved = await sql.reserve()
      try {
        return await fn(reservedOf(reserved))
      } finally {
        await reserved.release()
      }
    },
    transaction: <R>(fn: (session: TransactionSession) => Promise<R>) =>
      sql.begin((tx) =>
        fn({
          ...sessionOf(tx),
          savepoint: <S>(inner: (session: ConnectorSession) => Promise<S>) =>
            tx.savepoint("batch", (point) => inner(sessionOf(point))) as Promise<S>,
        }),
      ) as Promise<R>,
    close: () => sql.close(),
  }
}
