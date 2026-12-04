import { Database as SQLite, type SQLQueryBindings } from "bun:sqlite"
import { SQL } from "bun"
import { mysqlStatements } from "../runtime/migrate.ts"
import type { DatabaseClient } from "../types.ts"

/** A driver over `bun:sqlite` that takes `$n` placeholders, as a Postgres driver does, and `?`; one connection, so `reserve` gives it. */
export function fakeSqliteClient(): DatabaseClient & { ended: boolean } {
  const db = new SQLite(":memory:", { strict: true })
  const query: DatabaseClient["query"] = async (text, params) => {
    const statement = db.query<Record<string, unknown>, SQLQueryBindings[]>(text.replace(/\$(\d+)/g, "?$1"))
    const values = params as SQLQueryBindings[]
    if (statement.columnNames.length) return { rows: statement.all(...values) }
    const { changes, lastInsertRowid } = statement.run(...values)
    return { rows: [], changes, lastInsertId: Number(lastInsertRowid) }
  }
  const client = {
    ended: false,
    query,
    reserve: async () => ({ query, release() {} }),
    async end() {
      client.ended = true
      db.close()
    },
  }
  return client
}

/*
 * The fakes below stand in for `pg` 8 and `mysql2` 3, which are not installed: each is the part of the library's API the samples
 * call, over `Bun.SQL`, with the library's own handling of values and results as far as it is known without its source.
 */

/** `pg`'s `QueryResult`. */
export interface QueryResult {
  rows: Record<string, unknown>[]
  rowCount: number | null
}

/** `pg`'s `PoolClient`: `query` resolves to one `QueryResult` per statement, a list when the text holds several. */
export interface PoolClient {
  query(text: string, values?: unknown[]): Promise<QueryResult>
  /** An error (or `true`) destroys the connection instead of returning it to the pool. */
  release(error?: Error | boolean): void
}

/** `pg`'s `Pool`. */
export interface Pool {
  query(text: string, values?: unknown[]): Promise<QueryResult>
  connect(): Promise<PoolClient>
  end(): Promise<void>
}

/** `mysql2`'s `ResultSetHeader`: what a write resolves to. */
export interface ResultSetHeader {
  affectedRows: number
  /** A string above `Number.MAX_SAFE_INTEGER` with `supportBigNumbers`. */
  insertId: number | string
}

type MysqlResult = [Record<string, unknown>[] | ResultSetHeader, unknown]

/** `mysql2/promise`'s `PoolConnection`. */
export interface PoolConnection {
  /** Text protocol: `values` are escaped into the text on the client, one per `?`, quotes or not. */
  query(sql: string, values?: unknown[]): Promise<MysqlResult>
  /** A server-side prepared statement: `values` are bound, never put in the text. */
  execute(sql: string, values?: unknown[]): Promise<MysqlResult>
  release(): void
  /** Closes the connection instead of returning it to the pool. */
  destroy(): void
}

/** `mysql2/promise`'s `Pool`. */
export interface MysqlPool {
  query(sql: string, values?: unknown[]): Promise<MysqlResult>
  execute(sql: string, values?: unknown[]): Promise<MysqlResult>
  getConnection(): Promise<PoolConnection>
  end(): Promise<void>
}

const pad = (value: number, size = 2) => String(value).padStart(size, "0")

/** `pg`'s `dateToString`: local time with its offset. */
function pgDate(date: Date): string {
  const offset = -date.getTimezoneOffset()
  const sign = offset >= 0 ? "+" : "-"
  const local = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
  return `${local}${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`
}

/** `pg`'s array literal: `{1,"a b",NULL}`. */
function pgArray(values: readonly unknown[]): string {
  const item = (value: unknown): string => {
    if (value === null || value === undefined) return "NULL"
    if (Array.isArray(value)) return pgArray(value)
    const text = String(pgValue(value))
    return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`
  }
  return `{${values.map(item).join(",")}}`
}

/** `pg`'s `prepareValue`: every value goes as untyped text, which the server reads in its context, except bytes. */
function pgValue(value: unknown): unknown {
  if (value === null || value === undefined) return null
  if (ArrayBuffer.isView(value)) return Buffer.from(value.buffer, value.byteOffset, value.byteLength)
  if (value instanceof Date) return pgDate(value)
  if (Array.isArray(value)) return pgArray(value)
  if (typeof value === "object") return JSON.stringify(value)
  return String(value)
}

/** A `pg` `Pool` over `Bun.SQL`: text parameters, the simple protocol without values, and a list of results for several statements. */
export function fakePgPool(url: string): Pool & { released: Array<Error | boolean | undefined> } {
  const sql = new SQL(url)
  const resultOf = (rows: Record<string, unknown>[] & { count?: number }): QueryResult => ({
    rows: [...rows],
    rowCount: rows.count ?? null,
  })
  const on =
    (client: SQL) =>
    async (text: string, values: unknown[] = []): Promise<QueryResult> => {
      if (values.length) return resultOf(await client.unsafe(text, values.map(pgValue)))
      const result = await client.unsafe(text).simple()
      // Several statements: Bun resolves to a list of results, as pg does.
      return (
        Array.isArray(result[0])
          ? (result as unknown as Array<Record<string, unknown>[]>).map(resultOf)
          : resultOf(result)
      ) as QueryResult
    }
  const released: Array<Error | boolean | undefined> = []
  return {
    released,
    query: on(sql),
    async connect() {
      const reserved = await sql.reserve()
      return {
        query: on(reserved),
        release(error) {
          released.push(error)
          if (error) void reserved.close()
          else void reserved.release()
        },
      }
    },
    end: () => sql.close(),
  }
}

/** `sqlstring.escape`: a value as SQL text. A `Uint8Array` that is not a `Buffer` is an object: its keys become `key` = value pairs. */
function escape(value: unknown): string {
  if (value === null || value === undefined) return "NULL"
  if (typeof value === "boolean") return value ? "true" : "false"
  if (typeof value === "number" || typeof value === "bigint") return String(value)
  if (value instanceof Date) return `'${mysqlDate(value)}'`
  if (Buffer.isBuffer(value)) return `X'${value.toString("hex")}'`
  if (Array.isArray(value)) return value.map(escape).join(", ")
  if (typeof value === "object")
    return Object.entries(value)
      .map(([key, item]) => `\`${key}\` = ${escape(item)}`)
      .join(", ")
  return `'${String(value).replace(/[\0\b\t\n\r\x1a"'\\]/g, (char) => `\\${char === "\0" ? "0" : char}`)}'`
}

