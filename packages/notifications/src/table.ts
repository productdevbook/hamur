/** The columns of the app's table, in the order the `INSERT` writes them. */
export const COLUMNS = [
  "id",
  "recipient_type",
  "recipient_id",
  "notification",
  "data",
  "read_at",
  "created_at",
] as const

export type Column = (typeof COLUMNS)[number]

/** The columns of an `INSERT`: `read_at` stays `NULL` until the row is read. */
export type InsertColumn = Exclude<Column, "read_at">

export const INSERT_COLUMNS = COLUMNS.filter((column): column is InsertColumn => column !== "read_at")

/** The columns a listing selects. */
export const LIST_COLUMNS = ["id", "notification", "data", "read_at", "created_at"] as const satisfies readonly Column[]
