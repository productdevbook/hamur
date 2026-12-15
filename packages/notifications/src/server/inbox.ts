import type { Database as DbDatabase, Row, SqlFragment as DbSqlFragment } from "@hamur/db"
import type { cursorQuery } from "@hamur/db/server"
import type { CursorPage } from "hamur/server"
import { createSqlFragment, fromBase64Url, DiagnosticError } from "hamur/server/internal"
import { INSERT_COLUMNS, LIST_COLUMNS, type InsertColumn } from "../table.ts"
import type { NotificationName, NotificationRow, Recipient } from "../types.ts"
import { checkRecipient } from "./recipient.ts"
import { HAMUR_E6810 } from "../diagnostics/HAMUR_E6810.ts"

type SqlFragment = DbSqlFragment

/** What is used of `@hamur/db`'s `Database`. */
export type Database = Pick<DbDatabase, "sql" | "run">

/** `cursorQuery` of `@hamur/db/server`. */
export type CursorQuery = typeof cursorQuery

type Owner = Pick<Recipient, "type" | "id">

/** The row of the app's table as the typegen of `@hamur/db` has it, with the columns this package writes. */
type StoredRow = Pick<
  Row<"notifications"> & Record<InsertColumn, string> & { read_at: string | null },
  (typeof LIST_COLUMNS)[number]
>

export interface Inbox {
  /** Adds the row of one delivery; a second run of the delivery leaves the first row as it is. */
  add(delivery: { id: string; name: string; to: Owner; payload: unknown }): Promise<void>
  list(to: Owner, options?: { unread?: boolean; limit?: number; cursor?: string }): Promise<CursorPage<NotificationRow>>
  markRead(to: Owner, ids: readonly string[] | "all"): Promise<number>
}

const ORDER = [
  ["created_at", "desc"],
  ["id", "desc"],
] as const
/** D1 allows 100 bound parameters in one statement. */
const IDS_PER_UPDATE = 90

const isKey = (value: unknown): boolean => typeof value === "string" && !value.includes("\0")

/** postgres fails on a key its text columns cannot be compared with, and a `null` would start over. */
function isRowCursor(cursor: string): boolean {
  try {
    const key: unknown = JSON.parse(new TextDecoder().decode(fromBase64Url(cursor)))
    return Array.isArray(key) && key.every(isKey)
  } catch {
    return false
  }
}

function ownedBy(to: Owner): SqlFragment {
  checkRecipient(to)
  const { type, id } = to
  return createSqlFragment((dialect, first) => {
    if (dialect === "postgres")
      return { text: `recipient_type = $${first} AND recipient_id = $${first + 1}`, values: [type, id] }
    if (dialect === "sqlite") return { text: "recipient_type = ? AND recipient_id = ?", values: [type, id] }
    // the usual collations of mysql find "Ada" for "ada"; the plain comparison is for the index
    const same = (column: string) =>
      `${column} = ? AND CAST(CONVERT(${column} USING utf8mb4) AS BINARY) = CAST(CONVERT(? USING utf8mb4) AS BINARY)`
    return { text: `${same("recipient_type")} AND ${same("recipient_id")}`, values: [type, type, id, id] }
  })
}

const among = (ids: string[]): SqlFragment =>
  createSqlFragment((dialect, first) => ({
    text: ` AND id IN (${ids.map((_, at) => (dialect === "postgres" ? `$${first + at}` : "?")).join(", ")})`,
    values: ids,
  }))

const raw = (text: string): SqlFragment => createSqlFragment(() => ({ text, values: [] }))

const insertValues = (row: Record<InsertColumn, string>): SqlFragment =>
  createSqlFragment((dialect, first) => ({
    text: INSERT_COLUMNS.map((_, at) => (dialect === "postgres" ? `$${first + at}` : "?")).join(", "),
    values: INSERT_COLUMNS.map((column) => row[column]),
  }))

/** The rows of the app's `table`, which every statement but the insert narrows to one recipient. */
export function createInbox(database: () => Database, keyset: CursorQuery, name: string): Inbox {
  const table = createSqlFragment((dialect) => ({
    text: dialect === "mysql" ? `\`${name}\`` : `"${name}"`,
    values: [],
  }))
  const once = createSqlFragment((dialect) => ({
    text: dialect === "mysql" ? "ON DUPLICATE KEY UPDATE id = id" : "ON CONFLICT (id) DO NOTHING",
    values: [],
  }))

  return {
    async add({ id, name: notification, to, payload }) {
      checkRecipient(to)
      const values = insertValues({
        id,
        recipient_type: to.type,
        recipient_id: to.id,
        notification,
        data: JSON.stringify(payload),
        created_at: new Date().toISOString(),
      })
      await database().run`INSERT INTO ${table} (${raw(INSERT_COLUMNS.join(", "))})
        VALUES (${values})
        ${once}`
    },

    async list(to, { unread = false, limit = 20, cursor } = {}) {
      const own = ownedBy(to)
      if (!Number.isInteger(limit) || limit < 1 || limit > 100)
        throw new DiagnosticError(HAMUR_E6810, {
          subject: "listNotifications limit",
          expected: "an integer from 1 to 100",
          shown: JSON.stringify(limit),
        })
      // an empty cursor gets the 400 of an unreadable one
      const from = cursor === undefined || isRowCursor(cursor) ? cursor : ""
      const query = keyset<StoredRow>({ cursor: from, limit }, { orderBy: ORDER })
      const rows = await database().sql<StoredRow>`SELECT ${raw(LIST_COLUMNS.join(", "))} FROM ${table}
        WHERE ${own} AND ${query.where}${raw(unread ? " AND read_at IS NULL" : "")}
        ORDER BY ${query.orderBy} LIMIT ${raw(String(query.limit))}`
      const { items, nextCursor } = query.page(rows)
      return {
        items: items.map((row) => ({
          id: row.id,
          notification: row.notification as NotificationName,
          data: JSON.parse(row.data) as unknown,
          readAt: row.read_at === null ? null : new Date(row.read_at),
          createdAt: new Date(row.created_at),
        })),
        nextCursor,
      }
    },

    async markRead(to, ids) {
      const own = ownedBy(to)
      const now = new Date().toISOString()
      const mark = async (which: SqlFragment): Promise<number> =>
        (await database().run`UPDATE ${table} SET read_at = ${now} WHERE ${own} AND read_at IS NULL${which}`).changes
      if (ids === "all") return mark(raw(""))
      let marked = 0
      const possible = ids.filter(isKey)
      for (let at = 0; at < possible.length; at += IDS_PER_UPDATE)
        marked += await mark(among(possible.slice(at, at + IDS_PER_UPDATE)))
      return marked
    },
  }
}
