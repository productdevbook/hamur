import { leasedDriver, namedDriver, DiagnosticError } from "hamur/server/internal"
import { outsideTransaction } from "../runtime/database.ts"
import type { Database, Dialect, Transaction } from "../types.ts"
import { HAMUR_E5572 } from "../diagnostics/HAMUR_E5572.ts"
import { HAMUR_E5573 } from "../diagnostics/HAMUR_E5573.ts"

export interface DbStorageOptions {
  /** Connection name of `db.connections` (default `"default"`). */
  connection?: string
  /** Table name (default `hamur_storage`). */
  table?: string
}

/** The storage driver (`StorageDriver` of `hamur/server`) with every optional method this driver implements. */
export interface DbStorageDriver {
  getItem(key: string): Promise<Uint8Array | undefined>
  setItem(key: string, value: Uint8Array, expires?: number): Promise<void>
  hasItem(key: string): Promise<boolean>
  removeItem(key: string): Promise<void>
  getKeys(prefix: string): Promise<string[]>
  clear(prefix: string): Promise<void>
  getItems(keys: string[]): Promise<Array<Uint8Array | undefined>>
  setItems(items: Array<{ key: string; value: Uint8Array | undefined; expires?: number }>): Promise<void>
  getMeta(key: string): Promise<{ size?: number; mtime?: Date; expires?: number } | undefined>
  increment(key: string, by: number, expires?: number): Promise<number | undefined>
}

type Runner = Pick<Database, "sql" | "first" | "run">
type Statement = { sql: string; params: unknown[] }

const encoder = new TextEncoder()
const decoder = new TextDecoder()
/** D1 allows 100 bound parameters in one statement. */
const KEYS_PER_SELECT: Record<Dialect, number> = { sqlite: 90, postgres: 1000, mysql: 1000 }
const SAFE = Number.MAX_SAFE_INTEGER
const INTEGER = /^(0|-?[1-9][0-9]*)$/
/** Bytes of a stored key on every dialect: the mount's part, the key and the `$` of its metadata record. */
export const MAX_KEY_BYTES = 1024
const RETRIES = 5
/** One write in this many also deletes up to `SWEEP_ROWS` expired rows. */
const SWEEP_EVERY = 128
const SWEEP_ROWS = 100

const bytes = (value: unknown): Uint8Array => new Uint8Array(value as ArrayLike<number>)
const text = (value: unknown): string => (typeof value === "string" ? value : decoder.decode(bytes(value)))
const escapeLike = (value: string): string => value.replace(/[!%_]/g, "!$&")

/** SQLSTATE 40P01 and 40001 on Postgres, error 1213 on MySQL, by the code the server sent. */
function isDeadlock(error: unknown): boolean {
  const code = (error as { errno?: unknown })?.errno
  return code === "40P01" || code === "40001" || code === 1213 || code === "1213"
}

const pause = (attempt: number) => new Promise<void>((resolve) => setTimeout(resolve, Math.random() * 10 * attempt))

/** Runs `work`, again after a deadlock the server broke (its transaction rolled back whole), up to `RETRIES` times. */
async function retrying<T>(work: () => PromiseLike<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work()
    } catch (error) {
      if (attempt >= RETRIES || !isDeadlock(error)) throw error
      await pause(attempt)
    }
  }
}

/** A statement written with `?` for every value, whichever the dialect; `Database` turns them into its own placeholders. */
function template(sql: string): TemplateStringsArray {
  const parts = sql.split("?")
  return Object.assign(parts, { raw: parts })
}

const all = <T>(run: Runner, { sql, params }: Statement) => run.sql<T>(template(sql), ...(params as never[]))
const first = <T>(run: Runner, { sql, params }: Statement) => run.first<T>(template(sql), ...(params as never[]))
const exec = (run: Runner, { sql, params }: Statement) => run.run(template(sql), ...(params as never[]))

/**
 * One table, `(key, value, expires, mtime)` (`BYTEA` and `BIGINT` on postgres, a binary `key` and `LONGBLOB` on mysql),
 * written in the SQL of the connection's dialect; the table is created at first use. A mount's keys are stored as
 * `<mount>|<key>`, so mounts that share a table never see each other's rows.
 */
