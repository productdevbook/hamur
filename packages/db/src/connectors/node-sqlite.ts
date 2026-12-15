import { DiagnosticError } from "hamur/server/internal"
import { mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { DatabaseSync, type SQLInputValue } from "node:sqlite"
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

/** `DatabaseSync` of `node:sqlite` (Node ≥ 24) on `path` (against the working directory, its directory created), WAL unless in memory. */
export default function openNodeSqlite({ path }: ConnectorOptions): Connector {
  if (!path) throw new DiagnosticError(HAMUR_E5527, { subject: "The node-sqlite connector", requirement: "a path" })
  const memory = path === ":memory:"
  const file = memory ? path : resolve(path)
  if (!memory) mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT}`)
  if (!memory) journalWal((text) => db.exec(text))
  const bindings = (params: unknown[]) => params as SQLInputValue[]
  // node:sqlite throws ERR_OUT_OF_RANGE on an integer above 2^53 by default; it is read as bun:sqlite does, a number.
  const prepare = (text: string) => {
    const statement = db.prepare(text)
    statement.setReadBigInts(true)
    return statement
  }
  const session: ConnectorSession = {
    all: async (text, params) =>
      prepare(text)
        .all(...bindings(params))
        .map((row) =>
          Object.fromEntries(
            Object.entries(row).map(([key, value]) => [key, typeof value === "bigint" ? Number(value) : value]),
          ),
        ),
    async run(text, params) {
      const result = prepare(text).run(...bindings(params))
      const changes = Number(result.changes)
      const id = insertId(result.lastInsertRowid)
      return id === undefined ? { changes } : { changes, lastInsertId: id }
    },
    async exec(text) {
      db.exec(text)
    },
  }
  const inTransaction: TransactionSession = {
    ...session,
    async savepoint(fn) {
      db.exec("SAVEPOINT hamur_batch")
      try {
        const result = await fn(session)
        db.exec("RELEASE SAVEPOINT hamur_batch")
        return result
      } catch (error) {
        db.exec("ROLLBACK TO SAVEPOINT hamur_batch")
        db.exec("RELEASE SAVEPOINT hamur_batch")
        throw error
      }
    },
  }
  const transaction = async <R>(fn: (session: TransactionSession) => Promise<R>): Promise<R> => {
    db.exec("BEGIN IMMEDIATE")
    try {
      const result = await fn(inTransaction)
      db.exec("COMMIT")
      return result
    } catch (error) {
      if (db.isTransaction) db.exec("ROLLBACK")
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