/** `sqlstring.format`: each `?` takes the next value, inside quotes too. */
function format(sql: string, values: unknown[]): string {
  let index = 0
  return sql.replace(/\?+/g, (match) => (match.length === 1 && index < values.length ? escape(values[index++]) : match))
}

/** `mysql2`'s `timezone: "local"`: a `Date` is written and read as local wall time. */
function mysqlDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}

/** `mysql2`'s binary protocol value: a `Date` in local time, a `Buffer` as bytes, any other object as JSON. */
function mysqlParam(value: unknown): unknown {
  if (value === undefined)
    throw new TypeError("Bind parameters must not contain undefined. To pass SQL NULL specify JS null")
  if (value === null || typeof value !== "object" || Buffer.isBuffer(value)) return value
  if (value instanceof Date) return mysqlDate(value)
  return JSON.stringify(value)
}

const LONGLONG = 8
const DATES = new Set([7, 10, 12])

/** A `mysql2/promise` `Pool` over `Bun.SQL`, its pool options as given: `supportBigNumbers` reads a BIGINT above 2^53 as a string. */
export function fakeMysqlPool(
  url: string,
  { supportBigNumbers = false }: { supportBigNumbers?: boolean } = {},
): MysqlPool & { destroyed: number } {
  // mysql2 sets CLIENT_FOUND_ROWS: affectedRows counts the rows an UPDATE matched.
  const sql = new SQL(url, { foundRows: true })
  const big = (value: unknown) => {
    if (typeof value !== "string" && typeof value !== "bigint") return value
    const number = Number(value)
    return supportBigNumbers && !Number.isSafeInteger(number) ? String(value) : number
  }
  const resultOf = (result: Record<string, unknown>[] & SQL.ResultMetadata): MysqlResult => {
    if (!result.columns?.length) {
      return [
        { affectedRows: result.affectedRows, insertId: big(result.lastInsertRowid ?? 0) as number | string },
        undefined,
      ]
    }
    const rows = [...result].map((row) => {
      const out = { ...row }
      for (const column of result.columns!) {
        const value = out[column.name]
        if (column.type === LONGLONG) out[column.name] = big(value)
        else if (DATES.has(column.type) && value instanceof Date) {
          out[column.name] = new Date(
            value.getUTCFullYear(),
            value.getUTCMonth(),
            value.getUTCDate(),
            value.getUTCHours(),
            value.getUTCMinutes(),
            value.getUTCSeconds(),
            value.getUTCMilliseconds(),
          )
        }
      }
      return out
    })
    return [rows, result.columns]
  }
  const on = (client: SQL) => ({
    async query(text: string, values: unknown[] = []): Promise<MysqlResult> {
      const formatted = values.length ? format(text, values) : text
      // multipleStatements is off by default.
      if (mysqlStatements(formatted).length > 1)
        throw Object.assign(new Error("You have an error in your SQL syntax"), { code: "ER_PARSE_ERROR" })
      return resultOf((await client.unsafe(formatted).simple()) as never)
    },
    async execute(text: string, values: unknown[] = []): Promise<MysqlResult> {
      return resultOf((await client.unsafe(text, values.map(mysqlParam))) as never)
    },
  })
  const pool = {
    destroyed: 0,
    ...on(sql),
    async getConnection(): Promise<PoolConnection> {
      const reserved = await sql.reserve()
      return {
        ...on(reserved),
        release: () => void reserved.release(),
        destroy() {
          pool.destroyed++
          void reserved.close()
        },
      }
    },
    end: () => sql.close(),
  }
  return pool
}
