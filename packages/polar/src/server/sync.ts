import type { Database } from "@hamur/db"
import type { Logger } from "hamur/server"
import { createSqlFragment, diagnostic } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"
import type { Names } from "./billing.ts"
import { dueCheckouts, takeCheck, type DueCheckout } from "./checkouts.ts"
import { checkBy, dueCustomers, readCopy, takeCustomer } from "./copy.ts"
import type { Events } from "./events.ts"
import { orderOf, paidEventId, refundEventId, type Orders, type PolarOrder } from "./orders.ts"
import type { Products } from "./products.ts"
import { PolarRefusedError, refused, unavailable, type PolarCall } from "./request.ts"
import { isObject, type CustomerState, type DatedState } from "./state.ts"
import { HAMUR_W7221 } from "../diagnostics/HAMUR_W7221.ts"

export interface SyncOptions {
  server: PolarServer
  names: Names
  database(): Database
  call: PolarCall
  /** The state of a customer, asked of Polar. */
  read(id: string): Promise<DatedState>
  events: Events
  orders: Orders
  products: Pick<Products, "refreshAll">
  now(): number
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** The most customers, and the most checkouts, of one run. */
const MOST = 100
/** How long a run has a customer to itself. */
const CLAIM = 2 * MINUTE
/** When a customer whose state Polar refuses is asked about again. */
const REFUSED = HOUR
/** How long a run has the orders, or the daily work, to itself. */
const JOB_CLAIM = 10 * MINUTE
/** Orders older than this are not looked for. */
const ORDERS_OF = 3 * DAY
const PAGE = 100
const MOST_PAGES = 10
/** How long the rows of told events and of deleted customers stay. */
const KEPT = 100 * DAY
const ORDERS = "/v1/orders/"

type Job = "orders" | "daily"

interface Turn {
  /** When the first run was: what happened before is not told. */
  since: Date
  /** Where the last run stopped in a list it could not end. */
  seenTo: Date | undefined
}

/** Puts right what a lost webhook left wrong, and tells the events that were not told. */
export function createSync({ server, names, database, call, read, events, orders, products, now }: SyncOptions) {
  const at = (ms = 0) => new Date(now() + ms)

  /** Takes the turn of a job that is due; `undefined` when it is not, or when another run has it. */
  async function turnOf(name: Job): Promise<Turn | undefined> {
    const db = database()
    // An order may be older than the first run after a deployment, which comes within 5 minutes.
    const since = at(-5 * MINUTE)
    if (db.dialect === "mysql")
      await db.run`insert into polar_sync (server, name, due_at, since) values (${server}, ${name}, ${at()}, ${since}) on duplicate key update name = values(name)`
    else
      await db.run`insert into polar_sync (server, name, due_at, since) values (${server}, ${name}, ${at()}, ${since}) on conflict do nothing`
    const row = await db.first<{
      due_at: Date | string
      since: Date | string
      seen_to: Date | string | null
    }>`select due_at, since, seen_to from polar_sync where server = ${server} and name = ${name} and due_at <= ${at()}`
    if (!row) return undefined
    const { changes } =
      await db.run`update polar_sync set due_at = ${at(JOB_CLAIM)} where server = ${server} and name = ${name} and due_at = ${row.due_at}`
    if (changes === 0) return undefined
    return { since: new Date(row.since), seenTo: row.seen_to === null ? undefined : new Date(row.seen_to) }
  }

  async function finish(name: Job, due: Date, seenTo: Date | null = null): Promise<void> {
    await database()
      .run`update polar_sync set due_at = ${due}, seen_to = ${seenTo} where server = ${server} and name = ${name}`
  }

  /** Which of the events `ids` have a row. */
  async function known(ids: string[]): Promise<Set<string>> {
    const found = new Set<string>()
    // D1 binds at most 100 values.
    for (let from = 0; from < ids.length; from += 90) {
      const some = ids.slice(from, from + 90)
      const list = createSqlFragment((dialect, first) => ({
        text: some.map((_, index) => (dialect === "postgres" ? `$${first + index}` : "?")).join(", "),
        values: some,
      }))
      const rows = await database().sql<{
        id: string
      }>`select id from polar_events where server = ${server} and id in (${list})`
      for (const { id } of rows) found.add(id)
    }
    return found
  }

  /** Whether the config lists the product of an order, looked up once for each product. */
  function createListed(): (order: PolarOrder) => Promise<boolean> {
    const found = new Map<string | null, Promise<boolean>>()
    return (order) => {
      let listed = found.get(order.product)
      if (!listed) {
        listed = orders.productOf(order).then((name) => name !== undefined)
        found.set(order.product, listed)
      }
      return listed
    }
  }

  /** The IDs of the events an order is to have, if its product is listed. */
  const factsOf = (order: PolarOrder): string[] => {
    const paid = order.paid ? [paidEventId(order.id)] : []
    const refund = order.refunded > 0 ? [refundEventId(order.id, order.refunded)] : []
    return [...paid, ...refund]
  }

  /** Tells of the orders in `items` that no webhook told of, and has their customers read. */
  async function catchUp(
    items: unknown[],
    isListed: (order: PolarOrder) => Promise<boolean>,
    log: Logger,
  ): Promise<Date | undefined> {
    const found: Array<{ order: PolarOrder; facts: string[] }> = []
    let last: Date | undefined
    for (const item of items) {
      const order = orderOf(item)
      if (!order) {
        log.error(`polar: GET ${ORDERS} answered with an order that cannot be read, which is not told`)
        continue
      }
      last = new Date(order.createdAt)
      const facts = factsOf(order)
      if (facts.length && (await isListed(order))) found.push({ order, facts })
    }
    const told = await known(found.flatMap(({ facts }) => facts))
    for (const { order, facts } of found) {
      if (facts.every((id) => told.has(id))) continue
      await orders.apply(order, { paidAt: new Date(order.createdAt), refunded: true })
      const { externalId, deleted } = order.customer
      if (externalId !== null && !deleted) await checkBy(database(), server, externalId, at())
    }
    return last
  }

  /** Once an hour: the orders of the last days, in as many runs as they need. */
  async function readOrders(signal: AbortSignal, log: Logger): Promise<void> {
    const turn = await turnOf("orders")
    if (!turn) return
    const from = new Date(Math.max(turn.since.getTime(), now() - ORDERS_OF, turn.seenTo?.getTime() ?? 0))
    const isListed = createListed()
    let last = turn.seenTo
    for (let page = 1; page <= MOST_PAGES; page++) {
      if (signal.aborted) break
      const query = { created_after: from.toISOString(), sorting: "created_at", limit: PAGE, page }
      const answer = await call("GET", ORDERS, { query })
      if (!answer.ok) throw refused("GET", ORDERS, answer)
      const items: unknown = isObject(answer.data) ? answer.data.items : undefined
      if (!Array.isArray(items)) throw unavailable(`answered GET ${ORDERS} without a list`, {})
      last = (await catchUp(items, isListed, log)) ?? last
      if (items.length < PAGE) return finish("orders", at(HOUR))
    }
    // Two orders may have one time, so the next list begins just before the last one.
    await finish("orders", at(), last ? new Date(last.getTime() - 1) : null)
  }

  /** Whether the copy was read after the check was due, so that it says what came of the payment. */
  const isRead = (asOf: Date | undefined, { checkAt }: DueCheckout) => asOf !== undefined && asOf >= checkAt

  /** Has the customers read whose checkout began a while ago or was paid by an order. */
  async function readBuyers(signal: AbortSignal): Promise<void> {
    const db = database()
    for (const checkout of await dueCheckouts(db, server, at(), MOST)) {
      if (signal.aborted) return
      const { customer, order } = checkout
      if (order !== undefined && isRead((await readCopy(db, server, customer)).asOf, checkout)) continue
      await checkBy(db, server, customer, at())
      if (order === undefined) await takeCheck(db, server, checkout)
    }
  }

  async function readCustomers(signal: AbortSignal, log: Logger): Promise<void> {
    const db = database()
    for (const customer of await dueCustomers(db, server, at(), MOST)) {
      if (signal.aborted) return
      if (!(await takeCustomer(db, server, customer, at(CLAIM)))) continue
      try {
        await events.store(customer.id, await read(customer.id))
      } catch (error) {
        if (!(error instanceof PolarRefusedError)) throw error
        // What Polar says of one customer must not keep it from the others.
        log.error(`polar: ${error.message}`)
        const until = at(REFUSED)
        await db.run`update polar_customers set check_at = ${until} where server = ${server} and id = ${customer.id} and check_at < ${until}`
      }
    }
  }

  /** Whether an order paid for the product and none of its benefits is there. A subscription that is over, or of another product by now, owes none. */
  function opensNothing(product: string, state: CustomerState): boolean {
    const listed = Object.hasOwn(names.products, product) ? names.products[product] : undefined
    if (!listed?.benefits.length) return false
    if (listed.interval && !state.subscriptions.some((subscription) => subscription.product === product)) return false
    return !state.benefits.some(({ benefit }) => listed.benefits.includes(benefit))
  }

  async function checkPaid(signal: AbortSignal, log: Logger): Promise<void> {
    const db = database()
    for (const checkout of await dueCheckouts(db, server, at(), MOST)) {
      if (signal.aborted) return
      const { customer, product, order, checkAt } = checkout
      if (order === undefined) continue
      const { state, asOf } = await readCopy(db, server, customer)
      const read = isRead(asOf, checkout)
      const deleted = asOf !== undefined && state === undefined
      // A customer who cannot be read for a day is given up, or the checkout would be looked at in every run.
      if (!read && !deleted && now() - checkAt.getTime() < DAY) continue
      const nothing = read && state !== undefined && opensNothing(product, state)
      if (!(await takeCheck(db, server, checkout)) || !nothing) continue
      const benefits = names.products[product]!.benefits.join(", ")
      log.warn(diagnostic(HAMUR_W7221, { order, product: JSON.stringify(product), benefits }))
    }
  }

  /** Once a day: the rows past their time, and the products. */
  async function runDaily(): Promise<void> {
    if (!(await turnOf("daily"))) return
    const db = database()
    const before = at(-KEPT)
    await db.run`delete from polar_events where server = ${server} and emitted_at < ${before}`
    await db.run`delete from polar_customers where server = ${server} and deleted_at < ${before}`
    await products.refreshAll()
    await finish("daily", at(DAY))
  }

  return {
    /** One run. The first call that Polar does not answer ends what is asked of Polar; the events are told in any case. */
    async run({ signal, log }: { signal: AbortSignal; log: Logger }): Promise<void> {
      let failure: { error: unknown } | undefined
      try {
        await readOrders(signal, log)
        await readBuyers(signal)
        await readCustomers(signal, log)
        await checkPaid(signal, log)
        if (!signal.aborted) await runDaily()
      } catch (error) {
        failure = { error }
      }
      await events.tellDue(signal)
      // A Polar that is down is in the log already, and the next run goes on.
      if (failure && (failure.error as { status?: unknown }).status !== 503) throw failure.error
    },
  }
}
