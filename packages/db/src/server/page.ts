import { createError } from "hamur/server"
import type { CursorPage, OffsetPage } from "hamur/server"
import { createSqlFragment, fromBase64Url, toBase64Url, DiagnosticError } from "hamur/server/internal"
import { onRefused } from "../runtime/query.ts"
import type { Dialect, SqlFragment } from "../types.ts"
import { HAMUR_E5526 } from "../diagnostics/HAMUR_E5526.ts"
import { HAMUR_E5551 } from "../diagnostics/HAMUR_E5551.ts"
import { HAMUR_E5552 } from "../diagnostics/HAMUR_E5552.ts"
import { HAMUR_E5568 } from "../diagnostics/HAMUR_E5568.ts"
import { HAMUR_E5569 } from "../diagnostics/HAMUR_E5569.ts"
import { HAMUR_E5570 } from "../diagnostics/HAMUR_E5570.ts"

type Direction = "asc" | "desc"
type KeyValue = string | number | boolean | bigint | null
type Key = KeyValue[]

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$/

interface Column {
  segments: string[]
  name: string
  direction: Direction
}

function columnsOf(orderBy: ReadonlyArray<readonly [column: string, direction: Direction]>): Column[] {
  if (orderBy.length === 0)
    throw new DiagnosticError(HAMUR_E5552, { subject: "cursorQuery orderBy", requirement: "at least one column" })
  return orderBy.map(([column, direction]) => {
    if (typeof column !== "string" || !IDENTIFIER.test(column))
      throw new DiagnosticError(HAMUR_E5551, {
        subject: "cursorQuery orderBy column",
        value: JSON.stringify(column),
        expected: "an identifier",
      })
    if (direction !== "asc" && direction !== "desc")
      throw new DiagnosticError(HAMUR_E5526, {
        subject: `cursorQuery orderBy direction of "${column}"`,
        expected: '"asc" or "desc"',
      })
    const segments = column.split(".")
    return { segments, name: segments[segments.length - 1]!, direction }
  })
}

export const quote = (dialect: Dialect, segments: string[]) =>
  segments.map((segment) => (dialect === "mysql" ? `\`${segment}\`` : `"${segment}"`)).join(".")

function badCursor(cause?: unknown) {
  return createError({
    status: 400,
    message: "Validation failed",
    data: { issues: [{ in: "query", path: ["cursor"], message: "cursor must be a cursor this API returned" }] },
    ...(cause === undefined ? {} : { cause }),
  })
}

/** How a server refuses a value that does not fit its column: SQLSTATE on postgres, 1525 (incorrect date or time) on mysql. */
const WRONG_KIND = new Set<unknown>(["22P02", "22P03", "22003", "22007", "22008", "22021", "42883", 1525])

/** `Bun.SQL` gives the SQLSTATE as `errno`, the postgres clients as `code`. */
function wrongKind(error: unknown): unknown {
  const { code, errno } = (error ?? {}) as { code?: unknown; errno?: unknown }
  return WRONG_KIND.has(errno) || WRONG_KIND.has(code) ? badCursor(error) : error
}

function decode(cursor: string, length: number): Key {
  let key: unknown
  try {
    const bytes = fromBase64Url(cursor)
    if (!bytes) throw badCursor()
    key = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))
  } catch {
    throw badCursor()
  }
  if (!Array.isArray(key) || key.length !== length) throw badCursor()
  return key.map((value) => {
    if (value === null || typeof value === "string" || typeof value === "boolean") return value
    if (typeof value === "number" && Number.isFinite(value)) return value
    if (isBigintTag(value)) return BigInt(value.bigint)
    throw badCursor()
  })
}

function isBigintTag(value: unknown): value is { bigint: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false
  const keys = Object.keys(value)
  const text = (value as { bigint?: unknown }).bigint
  return keys.length === 1 && keys[0] === "bigint" && typeof text === "string" && /^-?\d{1,40}$/.test(text)
}

function keyValue(column: string, value: unknown): KeyValue {
  if (value === null) return null
  if (value instanceof Date) throw new DiagnosticError(HAMUR_E5568, { column })
  if (typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value)))
    return value
  if (typeof value === "bigint") return value
  throw new DiagnosticError(HAMUR_E5569, { column })
}

function keyOf(columns: Column[], row: Record<string, unknown>): Key {
  return columns.map(({ name }) => {
    if (!(name in row) || row[name] === undefined) throw new DiagnosticError(HAMUR_E5570, { name })
    return keyValue(name, row[name])
  })
}

