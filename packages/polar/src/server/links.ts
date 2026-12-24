import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"

/** A user of the app who has the customer of another app of the organization, whose external ID Polar never changes. */
export interface Link {
  /** The app's ID. */
  id: string
  /** The external ID in Polar, under which every other table has them. */
  customer: string
  /** Polar's own ID, fixed for the lifetime of the customer. */
  polarId: string
  /** When the app deleted the account; the link then only says what is still to be ended. */
  endedAt: Date | undefined
}

/** A link of a deleted account to look at. */
export interface DueLink extends Link {
  endedAt: Date
  /** `due_at` as the database gave it, or as it was set since. */
  read: Date | string
}

/** The active link of the app's account. */
export async function linkFor(db: Database, server: PolarServer, id: string): Promise<Link | undefined> {
  const row = await db.first<{
    customer: string
    polar_id: string
  }>`select customer, polar_id from polar_links where server = ${server} and id = ${id} and ended_at is null`
  return row && { id, customer: row.customer, polarId: row.polar_id, endedAt: undefined }
}

/** The link to the customer with the external ID `customer`. */
export async function linkTo(db: Database, server: PolarServer, customer: string): Promise<Link | undefined> {
  const row = await db.first<{
    id: string
    polar_id: string
    ended_at: Date | string | null
  }>`select id, polar_id, ended_at from polar_links where server = ${server} and customer = ${customer}`
  return (
    row && {
      id: row.id,
      customer,
      polarId: row.polar_id,
      endedAt: row.ended_at === null ? undefined : new Date(row.ended_at),
    }
  )
}

/** Links the two; `false` when either has another link. */
export async function addLink(
  db: Database,
  server: PolarServer,
  id: string,
  customer: string,
  polarId: string,
): Promise<boolean> {
  await (db.dialect === "mysql"
    ? db.run`insert into polar_links (server, id, customer, polar_id) values (${server}, ${id}, ${customer}, ${polarId}) on duplicate key update server = values(server)`
    : db.run`insert into polar_links (server, id, customer, polar_id) values (${server}, ${id}, ${customer}, ${polarId}) on conflict do nothing`)
  const link = await linkTo(db, server, customer)
  return link?.id === id && link.polarId === polarId && link.endedAt === undefined
}

/** Ends the link of a deleted account, and has what it bought looked at. */
export function endLink(db: Database, server: PolarServer, id: string, at: Date): ReturnType<Database["run"]> {
  return db.run`update polar_links set ended_at = ${at}, due_at = ${at} where server = ${server} and id = ${id} and ended_at is null`
}

/** Takes the link away with the checkouts that were made under it, so that another user can have the customer. */
export async function removeLink(db: Database, server: PolarServer, { id, customer, polarId }: Link): Promise<void> {
  await db.batch([
    db.run`delete from polar_checkouts where server = ${server} and customer_id = ${customer} and exists (select 1 from polar_links where server = ${server} and id = ${id} and polar_id = ${polarId})`,
    db.run`delete from polar_links where server = ${server} and id = ${id} and customer = ${customer} and polar_id = ${polarId}`,
  ])
}

/** The links of deleted accounts to look at, the longest due first; with `id` only that one. */
export async function dueLinks(
  db: Database,
  server: PolarServer,
  at: Date,
  limit: number,
  id?: string,
): Promise<DueLink[]> {
  interface Row {
    id: string
    customer: string
    polar_id: string
    ended_at: Date | string
    due_at: Date | string
  }
  const rows =
    id === undefined
      ? await db.sql<Row>`select id, customer, polar_id, ended_at, due_at from polar_links where server = ${server} and due_at <= ${at} order by due_at limit ${limit}`
      : await db.sql<Row>`select id, customer, polar_id, ended_at, due_at from polar_links where server = ${server} and due_at <= ${at} and id = ${id}`
  return rows.map((row) => ({
    id: row.id,
    customer: row.customer,
    polarId: row.polar_id,
    endedAt: new Date(row.ended_at),
    read: row.due_at,
  }))
}

/** Has the link looked at again at `at`; `false` when another call has it. */
export async function moveLink(db: Database, server: PolarServer, { id, read }: DueLink, at: Date): Promise<boolean> {
  const { changes } =
    await db.run`update polar_links set due_at = ${at} where server = ${server} and id = ${id} and due_at = ${read}`
  return changes > 0
}
