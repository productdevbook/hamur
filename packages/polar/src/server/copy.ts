import type { Database } from "@hamur/db"
import { createError } from "hamur/server"
import { sha256Hex } from "hamur/server/internal"
import type { BenefitName } from "../index.ts"
import type { PolarServer } from "../types.ts"
import { endLink, linkTo, lockCustomer } from "./links.ts"
import { prepareGrants } from "./members.ts"
import type { PolarCall } from "./request.ts"
import { checkOpen } from "./checkouts.ts"
import { checkAfter, insertEvent, jsonValue, listedRows, listValues, type NewEvent } from "./event-rows.ts"
import {
  accessChange,
  checkAt,
  following,
  isSameState,
  type AccessChange,
  type CustomerState,
  type DatedState,
} from "./state.ts"

interface StateRow {
  version?: string | null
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
/** Longer than a purchase takes at Polar, whose customer is not to be deleted in the middle of it. */
const PURCHASE = 60_000

/** The `version` of a row that a list of Polar's customers made. What such a customer had before the app knew them is no news. */
const LISTED = "listed"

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

/** What is told of the states that are stored. */
export interface Tells {
  seats?: boolean
  call?: PolarCall
  onGrantFailure?: (error: unknown) => void
  /** Finish a signed webhook only while the exact state it supplied is current. */
  resolving?: boolean
  benefits: readonly string[]
  /** For how many milliseconds a benefit has to be gone before it is told. */
  settle: number
  now(): number
}

export interface Stored {
  /** `false` when the copy is as late or later. */
  stored: boolean
  /** The IDs of the events that were written with the state. */
  events: string[]
}

/** The events of a stored state. Their keys name the state, so two calls that store it write one row for each. */
const accessEvents = (
  id: string,
  asOf: Date,
  { granted, revoked }: AccessChange,
  claim?: string,
  member: string | null = null,
): Promise<NewEvent[]> =>
  Promise.all(
    (["granted", "revoked"] as const).flatMap((kind) =>
      (kind === "granted" ? granted : revoked).map(async (benefit): Promise<NewEvent> => {
        const fact = await sha256Hex(
          JSON.stringify([id, benefit, claim ?? asOf.toISOString(), ...(member ? [member] : [])]),
        )
        return {
          id: `access.${kind}:${fact}`,
          name: `polar.access.${kind}`,
          payload: { customer: id, benefit: benefit as BenefitName, member },
        }
      }),
    ),
  )

/** Settle losses independently for each audience, including a flat and a seat grant of the same benefit. */
async function changes(
  id: string,
  held: CustomerState | undefined,
  state: CustomerState,
  at: Date,
  tells: Tells,
  claim?: string,
) {
  if (!tells.seats) {
    const change = accessChange(held, state, at, tells.benefits, tells.settle)
    return { events: await accessEvents(id, at, change, claim), leaving: change.leaving }
  }
  const groups = new Map<string | null, { before: CustomerState; after: CustomerState }>()
  function group(member: string | null) {
    let pair = groups.get(member)
    if (!pair) {
      pair = {
        before: { benefits: [], subscriptions: [], meters: [], leaving: [] },
        after: { benefits: [], subscriptions: [], meters: [] },
      }
      groups.set(member, pair)
    }
    return pair
  }
  function add(source: CustomerState | undefined, side: "before" | "after") {
    for (const g of source?.benefits ?? []) {
      if (g.to === "member" && (g.ask || !g.user)) continue
      group(g.to === "member" ? g.user! : null)[side].benefits.push(g)
    }
  }
  add(held, "before")
  add(state, "after")
  for (const mark of held?.leaving ?? []) group(mark.member ?? null).before.leaving!.push(mark)
  const leaving: AccessChange["leaving"] = []
  const events: NewEvent[] = []
  for (const [member, { before, after }] of groups) {
    const change = accessChange(before, after, at, tells.benefits, tells.settle)
    for (const mark of change.leaving) leaving.push(member ? { ...mark, member } : mark)
    events.push(...(await accessEvents(id, at, change, claim, member)))
  }
  return { events, leaving }
}

/**
 * Publish a link and the grants of the copy it starts with together. The version marks this attempt only if the
 * snapshot still holds. An earlier state change makes us retry and a later one sees the link.
 */
export async function linkCustomer(
  db: Database,
  server: PolarServer,
  id: string,
  customer: string,
  polarId: string,
  tells: Tells,
): Promise<string[] | undefined> {
  for (let attempt = 0; attempt <= REPEATS; attempt++) {
    const row =
      await db.first<StateRow>`select version, polar_id, state, as_of from polar_customers where server = ${server} and id = ${customer}`
    const held = row?.polar_id === polarId ? parsed(row) : undefined
    const now = new Date(tells.now())
    const version = crypto.randomUUID()
    const grants = held ? (await changes(customer, undefined, held, now, { ...tells, settle: 0 }, version)).events : []
    const [, , marked, replaced, added] = await db.batch([
      lockCustomer(db, server, id < customer ? id : customer),
      lockCustomer(db, server, id < customer ? customer : id),
      db.run`update polar_customers set version = ${version} where server = ${server} and id = ${customer}
        and coalesce(version,'') = ${row?.version ?? ""} and deleted_at is null and delete_at is null
        and not exists (select 1 from polar_checkouts where server = ${server} and customer_id in (${id},${customer}))
        and not exists (select 1 from polar_links where server = ${server} and (id = ${id} or (customer = ${customer} and (ended_at is null or due_at is not null))))`,
      db.run`update polar_links set id = ${id}, polar_id = ${polarId}, orders_from = ${now}, ended_at = null
        where server = ${server} and customer = ${customer} and ended_at is not null and due_at is null
        and exists (select 1 from polar_customers where server = ${server} and id = ${customer} and version = ${version})
        and exists (select 1 from polar_customers where server = ${server} and id = ${id} and deleted_at is null and delete_at is null)`,
      db.run`insert into polar_links (server,id,customer,polar_id)
        select server, id, ${customer}, ${polarId} from polar_customers where server = ${server} and id = ${id} and deleted_at is null and delete_at is null
        and exists (select 1 from polar_customers where server = ${server} and id = ${customer} and version = ${version})
        and not exists (select 1 from polar_links where server = ${server} and customer = ${customer})`,
      ...grants.map((event) => db.run`${insertEvent(server, event, now, { customer, version, recipient: id })}`),
    ])
    if (replaced.changes || added.changes) return grants.map((event) => event.id)
    const link = await linkTo(db, server, customer)
    if (link?.id === id && link.polarId === polarId && !link.endedAt) return []
    if (marked.changes) return undefined
    const current =
      await db.first<StateRow>`select version from polar_customers where server = ${server} and id = ${customer}`
    if ((current?.version ?? null) === (row?.version ?? null)) return undefined
  }
  return undefined
}

/**
 * Stores the state Polar gave at `asOf`, with the events of what it changes, unless the copy is as late or later. The one update holds
 * only while `as_of` is what was read, and the events are written only where that update held, so of two states that are written at once
 * the later one stays and nothing is told of the other, without a transaction.
 * A webhook can hold a state a little older than its time, so the copy may go back for a moment; it ends at the latest state.
 * One from before the time a customer who waits is due to be read at leaves that time: what they paid for may not be in it.
 * Of two states with one time nothing says which is the later, so the customer is then due to be read from Polar.
 * For a deleted account nothing is stored: a customer that Polar has for it has paid since, and is due to be deleted there too.
 */
export async function storeState(
  db: Database,
  server: PolarServer,
  id: string,
  { state: input, polarId, asOf, deleted }: DatedState,
  tells?: Tells,
): Promise<Stored> {
  const dropped: Stored = { stored: false, events: [] }
  for (let repeated = 0; repeated <= REPEATS; repeated++) {
    const row = await db.first<
      StateRow & { gone: Date | string | null }
    >`select polar_id, state, as_of, version, coalesce(deleted_at, delete_at) as gone from polar_customers where server = ${server} and id = ${id}`
    if (row?.gone) {
      if (polarId && !deleted) await deleteAgain(db, server, id, asOf)
      return dropped
    }
    // The last word about a deleted customer does not count for a new one who has the external ID now.
    if (deleted && polarId && row?.polar_id && row.polar_id !== polarId) return dropped
    const read = row?.as_of ?? null
    const before = dateOf(read)
    const held = row && parsed(row)
    if (tells?.resolving && (before?.getTime() !== asOf.getTime() || !held?.benefits.some((g) => g.ask))) return dropped
    if (before && before >= asOf && !tells?.resolving) {
      // Where `as_of` has moved on meanwhile, the row has a later state and needs no check.
      if (before.getTime() === asOf.getTime() && !(held && isSameState(held, input)))
        await db.run`update polar_customers set check_at = ${asOf} where server = ${server} and id = ${id} and as_of = ${read}`
      return dropped
    }
    const isNews = read !== null || row?.version !== LISTED
    const state = tells?.seats
      ? await prepareGrants(
          db,
          server,
          id,
          polarId,
          row?.polar_id === polarId ? held : undefined,
          input,
          tells.call,
          tells.onGrantFailure,
        )
      : input
    const next = following(held, state, asOf)
    const { events, leaving } =
      tells && isNews ? await changes(id, held, state, asOf, tells) : { events: [], leaving: [] }
    if (leaving.length) next.leaving = leaving
    const named = polarId ?? row?.polar_id ?? null
    const json = jsonValue(JSON.stringify(next))
    const check = checkAt(next, asOf, tells?.settle)
    const version = crypto.randomUUID()
    const update =
      read === null
        ? db.run`update polar_customers set polar_id = ${named}, state = ${json}, as_of = ${asOf}, version = ${version}, ${checkAfter(asOf, check)} where server = ${server} and id = ${id} and as_of is null and coalesce(version,'') = ${row?.version ?? ""} and deleted_at is null and delete_at is null`
        : db.run`update polar_customers set polar_id = ${named}, state = ${json}, as_of = ${asOf}, version = ${version}, ${checkAfter(asOf, check)} where server = ${server} and id = ${id} and as_of = ${read} and coalesce(version,'') = ${row?.version ?? ""} and deleted_at is null and delete_at is null`
    const added = row ? [] : [newRow(db, server, id)]
    const told = events.map(
      (event) => db.run`${insertEvent(server, event, new Date(tells!.now()), { customer: id, version })}`,
    )
    const written = await db.batch([...added, update, ...told])
    if (written[added.length]!.changes > 0) return { stored: true, events: events.map((event) => event.id) }
  }
  throw createError({ status: 500, message: "The copy of a customer kept changing while it was written" })
}

/**
 * Takes the telling of a customer's access until `until`, so that of two changes the later one is also the last its listeners finish;
 * `false` while another call has it. A customer whose row is gone has no other change to wait for.
 */
export async function takeTelling(
  db: Database,
  server: PolarServer,
  id: string,
  at: Date,
  until: Date,
): Promise<boolean> {
  const { changes } =
    await db.run`update polar_customers set telling_until = ${until} where server = ${server} and id = ${id} and (telling_until is null or telling_until <= ${at})`
  if (changes > 0) return true
  return !(await db.first`select id from polar_customers where server = ${server} and id = ${id}`)
}

/** Gives back what `takeTelling` took. */
export async function endTelling(db: Database, server: PolarServer, id: string, until: Date): Promise<void> {
  await db.run`update polar_customers set telling_until = null where server = ${server} and id = ${id} and telling_until = ${until}`
}

/** A customer whose state is due to be read. */
export interface DueCustomer {
  id: string
  /** `check_at` as the database gave it, which the one who takes it compares. */
  read: Date | string
}

/** The customers that are due, the longest first: the buyers who wait for what they paid, or all others. A URL cannot name the IDs `.` and `..`, so Polar cannot be asked about them. */
export const dueCustomers = async (
  db: Database,
  server: PolarServer,
  waiting: boolean,
  at: Date,
  limit: number,
): Promise<DueCustomer[]> => {
  const rows = await db.sql<{
    id: string
    check_at: Date | string
  }>`select id, check_at from polar_customers where server = ${server} and waiting = ${waiting ? 1 : 0} and check_at <= ${at} and delete_at is null and deleted_at is null and id not in ('.', '..') order by check_at limit ${limit}`
  return rows.map(({ id, check_at }) => ({ id, read: check_at }))
}

/** Takes the read of a customer, who is due again at `until` if nothing is stored by then, and is no buyer who goes first any more; `false` when another call has it. */
export async function takeCustomer(
  db: Database,
  server: PolarServer,
  { id, read }: DueCustomer,
  until: Date,
): Promise<boolean> {
  const { changes } =
    await db.run`update polar_customers set waiting = 0, check_at = ${until} where server = ${server} and id = ${id} and check_at = ${read}`
  return changes > 0
}

/** A customer that a list of Polar names. */
export interface ListedCustomer {
  id: string
  polarId: string
}

/** The longest ID a key of MySQL holds. */
const LONGEST_KEY = 191
/** D1 binds at most 100 values. */
const LISTED_AT_ONCE = 24

/** Has the `customers` of a list read at `due`, but for those whose state is from after `since`, who are due sooner or who wait for what they paid. */
export async function listCustomers(
  db: Database,
  server: PolarServer,
  customers: ListedCustomer[],
  { since, due }: { since: Date; due: Date },
): Promise<void> {
  const held = db.dialect === "mysql" ? customers.filter(({ id }) => id.length <= LONGEST_KEY) : customers
  for (let from = 0; from < held.length; from += LISTED_AT_ONCE) {
    const some = held.slice(from, from + LISTED_AT_ONCE)
    const ids = listValues(some.map(({ id }) => id))
    const rows = listedRows(some.map(({ id, polarId }) => [server, id, polarId, LISTED]))
    await db.batch([
      db.dialect === "mysql"
        ? db.run`insert into polar_customers (server, id, polar_id, version) values ${rows} on duplicate key update id = values(id)`
        : db.run`insert into polar_customers (server, id, polar_id, version) values ${rows} on conflict do nothing`,
      db.run`update polar_customers set check_at = ${due} where server = ${server} and id in (${ids}) and waiting = 0 and (as_of is null or as_of < ${since}) and (check_at is null or check_at > ${due})`,
    ])
  }
}

/** Has a customer who may wait for what they paid read from Polar again at `at`, or sooner if that was due. */
export async function checkBy(db: Database, server: PolarServer, id: string, at: Date): Promise<void> {
  await db.batch([
    newRow(db, server, id),
    db.run`update polar_customers set waiting = 1, version = case when as_of is null then null else version end, check_at = case when check_at < ${at} then check_at else ${at} end where server = ${server} and id = ${id}`,
  ])
}

/** Has a buyer read from Polar at `at` and no sooner, since a state from before then may lack what they paid for; a later read that a buyer waits for stays. */
export async function checkFrom(db: Database, server: PolarServer, id: string, at: Date): Promise<void> {
  await db.batch([
    newRow(db, server, id),
    // MySQL sets them in this order, and the first needs `waiting` as it was.
    db.run`update polar_customers set check_at = case when waiting = 1 and check_at > ${at} then check_at else ${at} end, waiting = 1, version = case when as_of is null then null else version end where server = ${server} and id = ${id}`,
  ])
}

/** The customers whose state is stored, the latest first; of those who are deleted, or are about to be, there is none. */
export async function recentCopies(
  db: Database,
  server: PolarServer,
  limit: number,
): Promise<Array<{ id: string; polarId: string | null; state: CustomerState }>> {
  const rows = await db.sql<
    StateRow & { id: string }
  >`select id, polar_id, state, as_of from polar_customers where server = ${server} and as_of is not null and deleted_at is null and delete_at is null order by as_of desc limit ${limit}`
  return rows.flatMap((row) => {
    const state = parsed(row)
    return state ? [{ id: row.id, polarId: row.polar_id ?? null, state }] : []
  })
}

/** What `server` last said the customer has. A customer who is deleted, or is about to be, has nothing. */
export function readCopy(db: Database, server: PolarServer, id: string): Promise<CustomerCopy>
export function readCopy(
  db: Database,
  server: PolarServer,
  id: string,
  polarId: string,
): Promise<CustomerCopy | undefined>
export async function readCopy(
  db: Database,
  server: PolarServer,
  id: string,
  polarId?: string,
): Promise<CustomerCopy | undefined> {
  const row = await db.first<
    StateRow & { gone: Date | string | null }
  >`select polar_id, state, as_of, coalesce(deleted_at, delete_at) as gone from polar_customers where server = ${server} and id = ${id}`
  if (polarId !== undefined && row?.polar_id && row.polar_id !== polarId) return undefined
  if (!row) return { state: undefined, asOf: undefined }
  return { state: row.gone === null ? parsed(row) : undefined, asOf: dateOf(row.as_of) }
}

/** Ends what the customer has, and has them deleted at Polar; `deleted_at` is when the app said so, `delete_at` when Polar is told next. */
export async function markDeleted(
  db: Database,
  server: PolarServer,
  id: string,
  at: Date,
  seats = false,
): Promise<void> {
  await db.batch([
    newRow(db, server, id),
    db.run`update polar_customers set state = null, as_of = coalesce(as_of, ${at}), check_at = null, waiting = 0, version = ${crypto.randomUUID()}, deleted_at = coalesce(deleted_at, ${at}), delete_at = ${at} where server = ${server} and id = ${id}`,
    checkOpen(db, server, id, at),
    endLink(db, server, id, at),
    ...(seats
      ? [
          db.run`update polar_members set ended_at=${at},due_at=${at},email=null where server=${server} and user_id=${id} and ended_at is null`,
          db.run`update polar_checkouts set seat_user=null,seat_email=null,seat_due=null where server=${server} and seat_user=${id}`,
        ]
      : []),
  ])
}

/** When the app deleted the account; `undefined` for one it did not. */
export async function deletedAt(db: Database, server: PolarServer, id: string): Promise<Date | undefined> {
  const row = await db.first<{
    gone: Date | string | null
  }>`select coalesce(deleted_at, delete_at) as gone from polar_customers where server = ${server} and id = ${id}`
  return row ? dateOf(row.gone) : undefined
}

/** Has a customer who paid at `paid` for a deleted account deleted at Polar too, once the purchase is done or sooner if that was due. */
export async function deleteAgain(db: Database, server: PolarServer, id: string, paid: Date): Promise<void> {
  const at = new Date(paid.getTime() + PURCHASE)
  await db.run`update polar_customers set delete_at = case when delete_at < ${at} then delete_at else ${at} end where server = ${server} and id = ${id} and deleted_at is not null`
}

/** A customer to delete at Polar. */
export interface DueDeletion {
  id: string
  /** `delete_at` as the database gave it, or as it was set since. */
  read: Date | string
  /** When the app deleted the account. */
  deletedAt: Date
}

/** The customers to delete at Polar, the longest due first; with `id` only that one. */
export async function dueDeletions(
  db: Database,
  server: PolarServer,
  at: Date,
  limit: number,
  id?: string,
): Promise<DueDeletion[]> {
  const rows =
    id === undefined
      ? await db.sql<{
          id: string
          delete_at: Date | string
          deleted_at: Date | string
        }>`select id, delete_at, deleted_at from polar_customers where server = ${server} and delete_at <= ${at} order by delete_at limit ${limit}`
      : await db.sql<{
          id: string
          delete_at: Date | string
          deleted_at: Date | string
        }>`select id, delete_at, deleted_at from polar_customers where server = ${server} and delete_at <= ${at} and id = ${id}`
  return rows.map((row) => ({ id: row.id, read: row.delete_at, deletedAt: new Date(row.deleted_at) }))
}

/** Sets when a deletion is due next, `null` once it is done; `false` when another call has set it since it was read. */
export async function moveDeletion(
  db: Database,
  server: PolarServer,
  { id, read }: Pick<DueDeletion, "id" | "read">,
  next: Date | null,
): Promise<boolean> {
  const { changes } =
    await db.run`update polar_customers set delete_at = ${next} where server = ${server} and id = ${id} and delete_at = ${read}`
  return changes > 0
}