function keyset(columns: Column[], key: Key, dialect: Dialect, firstIndex: number) {
  const values: Key = []
  const bind = (value: string | number | boolean | bigint) => {
    if (dialect === "sqlite" && typeof value === "bigint" && BigInt.asIntN(64, value) !== value) throw badCursor()
    values.push(value)
    return dialect === "postgres" ? `$${firstIndex + values.length - 1}` : "?"
  }
  const nullsLow = dialect !== "postgres"
  const equal = (name: string, value: KeyValue) => (value === null ? `${name} IS NULL` : `${name} = ${bind(value)}`)
  const after = (name: string, direction: Direction, value: KeyValue) => {
    const ascending = direction === "asc"
    if (value === null) return ascending === nullsLow ? `${name} IS NOT NULL` : "1 = 0"
    const comparison = `${name} ${ascending ? ">" : "<"} ${bind(value)}`
    return ascending !== nullsLow ? `(${comparison} OR ${name} IS NULL)` : comparison
  }
  const terms = columns.map((column, index) => {
    const parts = columns.slice(0, index).map((earlier, at) => equal(quote(dialect, earlier.segments), key[at]))
    parts.push(after(quote(dialect, column.segments), column.direction, key[index]))
    return parts.length === 1 && parts[0]!.startsWith("(") ? parts[0]! : `(${parts.join(" AND ")})`
  })
  return { text: `(${terms.join(" OR ")})`, values }
}

const show = (value: KeyValue) => (typeof value === "bigint" ? value.toString() : JSON.stringify(value))

function warnTies(rows: Array<Record<string, unknown>>, columns: Column[]): void {
  let previous: string | undefined
  for (const row of rows) {
    const key = keyOf(columns, row)
    const text = key.map(show).join(", ")
    if (text === previous) {
      console.warn(`cursorQuery: two rows share the key [${text}]; end orderBy with a unique column`)
      return
    }
    previous = text
  }
}

/** The keyset parts of a page query. */
export function cursorQuery<R extends Record<string, unknown>>(
  input: { cursor?: string; limit: number },
  options: { orderBy: ReadonlyArray<readonly [column: string, direction: Direction]> },
): { where: SqlFragment; orderBy: SqlFragment; limit: number; page(rows: R[]): CursorPage<R> } {
  const columns = columnsOf(options.orderBy)
  if (!Number.isSafeInteger(input.limit) || input.limit < 1)
    throw new DiagnosticError(HAMUR_E5526, { subject: "cursorQuery limit", expected: "an integer from 1" })
  const key = input.cursor === undefined ? undefined : decode(input.cursor, columns.length)
  return {
    where: key
      ? onRefused(
          createSqlFragment((dialect, firstIndex) => keyset(columns, key, dialect, firstIndex)),
          wrongKind,
        )
      : createSqlFragment(() => ({ text: "(1 = 1)", values: [] })),
    orderBy: createSqlFragment((dialect) => ({
      text: columns
        .map((column) => `${quote(dialect, column.segments)} ${column.direction === "asc" ? "ASC" : "DESC"}`)
        .join(", "),
      values: [],
    })),
    limit: input.limit + 1,
    page(rows) {
      if (import.meta.dev) warnTies(rows, columns)
      if (rows.length <= input.limit) return { items: rows, nextCursor: null }
      const items = rows.slice(0, input.limit)
      const last = items[items.length - 1]!
      const encoded = toBase64Url(
        new TextEncoder().encode(
          JSON.stringify(keyOf(columns, last), (_name, value) =>
            typeof value === "bigint" ? { bigint: value.toString() } : value,
          ),
        ),
      )
      return { items, nextCursor: encoded }
    },
  }
}

/** The `limit`, `offset` and page of an offset-paginated query. */
export function offsetQuery<R>(input: { page: number; perPage: number }): {
  limit: number
  offset: number
  page(rows: R[], total: number): OffsetPage<R>
} {
  if (!Number.isSafeInteger(input.page) || input.page < 1)
    throw new DiagnosticError(HAMUR_E5526, { subject: "offsetQuery page", expected: "an integer from 1" })
  if (!Number.isSafeInteger(input.perPage) || input.perPage < 1)
    throw new DiagnosticError(HAMUR_E5526, { subject: "offsetQuery perPage", expected: "an integer from 1" })
  return {
    limit: input.perPage,
    offset: (input.page - 1) * input.perPage,
    page: (rows, total) => ({
      items: rows,
      page: input.page,
      perPage: input.perPage,
      total,
      pages: Math.ceil(total / input.perPage),
    }),
  }
}