export function dbStorageDriver(
  database: () => Database,
  options: DbStorageOptions = {},
  mount?: string,
): DbStorageDriver {
  const table = options.table ?? "hamur_storage"
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) throw new DiagnosticError(HAMUR_E5572, { table: JSON.stringify(table) })
  const base = mount === undefined ? "" : `${mount.replace(/[%|]/g, (char) => (char === "%" ? "%25" : "%7C"))}|`
  let ready: Promise<Database> | undefined
  let writes = 0

  const open = (): Promise<Database> =>
    (ready ??= (async () => {
      const db = database()
      const { t, key, value, expires, mtime } = names(db.dialect)
      const types: Record<Dialect, [string, string, string]> = {
        sqlite: ["TEXT", "BLOB", "INTEGER"],
        postgres: ["TEXT", "BYTEA", "BIGINT"],
        mysql: [`VARBINARY(${MAX_KEY_BYTES})`, "LONGBLOB", "BIGINT"],
      }
      const [keyType, valueType, numberType] = types[db.dialect]
      try {
        await db.exec(
          `CREATE TABLE IF NOT EXISTS ${t} (${key} ${keyType} NOT NULL PRIMARY KEY, ${value} ${valueType} NOT NULL, ${expires} ${numberType}, ${mtime} ${numberType})`,
        )
      } catch (error) {
        // two processes creating the table at once: the loser fails on the catalog, and the table is there
        try {
          await db.exec(`SELECT 1 FROM ${t} WHERE 1 = 0`)
        } catch {
          throw error
        }
      }
      await createIndex(db)
      return db
    })().catch((error: unknown) => {
      ready = undefined
      throw error
    }))

  const indexName = `${table}_expires_idx`.slice(0, 63)

  /** An index on `expires`, for the sweep; D1 takes it as SQLite does. MySQL has no `IF NOT EXISTS`, and Postgres can fail on the catalog when two processes race, so a failure passes when the index is there. */
  async function createIndex(db: Database): Promise<void> {
    const { t, expires } = names(db.dialect)
    const quote = db.dialect === "mysql" ? "`" : '"'
    const create = `CREATE INDEX ${db.dialect === "mysql" ? "" : "IF NOT EXISTS "}${quote}${indexName}${quote} ON ${t} (${expires})`
    try {
      await db.exec(create)
    } catch (error) {
      const found =
        db.dialect === "postgres"
          ? await first(db, {
              sql: "SELECT 1 AS found FROM pg_indexes WHERE tablename = ? AND indexname = ?",
              params: [table, indexName],
            })
          : db.dialect === "mysql"
            ? await first(db, {
                sql: "SELECT 1 AS found FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = ? AND index_name = ?",
                params: [table, indexName],
              })
            : undefined
      if (!found) throw error
    }
  }

  function names(dialect: Dialect) {
    const quote = dialect === "mysql" ? "`" : '"'
    return {
      t: `${quote}${table}${quote}`,
      key: `${quote}key${quote}`,
      value: `${quote}value${quote}`,
      expires: `${quote}expires${quote}`,
      mtime: `${quote}mtime${quote}`,
    }
  }

  /** The row key of `key`, refused when it or its `<key>$` record would not fit. */
  function rowKey(key: string): string {
    const full = base + key
    const size = encoder.encode(full).length + (key.endsWith("$") ? 0 : 1)
    if (size > MAX_KEY_BYTES) {
      const shown = key.length > 40 ? `${key.slice(0, 40)}…` : key
      throw new DiagnosticError(HAMUR_E5573, { value: JSON.stringify(shown), size, MAX_KEY_BYTES })
    }
    return full
  }

  /** `WHERE` for the rows of this mount equal to `prefix` or below it. */
  function under(dialect: Dialect, prefix: string): Statement {
    const { key } = names(dialect)
    if (prefix === "") {
      if (base === "") return { sql: "1 = 1", params: [] }
      if (dialect === "sqlite") return { sql: `substr(${key}, 1, ?) = ?`, params: [[...base].length, base] }
      return { sql: `${key} LIKE ? ESCAPE '!'`, params: [`${escapeLike(base)}%`] }
    }
    const full = base + prefix
    if (prefix.endsWith(":")) {
      if (dialect === "sqlite") return { sql: `substr(${key}, 1, ?) = ?`, params: [[...full].length, full] }
      return { sql: `${key} LIKE ? ESCAPE '!'`, params: [`${escapeLike(full)}%`] }
    }
    // SQLite's LIKE ignores case; its substr compares exactly
    if (dialect === "sqlite")
      return { sql: `(${key} = ? OR substr(${key}, 1, ?) = ?)`, params: [full, [...full].length + 1, `${full}:`] }
    return { sql: `(${key} = ? OR ${key} LIKE ? ESCAPE '!')`, params: [full, `${escapeLike(full)}:%`] }
  }

  function upsert(dialect: Dialect, key: string, value: Uint8Array, expires: number | undefined): Statement {
    const { t, key: k, value: v, expires: e, mtime: m } = names(dialect)
    const head = `INSERT INTO ${t} (${k}, ${v}, ${e}, ${m}) VALUES (?, ?, ?, ?)`
    const params = [rowKey(key), value, expires ?? null, Date.now()]
    if (dialect === "mysql")
      return {
        sql: `${head} ON DUPLICATE KEY UPDATE ${v} = VALUES(${v}), ${e} = VALUES(${e}), ${m} = VALUES(${m})`,
        params,
      }
    return {
      sql: `${head} ON CONFLICT (${k}) DO UPDATE SET ${v} = EXCLUDED.${v}, ${e} = EXCLUDED.${e}, ${m} = EXCLUDED.${m}`,
      params,
    }
  }

  function removal(dialect: Dialect, key: string): Statement {
    const { t, key: k } = names(dialect)
    return { sql: `DELETE FROM ${t} WHERE ${k} = ?`, params: [base + key] }
  }

  /** After a write, now and then: deletes a bounded number of expired rows, whoever's they are; a failing sweep is not the write's failure. */
  async function sweep(db: Database): Promise<void> {
    if (++writes % SWEEP_EVERY !== 0) return
    const { t, key: k, expires: e } = names(db.dialect)
    try {
      await exec(db, {
        sql: `DELETE FROM ${t} WHERE ${k} IN (SELECT ${k} FROM (SELECT ${k} FROM ${t} WHERE ${e} <= ? LIMIT ${SWEEP_ROWS}) AS expired)`,
        params: [Date.now()],
      })
    } catch {}
  }

  async function read(key: string): Promise<Uint8Array | undefined> {
    const db = await open()
    const { t, key: k, value, expires } = names(db.dialect)
    const row = await first<{ value: unknown; expires: unknown }>(db, {
      sql: `SELECT ${value} AS value, ${expires} AS expires FROM ${t} WHERE ${k} = ?`,
      params: [base + key],
    })
    if (!row) return undefined
    if (row.expires !== null && Number(row.expires) <= Date.now()) {
      await exec(db, { sql: `DELETE FROM ${t} WHERE ${k} = ? AND ${expires} <= ?`, params: [base + key, Date.now()] })
      return undefined
    }
    return bytes(row.value)
  }

  async function incrementInSql(
    db: Database,
    key: string,
    by: number,
    expires: number | undefined,
  ): Promise<number | undefined> {
    const { t, key: k, value: v, expires: e, mtime: m } = names(db.dialect)
    const now = Date.now()
    const params: unknown[] = []
    const $ = (value: unknown): string => (params.push(value), "?")
    if (db.dialect === "sqlite") {
      const expired = () => `(${e} IS NOT NULL AND ${e} <= ${$(now)})`
      const old = `CAST(CAST(${v} AS TEXT) AS INTEGER)`
      // BETWEEN, not abs(): abs of the smallest 64-bit integer raises "integer overflow"
      const row = await first<{ value: string }>(db, {
        sql: `INSERT INTO ${t} (${k}, ${v}, ${e}, ${m}) VALUES (${$(rowKey(key))}, CAST(CAST(${$(by)} AS INTEGER) AS BLOB), ${$(expires ?? null)}, ${$(now)})
         ON CONFLICT (${k}) DO UPDATE SET
           ${v} = CAST(CASE WHEN ${expired()} THEN CAST(${$(by)} AS INTEGER) ELSE ${old} + CAST(${$(by)} AS INTEGER) END AS BLOB),
           ${e} = CASE WHEN ${expired()} THEN ${$(expires ?? null)} ELSE ${e} END,
           ${m} = ${$(now)}
         WHERE ${expired()} OR (CAST(${old} AS TEXT) = CAST(${v} AS TEXT) AND ${old} BETWEEN -${SAFE} AND ${SAFE} AND ${old} + CAST(${$(by)} AS INTEGER) BETWEEN -${SAFE} AND ${SAFE})
         RETURNING CAST(${v} AS TEXT) AS value`,
        params,
      })
      return row ? Number(row.value) : undefined
    }
    const old = `encode(${t}.${v}, 'escape')`
    const expired = () => `(${t}.${e} IS NOT NULL AND ${t}.${e} <= CAST(${$(now)} AS BIGINT))`
    // the pattern guards the cast: a CASE is the one place Postgres promises to evaluate in order
    const row = await first<{ value: string }>(db, {
      sql: `INSERT INTO ${t} (${k}, ${v}, ${e}, ${m}) VALUES (${$(rowKey(key))}, ${$(encoder.encode(String(by)))}, CAST(${$(expires ?? null)} AS BIGINT), CAST(${$(now)} AS BIGINT))
       ON CONFLICT (${k}) DO UPDATE SET
         ${v} = CASE WHEN ${expired()} THEN EXCLUDED.${v} ELSE convert_to((${old}::bigint + CAST(${$(by)} AS BIGINT))::text, 'UTF8') END,
         ${e} = CASE WHEN ${expired()} THEN EXCLUDED.${e} ELSE ${t}.${e} END,
         ${m} = EXCLUDED.${m}
       WHERE ${expired()} OR (CASE WHEN octet_length(${t}.${v}) <= 18 AND ${old} ~ '^(0|(-|)[1-9][0-9]*)$' THEN ${old}::bigint BETWEEN -${SAFE} AND ${SAFE} AND ${old}::bigint + CAST(${$(by)} AS BIGINT) BETWEEN -${SAFE} AND ${SAFE} ELSE FALSE END)
       RETURNING encode(${t}.${v}, 'escape') AS value`,
      params,
    })
    return row ? Number(row.value) : undefined
  }

  async function incrementLocked(
    db: Database,
    key: string,
    by: number,
    expires: number | undefined,
  ): Promise<number | undefined> {
    const { t, key: k, value: v, expires: e, mtime: m } = names(db.dialect)
    const stored = rowKey(key)
    for (let attempt = 1; ; attempt++) {
      try {
        const result = await db.transaction(async (tx: Transaction) => {
          const now = Date.now()
          // the row is made first, so the locking read below finds one: without a row it locks a gap, and two callers deadlock
          await exec(tx, {
            sql: `INSERT INTO ${t} (${k}, ${v}, ${e}, ${m}) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE ${k} = ${k}`,
            params: [stored, encoder.encode("0"), expires ?? null, now],
          })
          const row = await first<{ value: unknown; expires: unknown }>(tx, {
            sql: `SELECT ${v} AS value, ${e} AS expires FROM ${t} WHERE ${k} = ? FOR UPDATE`,
            params: [stored],
          })
          if (!row) return "retry" as const
          const expired = row.expires !== null && Number(row.expires) <= now
          const current = expired ? "0" : text(row.value)
          if (!INTEGER.test(current) || Math.abs(Number(current)) > SAFE || Math.abs(Number(current) + by) > SAFE)
            return undefined
          const next = Number(current) + by
          const kept = expired ? (expires ?? null) : row.expires === null ? null : Number(row.expires)
          await exec(tx, {
            sql: `UPDATE ${t} SET ${v} = ?, ${e} = ?, ${m} = ? WHERE ${k} = ?`,
            params: [encoder.encode(String(next)), kept, now, stored],
          })
          return next
        })
        if (result !== "retry") return result
        if (attempt >= RETRIES)
          throw new Error(
            `db storage: the row of ${JSON.stringify(key)} was removed ${RETRIES} times while it was incremented`,
          )
      } catch (error) {
        if (attempt >= RETRIES || !isDeadlock(error)) throw error
        await pause(attempt)
      }
    }
  }

  async function take(db: Database, key: string, holder: string, expires: number): Promise<boolean> {
    const { t, key: k, value: v, expires: e, mtime: m } = names(db.dialect)
    const now = Date.now()
    const stored = rowKey(key)
    const row = [stored, encoder.encode(holder), expires, now]
    const insert = `INSERT INTO ${t} (${k}, ${v}, ${e}, ${m}) VALUES (?, ?, ?, ?)`
    if (db.dialect !== "mysql")
      return !!(await first(db, {
        sql: `${insert} ON CONFLICT (${k}) DO UPDATE SET ${v} = EXCLUDED.${v}, ${e} = EXCLUDED.${e}, ${m} = EXCLUDED.${m} WHERE ${t}.${e} <= ? RETURNING 1 AS held`,
        params: [...row, now],
      }))
    // MySQL assigns from left to right, so the expiry, which every part tests, changes last.
    const sql = `${insert} ON DUPLICATE KEY UPDATE ${[v, m, e].map((column) => `${column} = IF(${e} <= ?, VALUES(${column}), ${column})`).join(", ")}`
    await retrying(() => exec(db, { sql, params: [...row, now, now, now] }))
    const kept = await first<{ value: unknown }>(db, {
      sql: `SELECT ${v} AS value FROM ${t} WHERE ${k} = ?`,
      params: [stored],
    })
    return !!kept && text(kept.value) === holder
  }

  const driver: DbStorageDriver = {
    getItem: (key) => read(key),
    async setItem(key, value, expires) {
      const db = await open()
      await exec(db, upsert(db.dialect, key, value, expires))
      await sweep(db)
    },
    async hasItem(key) {
      return (await read(key)) !== undefined
    },
    async removeItem(key) {
      const db = await open()
      await exec(db, removal(db.dialect, key))
    },
    async getKeys(prefix) {
      const db = await open()
      const { t, key: k, expires: e } = names(db.dialect)
      const where = under(db.dialect, prefix)
      const rows = await all<{ key: unknown }>(db, {
        sql: `SELECT ${k} AS ${k} FROM ${t} WHERE ${where.sql} AND (${e} IS NULL OR ${e} > ?) ORDER BY ${k}`,
        params: [...where.params, Date.now()],
      })
      return rows.map((row) => text(row.key).slice(base.length))
    },
    async clear(prefix) {
      const db = await open()
      const where = under(db.dialect, prefix)
      await exec(db, { sql: `DELETE FROM ${names(db.dialect).t} WHERE ${where.sql}`, params: where.params })
    },
    async getItems(keys) {
      const db = await open()
      const { t, key: k, value: v, expires: e } = names(db.dialect)
      const found = new Map<string, Uint8Array>()
      const now = Date.now()
      const size = KEYS_PER_SELECT[db.dialect]
      for (let i = 0; i < keys.length; i += size) {
        const chunk = keys.slice(i, i + size).map((key) => base + key)
        const rows = await all<{ key: unknown; value: unknown }>(db, {
          sql: `SELECT ${k} AS ${k}, ${v} AS value FROM ${t} WHERE ${k} IN (${chunk.map(() => "?").join(", ")}) AND (${e} IS NULL OR ${e} > ?)`,
          params: [...chunk, now],
        })
        for (const row of rows) found.set(text(row.key), bytes(row.value))
      }
      return keys.map((key) => found.get(base + key))
    },
    async setItems(items) {
      if (!items.length) return
      const db = await open()
      // a later item of a key wins; sorted by key, so two callers that overlap lock rows in one order
      const last = new Map<string, (typeof items)[number]>()
      for (const item of items) last.set(item.key, item)
      const statements = [...last.values()]
        .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
        .map((item) =>
          item.value === undefined
            ? removal(db.dialect, item.key)
            : upsert(db.dialect, item.key, item.value, item.expires),
        )
      await retrying(() => db.batch(statements.map(({ sql, params }) => db.run(template(sql), ...(params as never[])))))
      await sweep(db)
    },
    async getMeta(key) {
      const db = await open()
      const { t, key: k, value: v, expires: e, mtime: m } = names(db.dialect)
      const size = db.dialect === "postgres" ? "octet_length" : "length"
      const row = await first<{ size: unknown; expires: unknown; mtime: unknown }>(db, {
        sql: `SELECT ${size}(${v}) AS size, ${e} AS expires, ${m} AS mtime FROM ${t} WHERE ${k} = ? AND (${e} IS NULL OR ${e} > ?)`,
        params: [base + key, Date.now()],
      })
      if (!row) return undefined
      return {
        size: Number(row.size),
        ...(row.mtime === null ? {} : { mtime: new Date(Number(row.mtime)) }),
        ...(row.expires === null ? {} : { expires: Number(row.expires) }),
      }
    },
    async increment(key, by, expires) {
      const db = await open()
      const next = await (db.dialect === "mysql"
        ? incrementLocked(db, key, by, expires)
        : incrementInSql(db, key, by, expires))
      await sweep(db)
      return next
    },
  }

  /** Every call runs outside the `db.transaction` its caller may be in (see `outsideTransaction`). */
  const outside =
    <A extends unknown[], R>(method: (...args: A) => Promise<R>) =>
    (...args: A): Promise<R> =>
      outsideTransaction(database(), () => method(...args))
  const detached = Object.fromEntries(
    Object.entries(driver).map(([name, method]) => [name, outside(method as (...args: unknown[]) => Promise<unknown>)]),
  ) as unknown as DbStorageDriver
  return leasedDriver(namedDriver("db", detached), {
    shared: true,
    acquire: outside(async (key: string, holder: string, expires: number) => {
      const db = await open()
      const held = await take(db, key, holder, expires)
      await sweep(db)
      return held
    }),
    release: outside(async (key: string, holder: string) => {
      const db = await open()
      const { t, key: k, value: v } = names(db.dialect)
      const sql = `DELETE FROM ${t} WHERE ${k} = ? AND ${v} = ?`
      return (await exec(db, { sql, params: [base + key, encoder.encode(holder)] })).changes === 1
    }),
  })
}
