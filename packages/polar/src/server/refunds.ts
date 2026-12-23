import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"
import { fieldsOf, readable, text, time } from "./state.ts"

export interface PolarRefund {
  createdAt: Date
  status: string
  /** Polar's ID of the order. */
  order: string
}

/** An order of which something was given back, to be read from Polar. */
export interface DueRefund {
  order: string
  /** One of its refunds may still fail. */
  pending: boolean
  name: string
  since: Date
  /** `due_at` as the database gave it, or as it was set. */
  read: Date | string
}

const DONE = "refund:"
const PENDING = "pending:"

/** The refund in `data`; `undefined` for what is none. */
export const refundOf = (data: unknown): PolarRefund | undefined =>
  readable(() => {
    const refund = fieldsOf(data)
    return { createdAt: new Date(time(refund.created_at)), status: text(refund.status), order: text(refund.order_id) }
  })

/** Writes down whose orders have to be read, in rows of their own, so that one that cannot be read holds no other up. */
export async function noteRefunds(db: Database, server: PolarServer, refunds: PolarRefund[], at: Date): Promise<void> {
  const names = new Set<string>()
  for (const { status, order } of refunds) {
    if (status === "succeeded") names.add(DONE + order)
    if (status === "pending") names.add(PENDING + order)
  }
  if (!names.size) return
  await db.batch(
    [...names].map((name) =>
      db.dialect === "mysql"
        ? db.run`insert into polar_sync (server, name, due_at, since) values (${server}, ${name}, ${at}, ${at}) on duplicate key update due_at = values(due_at)`
        : db.run`insert into polar_sync (server, name, due_at, since) values (${server}, ${name}, ${at}, ${at}) on conflict (server, name) do update set due_at = excluded.due_at`,
    ),
  )
}

export async function dueRefunds(db: Database, server: PolarServer, at: Date, limit: number): Promise<DueRefund[]> {
  const rows = await db.sql<{
    name: string
    due_at: Date | string
    since: Date | string
  }>`select name, due_at, since from polar_sync where server = ${server} and due_at <= ${at} and (name like 'refund:%' or name like 'pending:%') order by due_at limit ${limit}`
  return rows.map(({ name, due_at, since }) => ({
    order: name.slice(name.indexOf(":") + 1),
    pending: name.startsWith(PENDING),
    name,
    since: new Date(since),
    read: due_at,
  }))
}

/** Has the order read at `until`; `false` when another call has it, or a later refund was written down meanwhile. */
export async function moveRefund(
  db: Database,
  server: PolarServer,
  { name, read }: DueRefund,
  until: Date,
): Promise<boolean> {
  const { changes } =
    await db.run`update polar_sync set due_at = ${until} where server = ${server} and name = ${name} and due_at = ${read}`
  return changes > 0
}

/** Ends the look at the order, unless a later refund was written down meanwhile. */
export async function endRefund(db: Database, server: PolarServer, { name, read }: DueRefund): Promise<void> {
  await db.run`delete from polar_sync where server = ${server} and name = ${name} and due_at = ${read}`
}
