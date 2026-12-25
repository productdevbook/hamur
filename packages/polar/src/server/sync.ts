import type { Database } from "@hamur/db"
import type { Logger } from "hamur/server"
import { diagnostic, DiagnosticError } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"
import { createAsking, isAboutOne, type Asking } from "./asking.ts"
import type { Names } from "./billing.ts"
import { deleteGuestCheckouts, dueCheckouts, moveCheck, takeCheck, type DueCheckout } from "./checkouts.ts"
import { checkBy, dueCustomers, readCopy, takeCustomer } from "./copy.ts"
import type { Deletions } from "./deletions.ts"
import { disputeOf } from "./disputes.ts"
import { listValues } from "./event-rows.ts"
import type { Events } from "./events.ts"
import { createFill } from "./fill.ts"
import { deleteGuestCounts } from "./guests.ts"
import { orderOf, paidEventId, refundEventId, type OrderNews, type Orders, type PolarOrder } from "./orders.ts"
import type { Products } from "./products.ts"
import { PolarRefusedError, refused, unreadable, type PolarCall } from "./request.ts"
import { dueRefunds, endRefund, moveRefund, noteRefunds, refundOf } from "./refunds.ts"
import { isObject, type CustomerState, type DatedState } from "./state.ts"
import type { Usage } from "./usage.ts"
import { acceptInvite, dueInvites, forgetUnused } from "./seat-claims.ts"
import { firstSeat, waitingSeats } from "./first-seat.ts"
import { sellsSeats } from "./billing.ts"
import { HAMUR_W7221 } from "../diagnostics/HAMUR_W7221.ts"

export interface SyncOptions {
  server: PolarServer
  names: Names
  database(): Database
  call: PolarCall
  /** The state of a customer, asked of Polar. */
  read(id: string): Promise<DatedState>
  /** Those that write an event and leave the telling to the end of the run. */
  events: Events
  orders: Orders
  products: Pick<Products, "refreshAll">
  usage: Pick<Usage, "sendDue" | "isDue">
  deletions: Pick<Deletions, "sendDue" | "followCheckouts" | "isDue">
  now(): number
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** The most of one run: of the buyers who wait, of the other customers, of the checkouts and of the orders with a refund. */
const MOST = 100
/** How long a run has a customer to itself. */
const CLAIM = 2 * MINUTE
/** When what Polar does not answer is asked for again, if it answers the rest; and if it answers nothing. */
const UNREAD = HOUR
const DOWN = 10 * MINUTE
/** How long a run has the orders, or the daily work, to itself. */
const JOB_CLAIM = 10 * MINUTE
/** Orders older than this are not looked for. */
const ORDERS_OF = 3 * DAY
/** How long after its payment a checkout is looked at, and for how long an order with a refund is tried. */
const CHECKED_FOR = 7 * DAY
const TRIED_FOR = 30 * DAY
/** How much Polar's clock may be behind, and a refund late in its list. */
const OVERLAP = 5 * MINUTE
const PAGE = 100
const MOST_PAGES = 10
/** How long the rows of told events, of deleted customers and of the checkouts of guests stay. */
const KEPT = 100 * DAY
const ORDERS = "/v1/orders/"
const REFUNDS = "/v1/refunds/"

type Job = "disputes" | "open-disputes" | "orders" | "refunds" | "daily"

export interface SyncRun {
  signal: AbortSignal
  log: Logger
  /** Lists every customer of Polar first, which goes on in the runs after this one. */
  all?: boolean
}

export interface SyncResult {
  /** How many customers were read, and how many could not be and are due later. */
  read: number
  unread: number
  /** Polar answers no more for now, or not with the list of its customers or for the usage. */
  stopped: boolean
}

/** One run: its log, and whether it may ask Polar for more. */
interface Run {
  log: Logger
  asking: Asking
  goesOn(): boolean
  /** Whether the config lists the product of an order, looked up once for each product. */
  isListed(order: PolarOrder): Promise<boolean>
}

interface Turn {
  /** When the first run was: what happened before is not told. */
  since: Date
  /** Where the last run stopped in a list of orders it could not end; from when on the refunds are new. */
  seenTo: Date | undefined
}

const inTurn = <T>(a: T[], b: T[]): T[] =>
  Array.from({ length: Math.max(a.length, b.length) }, (_, at) => [
    ...a.slice(at, at + 1),
    ...b.slice(at, at + 1),
  ]).flat()

/** Puts right what a lost webhook left wrong, and tells the events that were not told. */
export function createSync({
  server,
  names,
  database,
  call,
  read,
  events,
  orders,
  products,
  usage,
  deletions,
  now,
}: SyncOptions) {
  const at = (ms = 0) => new Date(now() + ms)
  const fill = createFill({ server, database, call, now })

  /** Takes the turn of a job that is due; `undefined` when it is not, or when another run has it. */
  async function turnOf(name: Job): Promise<Turn | undefined> {
    const db = database()
    // An order may be older than the first run after a deployment, which comes within 5 minutes.
    const since = at(-OVERLAP)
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
      const rows = await database().sql<{
        id: string
      }>`select id from polar_events where server = ${server} and id in (${listValues(some)})`
      for (const { id } of rows) found.add(id)
    }
    return found
  }

