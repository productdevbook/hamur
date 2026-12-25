import { lockCustomer } from "./links.ts"
import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"

/** Whose checkout it is, and for what: a customer has one at a time for a product. */
export interface CheckoutKey {
  server: PolarServer
  customer: string
  product: string
}

export interface StoredCheckout {
  quantity: number | null
  seatUser: string | null
  /** Without a `url` it is that of a checkout whose payment was given back. */
  checkoutId: string | undefined
  /** A row without one is claimed by a call that is making a checkout, or free. */
  url: string | undefined
  /** When the checkout expires, or the claim of a row without one lapses. */
  expiresAt: Date
  paidAt: Date | undefined
  /** `expires_at` as the database gave it, which a claim compares. */
  read: Date | string
}

export interface ReturningCheckout {
  checkedFrom?: Date
  /** A random ID for a guest. */
  customer: string
  guest: boolean
  product: string
  to: string
  back: string
}

/** A checkout to look at again. */
export interface DueCheckout {
  id: string
  customer: string
  product: string
  /** Polar's ID of the order that paid it, once an order said so. */
  order: string | undefined
  paidAt: Date | undefined
  expiresAt: Date
  checkAt: Date
  /** `check_at` as the database gave it, which the one who takes it compares. */
  read: Date | string
}

/** From the end of the claim: a checkout is made within a minute, and is looked at 15 minutes after its start. */
const PAID_BY = 14 * 60_000

/** The time of a row that nobody holds. */
const FREE = new Date(0)

export async function readCheckout(
  db: Database,
  { server, customer, product }: CheckoutKey,
): Promise<StoredCheckout | undefined> {
  const row = await db.first<{
    checkout_id: string | null
    url: string | null
    expires_at: Date | string
    paid_at: Date | string | null
    seat_user: string | null
    quantity: number | null
  }>`select quantity,checkout_id, url, expires_at, paid_at,seat_user from polar_checkouts where server = ${server} and customer_id = ${customer} and product = ${product}`
  if (!row) return undefined
  return {
    quantity: row.quantity,
    seatUser: row.seat_user,
    checkoutId: row.checkout_id ?? undefined,
    url: row.url ?? undefined,
    expiresAt: new Date(row.expires_at),
    paidAt: row.paid_at === null ? undefined : new Date(row.paid_at),
    read: row.expires_at,
  }
}

/**
 * Takes the row until `until`, unless it is no longer as `before` was read: `false`. The one update compares `expires_at`, so of calls
 * that claim at once a single one gets it, without a transaction, and `until` then names the claim.
 */
export async function claimCheckout(
  db: Database,
  { server, customer, product }: CheckoutKey,
  before: StoredCheckout | undefined,
  { to, back, until }: { to: string; back: string; until: Date },
): Promise<boolean> {
  const add =
    db.dialect === "mysql"
      ? db.run`insert into polar_checkouts (server, customer_id, product, to_path, back_path, expires_at) values (${server}, ${customer}, ${product}, ${to}, ${back}, ${FREE}) on duplicate key update product = values(product)`
      : db.run`insert into polar_checkouts (server, customer_id, product, to_path, back_path, expires_at) values (${server}, ${customer}, ${product}, ${to}, ${back}, ${FREE}) on conflict do nothing`
  const claim = db.run`update polar_checkouts set checkout_id = null,seat_user=null,seat_email=null,seat_due=null, url = null, to_path = ${to}, back_path = ${back}, expires_at = ${until}, paid_at = null, order_id = null, check_at = null where server = ${server} and customer_id = ${customer} and product = ${product} and expires_at = ${before?.read ?? FREE} and (paid_at is null or seat_user is null)`
  const written = await db.batch([lockCustomer(db, server, customer), ...(before ? [] : [add]), claim])
  return written.at(-1)!.changes > 0
}

