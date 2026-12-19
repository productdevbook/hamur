import { Database } from "bun:sqlite"

/** Opens a database file of an app under test and waits, as the app does, while another connection holds its lock. */
export function openSqlite(path: string, options?: { readonly: true }): Database {
  const db = options ? new Database(path, options) : new Database(path)
  db.run("PRAGMA busy_timeout = 5000")
  return db
}
