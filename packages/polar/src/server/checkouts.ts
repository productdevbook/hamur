import type { Database } from "@hamur/db"
import type { PolarServer } from "../types.ts"

/** Whose checkout it is, and for what: a customer has one at a time for a product. */
export interface CheckoutKey {
  server: PolarServer
  customer: string
  product: string
}

export interface StoredCheckout {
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
  customer: string
  product: string
  to: string
  back: string
}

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
  }>`select checkout_id, url, expires_at, paid_at from polar_checkouts where server = ${server} and customer_id = ${customer} and product = ${product}`
  if (!row) return undefined
  return {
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
  const claim = db.run`update polar_checkouts set checkout_id = null, url = null, to_path = ${to}, back_path = ${back}, expires_at = ${until}, paid_at = null where server = ${server} and customer_id = ${customer} and product = ${product} and expires_at = ${before?.read ?? FREE}`
  const written = await db.batch([...(before ? [] : [add]), claim])
  return written.at(-1)!.changes > 0
}

/** Writes down the checkout that the claim `until` made; `false` when the claim lapsed and another call has the row. */
export async function recordCheckout(
  db: Database,
  { server, customer, product }: CheckoutKey,
  until: Date,
  { id, url, expiresAt }: { id: string; url: string; expiresAt: Date },
): Promise<boolean> {
  const { changes } =
    await db.run`update polar_checkouts set checkout_id = ${id}, url = ${url}, expires_at = ${expiresAt} where server = ${server} and customer_id = ${customer} and product = ${product} and url is null and expires_at = ${until}`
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

export async function checkoutById(
  db: Database,
  server: PolarServer,
  id: string,
): Promise<ReturningCheckout | undefined> {
  const row = await db.first<{
    customer_id: string
    product: string
    to_path: string
    back_path: string
  }>`select customer_id, product, to_path, back_path from polar_checkouts where server = ${server} and checkout_id = ${id}`
  return row && { customer: row.customer_id, product: row.product, to: row.to_path, back: row.back_path }
}

/** The first time stays, whoever says it: the way back, a webhook or the next checkout. One that was given back stays unpaid. */
export async function markPaid(db: Database, server: PolarServer, checkoutId: string, at: Date): Promise<void> {
  await db.run`update polar_checkouts set paid_at = ${at} where server = ${server} and checkout_id = ${checkoutId} and paid_at is null and url is not null`
}

/** Frees the row of a checkout whose whole payment was given back. Its ID stays, for the way back and for a webhook that comes late. */
export async function markRefunded(db: Database, server: PolarServer, checkoutId: string): Promise<void> {
  await db.run`update polar_checkouts set url = null, paid_at = null, expires_at = ${FREE} where server = ${server} and checkout_id = ${checkoutId}`
}

/** The products whose checkout the customer paid after `since`. */
export async function paidSince(db: Database, server: PolarServer, customer: string, since: Date): Promise<string[]> {
  const rows = await db.sql<{
    product: string
  }>`select product from polar_checkouts where server = ${server} and customer_id = ${customer} and paid_at > ${since}`
  return rows.map(({ product }) => product)
}
