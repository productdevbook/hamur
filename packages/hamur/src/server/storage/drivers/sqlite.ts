import { DiagnosticError } from "../../../shared/diagnostic-link.ts"
import { HAMUR_E2172, HAMUR_E2178, HAMUR_E2179 } from "../../../shared/diagnostics/texts/server.ts"
import { Database } from "bun:sqlite"
import { mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { leasedDriver, namedDriver, type StorageDriver } from "../index.ts"

export interface SqliteDriverOptions {
  /** Database file, resolved against the working directory; `":memory:"` for a private in-memory database. */
  path: string
  /** Table name (default `storage`). */
  table?: string
}

const SELECT_KEYS = 500
const encoder = new TextEncoder()

interface Row {
  value: Uint8Array
  expires: number | null
}

/** `bun:sqlite`: one row per key `(key TEXT PRIMARY KEY, value BLOB, expires INTEGER, mtime INTEGER)`; expired rows go when read. */
export function sqliteDriver(options: SqliteDriverOptions): StorageDriver & { dispose(): Promise<void> } {
  if (!options || typeof options.path !== "string" || !options.path)
    throw new DiagnosticError(HAMUR_E2172, { driver: "sqlite", option: 'a "path"' })
  const table = options.table ?? "storage"
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table))
    throw new DiagnosticError(HAMUR_E2179, { driver: "sqlite", table: JSON.stringify(table) })
  let db: Database | undefined
  let disposed = false
  const open = (): Database => {
    if (disposed) throw new DiagnosticError(HAMUR_E2178, { driver: "sqlite" })
    if (db) return db
    const memory = options.path === ":memory:"
    const file = memory ? options.path : resolve(options.path)
    if (!memory) mkdirSync(dirname(file), { recursive: true })
    const handle = new Database(file, { create: true, strict: true })
    try {
      setUp(handle, memory)
    } catch (error) {
      handle.close()
      throw error
    }
    return (db = handle)
  }
  const setUp = (db: Database, memory: boolean): void => {
    db.run("PRAGMA busy_timeout = 5000")
    // SQLite answers BUSY at once, without the busy timeout, while another connection switches the journal mode
    for (let attempt = 1; !memory; attempt++) {
      try {
        db.run("PRAGMA journal_mode = WAL")
        break
      } catch (error) {
        if ((error as { code?: string }).code !== "SQLITE_BUSY" || attempt === 100) throw error
        Bun.sleepSync(10)
      }
    }
    db.run(
      `CREATE TABLE IF NOT EXISTS "${table}" (key TEXT PRIMARY KEY, value BLOB NOT NULL, expires INTEGER, mtime INTEGER)`,
    )
    const columns = db.query<{ name: string }, []>(`PRAGMA table_info("${table}")`).all()
    if (!columns.some((column) => column.name === "mtime")) {
      try {
        db.run(`ALTER TABLE "${table}" ADD COLUMN mtime INTEGER`)
      } catch (error) {
        // another process opening the same old table added it first
        if (!/duplicate column name/i.test((error as Error).message)) throw error
      }
    }
  }
  const under = `(?1 = '' OR key = ?1 OR substr(key, 1, length(?1) + 1) = ?1 || ':' OR (substr(?1, -1) = ':' AND substr(key, 1, length(?1)) = ?1))`
  const live = `(expires IS NULL OR expires > ?2)`
  const expired = `(expires IS NOT NULL AND expires <= ?4)`
  const current = `CAST(CAST(value AS TEXT) AS INTEGER)`
  const integer = `CAST(${current} AS TEXT) = CAST(value AS TEXT)`
  const limit = Number.MAX_SAFE_INTEGER
  // BETWEEN, not abs(): abs of the smallest 64-bit integer raises "integer overflow"
  const safe = `${current} BETWEEN -${limit} AND ${limit} AND ${current} + CAST(?2 AS INTEGER) BETWEEN -${limit} AND ${limit}`

  function read(key: string): Uint8Array | undefined {
    const row = open().query<Row, [string]>(`SELECT value, expires FROM "${table}" WHERE key = ?1`).get(key)
    if (!row) return undefined
    if (row.expires !== null && row.expires <= Date.now()) {
      open().query(`DELETE FROM "${table}" WHERE key = ?1 AND expires <= ?2`).run(key, Date.now())
      return undefined
    }
    return new Uint8Array(row.value)
  }

  const upsert = (key: string, value: Uint8Array, expires: number | undefined) =>
    open()
      .query(
        `INSERT INTO "${table}" (key, value, expires, mtime) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires = excluded.expires, mtime = excluded.mtime`,
      )
      .run(key, value, expires ?? null, Date.now())

  const driver: StorageDriver & { dispose(): Promise<void> } = namedDriver("sqlite", {
    getItem: async (key) => read(key),
    async setItem(key, value, expires) {
      upsert(key, value, expires)
    },
    async getItems(keys) {
      const found = new Map<string, Uint8Array>()
      const now = Date.now()
      for (let i = 0; i < keys.length; i += SELECT_KEYS) {
        const chunk = keys.slice(i, i + SELECT_KEYS)
        const rows = open()
          .query<{ key: string; value: Uint8Array }, Array<string | number>>(
            `SELECT key, value FROM "${table}" WHERE key IN (${chunk.map((_, n) => `?${n + 2}`).join(", ")}) AND (expires IS NULL OR expires > ?1)`,
          )
          .all(now, ...chunk)
        for (const row of rows) found.set(row.key, new Uint8Array(row.value))
      }
      return keys.map((key) => found.get(key))
    },
    async setItems(items) {
      open().transaction(() => {
        for (const item of items) {
          if (item.value === undefined) open().query(`DELETE FROM "${table}" WHERE key = ?1`).run(item.key)
          else upsert(item.key, item.value, item.expires)
        }
      })()
    },
    hasItem: async (key) => read(key) !== undefined,
    async removeItem(key) {
      open().query(`DELETE FROM "${table}" WHERE key = ?1`).run(key)
    },
    async getKeys(prefix) {
      return open()
        .query<{ key: string }, [string, number]>(`SELECT key FROM "${table}" WHERE ${under} AND ${live} ORDER BY key`)
        .all(prefix, Date.now())
        .map((row) => row.key)
    },
    async clear(prefix) {
      open().query(`DELETE FROM "${table}" WHERE ${under}`).run(prefix)
    },
    async getMeta(key) {
      const row = open()
        .query<{ size: number; expires: number | null; mtime: number | null }, [string, number]>(
          `SELECT length(value) AS size, expires, mtime FROM "${table}" WHERE key = ?1 AND ${live}`,
        )
        .get(key, Date.now())
      if (!row) return undefined
      return {
        size: row.size,
        ...(row.mtime === null ? {} : { mtime: new Date(row.mtime) }),
        ...(row.expires === null ? {} : { expires: row.expires }),
      }
    },
    async increment(key, by, expires) {
      const row = open()
        .query<{ value: string }, [string, number, number | null, number]>(
          `INSERT INTO "${table}" (key, value, expires, mtime) VALUES (?1, CAST(CAST(?2 AS INTEGER) AS BLOB), ?3, ?4)
           ON CONFLICT(key) DO UPDATE SET
             value = CAST(CASE WHEN ${expired} THEN CAST(?2 AS INTEGER) ELSE CAST(CAST(value AS TEXT) AS INTEGER) + CAST(?2 AS INTEGER) END AS BLOB),
             expires = CASE WHEN ${expired} THEN ?3 ELSE expires END,
             mtime = ?4
           WHERE ${expired} OR (${integer} AND ${safe})
           RETURNING CAST(value AS TEXT) AS value`,
        )
        .get(key, by, expires ?? null, Date.now())
      return row ? Number(row.value) : undefined
    },
    async dispose() {
      disposed = true
      db?.close()
      db = undefined
    },
  })
  return leasedDriver(driver, {
    shared: true,
    async acquire(key, holder, expires) {
      return (
        open()
          .query<{ held: number }, [string, Uint8Array, number, number]>(
            `INSERT INTO "${table}" (key, value, expires, mtime) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires = excluded.expires, mtime = excluded.mtime
             WHERE ${expired}
             RETURNING 1 AS held`,
          )
          .get(key, encoder.encode(holder), expires, Date.now()) !== null
      )
    },
    async release(key, holder) {
      return (
        open()
          .query<{ gone: number }, [string, Uint8Array]>(
            `DELETE FROM "${table}" WHERE key = ?1 AND value = ?2 RETURNING 1 AS gone`,
          )
          .get(key, encoder.encode(holder)) !== null
      )
    },
  })
}

export default sqliteDriver
