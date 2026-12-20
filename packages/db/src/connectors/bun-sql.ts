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
import { HAMUR_E5589 } from "../diagnostics/HAMUR_E5589.ts"

const ADAPTER: Record<string, Dialect> = { postgres: "postgres", mysql: "mysql", mariadb: "mysql", sqlite: "sqlite" }

/** A `search_path` without its quotes, which a pooler may write in another way than the client. */
const unquoted = (path: string) => path.replace(/["\s]/g, "")

/** `new Bun.SQL(url)`, or `Bun.SQL`'s own env default without one; the adapter it chose must be the connection's dialect. */
export default async function openBunSql({
  name,
  dialect,
  url,
  searchPath,
  max,
}: ConnectorOptions): Promise<Connector> {
  let standing: Promise<void> | undefined
  const options = {
    ...(searchPath === undefined
      ? {}
      : { connection: { search_path: searchPath }, onclose: () => void (standing = undefined) }),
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
  const session = sessionOf(sql)
  /** Before the first statement, and the first after a connection closed: a pooler that drops `search_path` would send each to the tables of another schema. */
  const stands = (): Promise<void> | undefined => {
    if (searchPath === undefined || dialect !== "postgres") return undefined
    if (standing) return standing
    const asked = session.all("select current_setting('search_path') as path", []).then(([row]) => {
      const found = String(row?.path)
      if (unquoted(found) !== unquoted(searchPath))
        throw new DiagnosticError(HAMUR_E5589, { name, found, expected: searchPath })
    })
    standing = asked
    asked.catch(() => {
      if (standing === asked) standing = undefined
    })
    return asked
  }
  const reservedOf = (client: SQL): ReservedSession => ({
    ...sessionOf(client),
    transaction: <R>(fn: (session: ConnectorSession) => Promise<R>) =>
      (dialect === "sqlite"
        ? client.begin("immediate", (tx) => fn(sessionOf(tx)))
        : client.begin((tx) => fn(sessionOf(tx)))) as Promise<R>,
  })
  return {
    async all(text, params) {
      await stands()
      return session.all(text, params)
    },
    async run(text, params) {
      await stands()
      return session.run(text, params)
    },
    async exec(text) {
      await stands()
      await session.exec(text)
    },
    async reserve(fn) {
      // Bun.SQL on SQLite has one connection and no reserve(); the Database's process lock already holds it.
      if (dialect === "sqlite") return fn(reservedOf(sql))
      await stands()
      const reserved = await sql.reserve()
      try {
        return await fn(reservedOf(reserved))
      } finally {
        await reserved.release()
      }
    },
    async transaction<R>(fn: (session: TransactionSession) => Promise<R>) {
      await stands()
      return (await sql.begin((tx) =>
        fn({
          ...sessionOf(tx),
          savepoint: <S>(inner: (session: ConnectorSession) => Promise<S>) =>
            tx.savepoint("batch", (point) => inner(sessionOf(point))) as Promise<S>,
        }),
      )) as R
    },
    close: () => sql.close(),
  }
}