/** Writes down the checkout that the claim `until` made; `false` when the claim lapsed and another call has the row. */
export async function recordCheckout(
  db: Database,
  { server, customer, product }: CheckoutKey,
  until: Date,
  {
    id,
    url,
    expiresAt,
    checkedFrom,
    quantity,
    seat,
  }: {
    quantity?: number
    seat?: { user: string; email: string }
    id: string
    url: string
    expiresAt: Date
    checkedFrom?: Date
  },
): Promise<boolean> {
  const { changes } =
    await db.run`update polar_checkouts set quantity=${quantity ?? null},seat_user=${seat?.user ?? null},seat_email=${seat?.email ?? null},seat_due=${seat ? new Date(0) : null},checkout_id = ${id}, checked_from = ${checkedFrom ?? null}, url = ${url}, expires_at = ${expiresAt}, check_at = ${new Date(until.getTime() + PAID_BY)} where server = ${server} and customer_id = ${customer} and product = ${product} and url is null and expires_at = ${until}`
  return changes > 0
}

/** Gives the row of the claim `until` back, for a call that made no checkout. */
export async function releaseCheckout(
  db: Database,
  { server, customer, product }: CheckoutKey,
  until: Date,
): Promise<void> {
  await db.run`update polar_checkouts set expires_at = ${FREE} where server = ${server} and customer_id = ${customer} and product = ${product} and url is null and expires_at = ${until}`
}

/** Writes down the checkout of a guest. A random ID stands for the customer, since guests share no checkout, and none of it is looked at again. */
export async function addGuestCheckout(
  db: Database,
  server: PolarServer,
  {
    id,
    url,
    product,
    to,
    back,
    expiresAt,
  }: Omit<ReturningCheckout, "customer" | "guest"> & { id: string; url: string; expiresAt: Date },
): Promise<void> {
  await db.run`insert into polar_checkouts (server, customer_id, product, guest, checkout_id, url, to_path, back_path, expires_at) values (${server}, ${crypto.randomUUID()}, ${product}, 1, ${id}, ${url}, ${to}, ${back}, ${expiresAt})`
}

export async function deleteGuestCheckouts(db: Database, server: PolarServer, before: Date): Promise<void> {
  await db.run`delete from polar_checkouts where server = ${server} and guest = 1 and expires_at < ${before}`
}

export async function checkoutById(
  db: Database,
  server: PolarServer,
  id: string,
): Promise<ReturningCheckout | undefined> {
  const row = await db.first<{
    customer_id: string
    guest: number
    product: string
    to_path: string
    back_path: string
    checked_from: Date | string | null
  }>`select customer_id, guest, product, to_path, back_path, checked_from from polar_checkouts where server = ${server} and checkout_id = ${id}`
  if (!row) return undefined
  return {
    customer: row.customer_id,
    guest: Number(row.guest) === 1,
    ...(row.checked_from ? { checkedFrom: new Date(row.checked_from) } : {}),
    product: row.product,
    to: row.to_path,
    back: row.back_path,
  }
}

/** The first time stays, whoever says it: the way back, a webhook or the next checkout. One that was given back stays unpaid. */
export async function markPaid(db: Database, server: PolarServer, checkoutId: string, at: Date): Promise<void> {
  await db.run`update polar_checkouts set paid_at = ${at} where server = ${server} and checkout_id = ${checkoutId} and paid_at is null and url is not null`
}

/** Writes down the first order that paid the checkout, and when its benefits have to be there. */
export async function noteOrder(
  db: Database,
  server: PolarServer,
  checkoutId: string,
  order: string,
  checkAt: Date,
): Promise<void> {
  await db.run`update polar_checkouts set order_id = ${order}, check_at = ${checkAt} where server = ${server} and checkout_id = ${checkoutId} and order_id is null and url is not null`
}

interface DueRow {
  checkout_id: string
  customer_id: string
  product: string
  order_id: string | null
  paid_at: Date | string | null
  expires_at: Date | string
  check_at: Date | string
}

const dueCheckout = (row: DueRow): DueCheckout => ({
  id: row.checkout_id,
  customer: row.customer_id,
  product: row.product,
  order: row.order_id ?? undefined,
  paidAt: row.paid_at === null ? undefined : new Date(row.paid_at),
  expiresAt: new Date(row.expires_at),
  checkAt: new Date(row.check_at),
  read: row.check_at,
})

