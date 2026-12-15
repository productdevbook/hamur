import { DiagnosticError } from "hamur/server/internal"
import { Database as SQLite, type SQLQueryBindings } from "bun:sqlite"
import { mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import {
  BUSY_TIMEOUT,
  insertId,
  journalWal,
  type Connector,
  type ConnectorOptions,
  type ConnectorSession,
  type TransactionSession,
} from "../runtime/connector.ts"
import { HAMUR_E5527 } from "../diagnostics/HAMUR_E5527.ts"

/** `Database` of `bun:sqlite` on `path` (against the working directory, its directory created), WAL unless in memory. */
export default function openBunSqlite({ path }: ConnectorOptions): Connector {
  if (!path) throw new DiagnosticError(HAMUR_E5527, { subject: "The bun-sqlite connector", requirement: "a path" })
  const memory = path === ":memory:"
  const file = memory ? path : resolve(path)
  if (!memory) mkdirSync(dirname(file), { recursive: true })
  const db = new SQLite(file, { create: true, strict: true })
  db.run(`PRAGMA busy_timeout = ${BUSY_TIMEOUT}`)
  if (!memory) journalWal((text) => db.run(text))
  const bindings = (params: unknown[]) => params as SQLQueryBindings[]
  const session: ConnectorSession = {
    all: async (text, params) => db.query<Record<string, unknown>, SQLQueryBindings[]>(text).all(...bindings(params)),
    async run(text, params) {
      const result = db.query<unknown, SQLQueryBindings[]>(text).run(...bindings(params))
      const id = insertId(result.lastInsertRowid)
      return id === undefined ? { changes: result.changes } : { changes: result.changes, lastInsertId: id }
    },
    async exec(text) {
      db.run(text)
    },
  }
  const inTransaction: TransactionSession = {
    ...session,
    async savepoint(fn) {
      db.run("SAVEPOINT hamur_batch")
      try {
        const result = await fn(session)
        db.run("RELEASE SAVEPOINT hamur_batch")
        return result
      } catch (error) {
        db.run("ROLLBACK TO SAVEPOINT hamur_batch")
        db.run("RELEASE SAVEPOINT hamur_batch")
        throw error
      }
    },
  }
  const transaction = async <R>(fn: (session: TransactionSession) => Promise<R>): Promise<R> => {
    db.run("BEGIN IMMEDIATE")
    try {
      const result = await fn(inTransaction)
      db.run("COMMIT")
      return result
    } catch (error) {
      if (db.inTransaction) db.run("ROLLBACK")
      throw error
    }
  }
  return {
    ...session,
    transaction,
    reserve: (fn) => fn({ ...session, transaction }),
    async close() {
      db.close()
    },
  }
}
