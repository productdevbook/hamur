import type { Database } from "@hamur/db"
import { createError } from "hamur/server"
import { createSqlFragment } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"
import { checkAt, following, isSameState, type CustomerState, type DatedState } from "./state.ts"

interface StateRow {
  polar_id?: string | null
  state: CustomerState | string | null
  as_of: Date | string | null
}

/** A customer's row as it is read back. */
export interface CustomerCopy {
  /** `undefined` for a customer whose deletion is written down, and for one no state was stored for. */
  state: CustomerState | undefined
  asOf: Date | undefined
}

const REPEATS = 5

/** MariaDB, which has the dialect of MySQL, has no cast to JSON; both take a text for a JSON column. */
const jsonValue = (text: string) =>
  createSqlFragment((dialect, index) => ({
    text:
      dialect === "postgres"
        ? `cast(cast($${index} as text) as jsonb)`
        : dialect === "mysql"
          ? "convert(? using utf8mb4)"
          : "?",
    values: [text],
  }))

/** SQLite gives the text back, the others the value. */
const parsed = ({ state }: StateRow): CustomerState | undefined =>
  (typeof state === "string" ? (JSON.parse(state) as CustomerState) : state) ?? undefined

const dateOf = (value: Date | string | null): Date | undefined => (value === null ? undefined : new Date(value))

/** The row without a state, which two writers may add at once. */
const newRow = (db: Database, server: PolarServer, id: string) =>
  db.dialect === "mysql"
    ? db.run`insert into polar_customers (server, id) values (${server}, ${id}) on duplicate key update id = values(id)`
    : db.run`insert into polar_customers (server, id) values (${server}, ${id}) on conflict do nothing`

/** The external IDs of the rows that Polar's own ID `polarId` stands in. */
export async function customersOf(db: Database, server: PolarServer, polarId: string): Promise<string[]> {
  const rows = await db.sql<{
    id: string
  }>`select id from polar_customers where server = ${server} and polar_id = ${polarId}`
  return rows.map(({ id }) => id)
}

/**
 * Stores the state Polar gave at `asOf`, unless the copy is as late or later: `false`. The one update holds only while
 * `as_of` is what was read, so of two states that are written at once the later one stays, without a transaction.
 * A webhook can hold a state a little older than its time, so the copy may go back for a moment; it ends at the latest state.
 * Of two states with one time nothing says which is the later, so the customer is then due to be read from Polar.
 */
export async function storeState(
  db: Database,
  server: PolarServer,
  id: string,
  { state, polarId, asOf, deleted }: DatedState,
): Promise<boolean> {
  for (let repeated = 0; repeated <= REPEATS; repeated++) {
    const row =
      await db.first<StateRow>`select polar_id, state, as_of from polar_customers where server = ${server} and id = ${id}`
    // The last word about a deleted customer does not count for a new one who has the external ID now.
    if (deleted && polarId && row?.polar_id && row.polar_id !== polarId) return false
    const read = row?.as_of ?? null
    const before = dateOf(read)
    const held = row && parsed(row)
    if (before && before >= asOf) {
      // Where `as_of` has moved on meanwhile, the row has a later state and needs no check.
      if (before.getTime() === asOf.getTime() && !(held && isSameState(held, state)))
        await db.run`update polar_customers set check_at = ${asOf} where server = ${server} and id = ${id} and as_of = ${read}`
      return false
    }
    const next = following(held, state, asOf)
    const named = polarId ?? row?.polar_id ?? null
    const json = jsonValue(JSON.stringify(next))
    const check = checkAt(next, asOf)
    const update =
      read === null
        ? db.run`update polar_customers set polar_id = ${named}, state = ${json}, as_of = ${asOf}, check_at = ${check} where server = ${server} and id = ${id} and as_of is null`
        : db.run`update polar_customers set polar_id = ${named}, state = ${json}, as_of = ${asOf}, check_at = ${check} where server = ${server} and id = ${id} and as_of = ${read}`
    const written = await db.batch([...(row ? [] : [newRow(db, server, id)]), update])
    if (written.at(-1)!.changes > 0) return true
  }
  throw createError({ status: 500, message: "The copy of a customer kept changing while it was written" })
}

/** Has the customer read from Polar again at `at`, or sooner if that was due. */
export async function checkBy(db: Database, server: PolarServer, id: string, at: Date): Promise<void> {
  await db.batch([
    newRow(db, server, id),
    db.run`update polar_customers set check_at = ${at} where server = ${server} and id = ${id} and (check_at is null or check_at > ${at})`,
  ])
}

/** What `server` last said the customer has. A customer who is deleted, or is about to be, has nothing. */
export async function readCopy(db: Database, server: PolarServer, id: string): Promise<CustomerCopy> {
  const row = await db.first<
    StateRow & { gone: Date | string | null }
  >`select state, as_of, coalesce(deleted_at, delete_at) as gone from polar_customers where server = ${server} and id = ${id}`
  if (!row) return { state: undefined, asOf: undefined }
  return { state: row.gone === null ? parsed(row) : undefined, asOf: dateOf(row.as_of) }
}