  /** A product that cannot be read fails each of its orders with the one error. */
  function createListed(): Run["isListed"] {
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

  async function listOf(path: string, query: Record<string, string | number>): Promise<unknown[]> {
    const answer = await call("GET", path, { query })
    if (!answer.ok) throw refused("GET", path, answer)
    const items: unknown = isObject(answer.data) ? answer.data.items : undefined
    if (!Array.isArray(items)) throw unreadable(`answered GET ${path} without a list`)
    return items
  }

  /** The IDs of the events an order is to have, if its product is listed. */
  const factsOf = (order: PolarOrder): string[] => {
    const paid = order.paid ? [paidEventId(order.id)] : []
    const refund = order.refunded > 0 ? [refundEventId(order.id, order.refunded)] : []
    return [...paid, ...refund]
  }

  /** Writes the events of a listed order. */
  async function catchUp(order: PolarOrder, news: OrderNews, { isListed }: Run): Promise<void> {
    if (!(await isListed(order))) return
    await orders.apply(order, news)
  }

  /** Tells of the orders in `items` that no webhook told of; the time of the last one that was looked at. An order that fails is left to the next look at the last days. */
  async function catchUpAll(items: unknown[], run: Run): Promise<Date | undefined> {
    const found = items.flatMap((item) => {
      const order = orderOf(item)
      if (!order) run.log.error(`polar: GET ${ORDERS} answered with an order that cannot be read, which is not told`)
      return order ? [{ order, facts: factsOf(order) }] : []
    })
    const told = await known(found.flatMap(({ facts }) => facts))
    let last: Date | undefined
    for (const { order, facts } of found) {
      if (!run.goesOn()) break
      last = new Date(order.createdAt)
      if (facts.every((id) => told.has(id))) continue
      try {
        await catchUp(order, { at: order.refunded > 0 ? at() : last, paidAt: last, refunded: true }, run)
      } catch (error) {
        run.asking.failed(error)
        run.log.error(`polar: order ${order.id} is not told yet, its product or its customer could not be read`)
      }
    }
    return last
  }

  /** Once an hour: the orders of the last days, in as many runs as they need. */
  async function readOrders(run: Run): Promise<void> {
    const turn = await turnOf("orders")
    if (!turn) return
    const from = new Date(Math.max(turn.since.getTime(), now() - ORDERS_OF, turn.seenTo?.getTime() ?? 0))
    let last = turn.seenTo
    for (let page = 1; page <= MOST_PAGES; page++) {
      const query = { created_after: from.toISOString(), sorting: "created_at", limit: PAGE, page }
      const items = await listOf(ORDERS, query)
      run.asking.heard()
      last = (await catchUpAll(items, run)) ?? last
      if (!run.goesOn()) break
      if (items.length < PAGE) return finish("orders", at(HOUR))
    }
    // Two orders may have one time, so the next list begins just before the last one.
    await finish("orders", at(), last ? new Date(last.getTime() - 1) : null)
  }

  async function disputes({ log, asking, goesOn }: Run) {
    const turn = await turnOf("disputes")
    if (!turn) return
    const next = at(-OVERLAP)
    const from = turn.seenTo ?? turn.since
    try {
      for (let page = 1; ; page++) {
        const items = await listOf("/v1/disputes/", { sorting: "-created_at", limit: PAGE, page })
        asking.heard()
        for (const item of items) {
          if (!goesOn()) return
          const row = disputeOf(item)
          if (new Date(row.createdAt) <= from) break
          await orders.disputed(row)
        }
        if (items.length < PAGE || new Date(disputeOf(items[items.length - 1]).createdAt) <= from) break
      }
      // Polar sorts by creation, so a change to an older dispute needs its own lookup.
      if (await turnOf("open-disputes")) {
        const open = await database().sql<{
          dispute_id: string
        }>`select dispute_id from polar_disputes where server=${server} and status in ('early_warning','needs_response','under_review')`
        for (const { dispute_id } of open) {
          if (!goesOn()) return
          const row = await orders.readDispute(dispute_id)
          if (row) await orders.disputed(row)
        }
        await finish("open-disputes", at(DAY))
      }
      await finish("disputes", at(HOUR), next)
    } catch (error) {
      if (!(error instanceof DiagnosticError && error.code === "HAMUR_E7215")) throw error
      log.error(error.message)
      await finish("disputes", at(DAY), turn.seenTo ?? turn.since)
    }
  }

  /** Once an hour: which orders have a refund that is new, however old the order is. */
  async function listRefunds({ log, asking, goesOn }: Run): Promise<void> {
    const turn = await turnOf("refunds")
    if (!turn) return
    const next = at(-OVERLAP)
    const from = turn.seenTo ?? turn.since
    for (let page = 1; ; page++) {
      const items = await listOf(REFUNDS, { sorting: "-created_at", limit: PAGE, page })
      asking.heard()
      const refunds = items.flatMap((item) => {
        const refund = refundOf(item)
        if (!refund) log.error(`polar: GET ${REFUNDS} answered with a refund that cannot be read, which is not told`)
        return refund ?? []
      })
      const recent = refunds.filter(({ createdAt }) => createdAt > from)
      await noteRefunds(database(), server, recent, at())
      if (items.length < PAGE || recent.length < refunds.length) break
      if (!goesOn()) return
    }
    await finish("refunds", at(HOUR), next)
  }

  const hasPending = async (order: string): Promise<boolean> =>
    (await listOf(REFUNDS, { order_id: order, limit: PAGE })).some((item) => refundOf(item)?.status === "pending")

  /** Tells what was given back of the orders that have a new refund. */
  async function readRefunds(run: Run): Promise<void> {
    const { log, asking } = run
    const db = database()
    for (const due of await dueRefunds(db, server, at(), MOST)) {
      if (!run.goesOn()) return
      const until = at(JOB_CLAIM)
      if (!(await moveRefund(db, server, due, until))) continue
      const refund = { ...due, read: until }
      try {
        // Before the order, whose sum may lack a refund that ends between the two.
        const pending = refund.pending && (await hasPending(refund.order))
        const order = await orders.read(refund.order)
        asking.heard()
        if (order && order.refunded > 0 && !(await known([refundEventId(order.id, order.refunded)])).size)
          await catchUp(order, { at: refund.since, refunded: true }, run)
        if (pending && now() - refund.since.getTime() < TRIED_FOR) await moveRefund(db, server, refund, at(HOUR))
        else await endRefund(db, server, refund)
      } catch (error) {
        asking.failed(error)
        if (error instanceof DiagnosticError) return
        if (!isAboutOne(error)) continue
        if (now() - refund.since.getTime() < TRIED_FOR) {
          log.error(`polar: the refund of order ${refund.order} is not told yet, the order could not be read`)
          await moveRefund(db, server, refund, at(asking.answered ? UNREAD : DOWN))
        } else {
          log.error(`polar: the refund of order ${refund.order} is not told, the order could not be read for 30 days`)
          await endRefund(db, server, refund)
        }
      }
    }
  }

  /** Whether the copy was read after the check was due, so that it says what came of the payment. */
  const isRead = (asOf: Date | undefined, { checkAt }: DueCheckout) => asOf !== undefined && asOf >= checkAt

  /** Has the customers read whose checkout began a while ago or was paid by an order. */
  async function readBuyers(): Promise<void> {
    const db = database()
    for (const checkout of await dueCheckouts(db, server, false, at(), MOST)) {
      await checkBy(db, server, checkout.customer, at())
      await takeCheck(db, server, checkout)
    }
    for (const checkout of await dueCheckouts(db, server, true, at(), MOST))
      if (!isRead((await readCopy(db, server, checkout.customer)).asOf, checkout))
        await checkBy(db, server, checkout.customer, at())
  }

  /**
   * A buyer who waits and another customer in turn, the longest due first, so that neither keeps the other from being read. Whoever
   * cannot be read is due later than all who are due now, so each of them has a turn however many cannot be read.
   */
  async function readCustomers({ log, asking, goesOn }: Run): Promise<Pick<SyncResult, "read" | "unread">> {
    const db = database()
    const waiting = await dueCustomers(db, server, true, at(), MOST)
    const others = await dueCustomers(db, server, false, at(), MOST)
    const unread: string[] = []
    let count = 0
    for (const customer of inTurn(waiting, others)) {
      if (!goesOn()) break
      const until = at(CLAIM)
      if (!(await takeCustomer(db, server, customer, until))) continue
      try {
        const state = await read(customer.id)
        asking.heard()
        await events.store(customer.id, state)
        // A clock far ahead of Polar's has them due again at once, and before those who had no turn yet.
        await db.run`update polar_customers set check_at = ${at()} where server = ${server} and id = ${customer.id} and waiting = 0 and check_at < ${at()}`
        count++
      } catch (error) {
        asking.failed(error)
        if (error instanceof DiagnosticError) break
        if (error instanceof PolarRefusedError) log.error(`polar: ${error.message}`)
        if (isAboutOne(error)) unread.push(customer.id)
        // Nothing was asked about them, so they are still the first who are due.
        else await takeCustomer(db, server, { id: customer.id, read: until }, at())
      }
    }
    // What Polar says of one customer must not keep it from the others.
    const until = at(asking.answered ? UNREAD : DOWN)
    for (const id of unread)
      await db.run`update polar_customers set check_at = ${until} where server = ${server} and id = ${id} and waiting = 0 and check_at < ${until}`
    return { read: count, unread: unread.length }
  }

  const waits = async (waiting: boolean) => (await dueCustomers(database(), server, waiting, at(), 1)).length > 0

  /** Whether an order paid for the product and none of its benefits is there. A subscription that is over, or of another product by now, owes none. */
  function opensNothing(product: string, state: CustomerState): boolean {
    const listed = Object.hasOwn(names.products, product) ? names.products[product] : undefined
    if (!listed?.benefits.length) return false
    if (listed.interval && !state.subscriptions.some((subscription) => subscription.product === product)) return false
    return !state.benefits.some(({ benefit }) => listed.benefits.includes(benefit))
  }

  async function checkPaid({ log }: Run): Promise<void> {
    const db = database()
    for (const checkout of await dueCheckouts(db, server, true, at(), MOST)) {
      const { customer, product, paidAt } = checkout
      const { state, asOf } = await readCopy(db, server, customer)
      const read = isRead(asOf, checkout)
      const deleted = asOf !== undefined && state === undefined
      if (!read && !deleted && paidAt && now() - paidAt.getTime() < CHECKED_FOR) {
        await moveCheck(db, server, checkout, at(UNREAD))
        continue
      }
      const nothing = read && state !== undefined && opensNothing(product, state)
      if (!(await takeCheck(db, server, checkout)) || !nothing) continue
      const benefits = names.products[product]!.benefits.join(", ")
      log.warn(diagnostic(HAMUR_W7221, { order: checkout.order!, product: JSON.stringify(product), benefits }))
    }
  }

  /** Once a day: the rows past their time, and the products. */
  async function runDaily({ goesOn }: Run): Promise<void> {
    if (!(await turnOf("daily"))) return
    const db = database()
    const before = at(-KEPT)
    await db.run`delete from polar_events where server = ${server} and emitted_at < ${before}`
    await db.run`delete from polar_customers where server = ${server} and deleted_at < ${before} and delete_at is null`
    await deleteGuestCheckouts(db, server, before)
    await db.run`delete from polar_sync where server=${server} and name like 'refund-call:%' and due_at<=${at(-24 * HOUR)}`
    if (sellsSeats(names)) await forgetUnused(db, server, at())
    await deleteGuestCounts(db, server, at(-HOUR))
    if (!goesOn()) return
    await products.refreshAll()
    await finish("daily", at(DAY))
  }

  return {
    /** One run. What Polar does not answer is left for later, and a Polar that answers nothing is asked no more; the rest is done in any case. */
    async run({ signal, log, all }: SyncRun): Promise<SyncResult> {
      if (all) await fill.start()
      const asking = createAsking()
      let customers = { read: 0, unread: 0 }
      let listed = true
      let sent = true
      const list = async ({ goesOn }: Run) => {
        listed = false
        await fill.list({ heard: () => asking.heard(), goesOn })
        listed = true
      }
      const send = async ({ goesOn }: Run) => {
        sent = false
        await usage.sendDue({ goesOn, heard: () => asking.heard() })
        sent = true
      }
      const run: Run = { log, asking, goesOn: () => asking.open && !signal.aborted, isListed: createListed() }
      const parts: Array<{ asks: boolean; again?: boolean; work(run: Run): Promise<void> }> = [
        { asks: true, work: readOrders },
        {
          asks: true,
          work: async () => {
            if (sellsSeats(names))
              for (const row of await waitingSeats(database(), server, now())) {
                if (!run.goesOn()) break
                try {
                  await firstSeat(database(), server, call, now, row.checkout_id, log)
                } catch (error) {
                  log.error(error, "polar: first seat will be tried again")
                }
              }
            if (sellsSeats(names))
              for (const row of await dueInvites(database(), server, at())) {
                if (!run.goesOn()) break
                try {
                  await acceptInvite(database(), server, call, now, row, log)
                } catch (error) {
                  log.error(error, "polar: seat invitation will be tried again")
                }
              }
          },
        },
        { asks: true, work: disputes },
        { asks: true, work: listRefunds },
        { asks: true, work: readRefunds },
        { asks: true, work: list },
        { asks: false, work: readBuyers },
        // Orders that cannot be read say nothing of the customers.
        { asks: true, again: true, work: async (own) => void (customers = await readCustomers(own)) },
        { asks: false, work: checkPaid },
        // Before a deletion, after which Polar has nobody to count it for.
        { asks: true, work: send },
        { asks: false, work: runDaily },
        { asks: true, work: (run) => deletions.followCheckouts(run) },
        // After the daily work, so that the row outlives the last webhook of a customer who is deleted at Polar only now.
        { asks: true, work: (run) => deletions.sendDue(run) },
      ]
      for (const { asks, again, work } of parts) {
        if (signal.aborted) break
        if (again) asking.again()
        if (asks && !run.goesOn()) continue
        try {
          await work(run)
        } catch (error) {
          asking.failed(error)
          if (error instanceof PolarRefusedError) log.error(`polar: ${error.message}`)
        }
      }
      await events.tellDue(signal)
      // A Polar that is down is in the log already, and the next run goes on.
      if (asking.error) throw asking.error.value
      return { ...customers, stopped: !asking.open || !listed || !sent }
    },

    /** Whether a run now would find something to do. */
    async isDue(): Promise<boolean> {
      const db = database()
      if ((await fill.left()) === "due") return true
      const job =
        await db.first`select name from polar_sync where server = ${server} and due_at <= ${at()} and name not like 'fill:%' and name not like 'refund-call:%' and name not in ('seats','open-disputes') limit 1`
      if (job || (await waits(true)) || (await waits(false))) return true
      const checkouts = await Promise.all([true, false].map((paid) => dueCheckouts(db, server, paid, at(), 1)))
      if (checkouts.some((rows) => rows.length > 0) || (await usage.isDue())) return true
      if (sellsSeats(names) && (await waitingSeats(database(), server, now())).length) return true
      if (sellsSeats(names) && (await dueInvites(database(), server, at())).length) return true
      return deletions.isDue()
    },

    /** Whether the list of Polar's customers goes on in the next run, or another process is at it. */
    listLeft: () => fill.left(),

    /** The customers that are due. */
    async due(): Promise<string[]> {
      const rows = await database().sql<{
        id: string
      }>`select id from polar_customers where server = ${server} and check_at <= ${at()} and delete_at is null and deleted_at is null and id not in ('.', '..')`
      return rows.map(({ id }) => id)
    },
  }
}