/** The checkouts of accounts that are not deleted to look at, the longest due first: those an order paid, or all others. */
export async function dueCheckouts(
  db: Database,
  server: PolarServer,
  paid: boolean,
  at: Date,
  limit: number,
): Promise<DueCheckout[]> {
  const rows = paid
    ? await db.sql<DueRow>`select c.checkout_id, c.customer_id, c.product, c.order_id, c.paid_at, c.expires_at, c.check_at from polar_checkouts c where c.server = ${server} and c.check_at <= ${at} and c.order_id is not null and not exists (select 1 from polar_customers d where d.server = c.server and d.id = c.customer_id and d.deleted_at is not null) order by c.check_at limit ${limit}`
    : await db.sql<DueRow>`select c.checkout_id, c.customer_id, c.product, c.order_id, c.paid_at, c.expires_at, c.check_at from polar_checkouts c where c.server = ${server} and c.check_at <= ${at} and c.order_id is null and not exists (select 1 from polar_customers d where d.server = c.server and d.id = c.customer_id and d.deleted_at is not null) order by c.check_at limit ${limit}`
  return rows.map(dueCheckout)
}

/** The checkouts of deleted accounts to look at, the longest due first. */
export async function dueOfDeleted(
  db: Database,
  server: PolarServer,
  at: Date,
  limit: number,
): Promise<Array<DueCheckout & { deletedAt: Date }>> {
  const rows = await db.sql<
    DueRow & { deleted_at: Date | string }
  >`select c.checkout_id, c.customer_id, c.product, c.order_id, c.paid_at, c.expires_at, c.check_at, d.deleted_at from polar_checkouts c join polar_customers d on d.server = c.server and d.id = c.customer_id where c.server = ${server} and c.check_at <= ${at} and d.deleted_at is not null order by c.check_at limit ${limit}`
  return rows.map((row) => ({ ...dueCheckout(row), deletedAt: new Date(row.deleted_at) }))
}

/** Has the checkouts looked at that the customer can still pay. One that is being made has its look once it is there. */
export const checkOpen = (db: Database, server: PolarServer, customer: string, at: Date): ReturnType<Database["run"]> =>
  db.run`update polar_checkouts set check_at = ${at} where server = ${server} and customer_id = ${customer} and url is not null and paid_at is null and expires_at > ${at}`

/** Takes the look at a checkout, which is then done; `false` when another call has it. */
export async function takeCheck(db: Database, server: PolarServer, { id, read }: DueCheckout): Promise<boolean> {
  const { changes } =
    await db.run`update polar_checkouts set check_at = null where server = ${server} and checkout_id = ${id} and check_at = ${read}`
  return changes > 0
}

/** Has the checkout looked at again at `at`, unless another call has done so. */
export async function moveCheck(db: Database, server: PolarServer, { id, read }: DueCheckout, at: Date): Promise<void> {
  await db.run`update polar_checkouts set check_at = ${at} where server = ${server} and checkout_id = ${id} and check_at = ${read}`
}

/** Frees the row of a checkout whose whole payment was given back. Its ID stays, for the way back and for a webhook that comes late. */
export async function markRefunded(db: Database, server: PolarServer, checkoutId: string): Promise<void> {
  await db.run`update polar_checkouts set url = null,seat_user=null,seat_email=null,seat_due=null, paid_at = null, order_id = null, check_at = null, expires_at = ${FREE} where server = ${server} and checkout_id = ${checkoutId}`
}

/** Whether the app made a checkout for the customer; with `openAfter` one that could still be paid then. */
export async function hasCheckout(
  db: Database,
  server: PolarServer,
  customer: string,
  openAfter?: Date,
): Promise<boolean> {
  const row = openAfter
    ? await db.first`select product from polar_checkouts where server = ${server} and customer_id = ${customer} and paid_at is null and expires_at > ${openAfter} limit 1`
    : await db.first`select product from polar_checkouts where server = ${server} and customer_id = ${customer} limit 1`
  return row !== undefined
}

/** The products whose checkout the customer paid after `since`. */
export async function paidSince(db: Database, server: PolarServer, customer: string, since: Date): Promise<string[]> {
  const rows = await db.sql<{
    product: string
  }>`select product from polar_checkouts where server = ${server} and customer_id = ${customer} and (paid_at > ${since} or (paid_at is not null and seat_user is not null))`
  return rows.map(({ product }) => product)
}
