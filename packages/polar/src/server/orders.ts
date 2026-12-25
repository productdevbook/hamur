import type { Database } from "@hamur/db"
import type { Logger } from "hamur/server"
import { diagnostic } from "hamur/server/internal"
import type { ProductName } from "../index.ts"
import type { PolarServer } from "../types.ts"
import type { Names } from "./billing.ts"
import { checkoutById, markPaid, markRefunded, noteOrder } from "./checkouts.ts"
import { checkBy, checkFrom, deleteAgain, deletedAt } from "./copy.ts"
import type { NewEvent } from "./event-rows.ts"
import type { Events } from "./events.ts"
import { firstSeat } from "./first-seat.ts"
import { linkTo } from "./links.ts"
import { customerPath } from "./read-state.ts"
import { isMissing, refused, unreadable, type PolarCall } from "./request.ts"
import { amount, fieldsOf, isObject, orNull, polarIdOf, readable, text, time } from "./state.ts"
import { HAMUR_W7239 } from "../diagnostics/HAMUR_W7239.ts"
import { readDispute, saveDispute, type Dispute } from "./disputes.ts"
import { HAMUR_W7222 } from "../diagnostics/HAMUR_W7222.ts"

/** What is read of an order of Polar. */
export interface PolarOrder {
  id: string
  createdAt: string
  quantity?: number | null
  paid: boolean
  /** With the tax, as is `refunded`. */
  amount: number
  tax: number
  refunded: number
  /** Nothing of the payment is left. */
  full: boolean
  currency: string
  reason: string
  /** Polar's ID of the product. */
  product: string | null
  subscription: string | null
  checkout: string | null
  customer: { id: string; externalId: string | null; deleted: boolean }
}

/** What to tell of an order: that it was paid, and when, and what was given back. */
export interface OrderNews {
  /** When Polar did it, as far as is known. */
  at: Date
  /** Null when the order is known to be paid but the payment time is unknown. */
  paidAt?: Date | null
  refunded?: boolean
}

export interface OrdersOptions {
  later?(work: () => Promise<void>): void | Promise<void>
  server: PolarServer
  names: Names
  database(): Database
  call: PolarCall
  /** The external ID of the product with Polar's ID. */
  externalIdOf(polarId: string): Promise<string | null>
  events: Pick<Events, "write">
  /** For how many milliseconds the state Polar gives may be the one before a change. */
  settle: number
  log(): Logger
  now(): number
}

/** How long Polar has to grant what an order paid for. */
const GRANTED_BY = 10 * 60_000

export type Orders = ReturnType<typeof createOrders>

export const paidEventId = (order: string): string => `order.paid:${order}`
export const refundEventId = (order: string, refunded: number): string => `order.refunded:${order}:${refunded}`

/** The order in `data`; `undefined` for what is none. */
export const orderOf = (data: unknown): PolarOrder | undefined =>
  readable(() => {
    const order = fieldsOf(data)
    const customer = fieldsOf(order.customer)
    const total = amount(order.total_amount)
    const refunded = amount(order.refunded_amount) + amount(order.refunded_tax_amount)
    return {
      id: text(order.id),
      createdAt: time(order.created_at),
      quantity: typeof order.seats === "number" ? order.seats : typeof order.units === "number" ? order.units : null,
      paid: order.paid === true,
      amount: total,
      tax: amount(order.tax_amount),
      refunded,
      full: order.status === "refunded" || (refunded > 0 && refunded >= total),
      currency: text(order.currency),
      reason: text(order.billing_reason),
      product: orNull(order.product_id, text),
      subscription: orNull(order.subscription_id, text),
      checkout: orNull(order.checkout_id, text),
      customer: {
        id: text(customer.id),
        externalId: orNull(customer.external_id, text),
        deleted: orNull(customer.deleted_at, time) !== null,
      },
    }
  })

/** What an order changes: the checkout it came from, and the events the app is told. */
export function createOrders({
  server,
  names,
  database,
  call,
  externalIdOf,
  events,
  settle,
  log,
  now,
  later = (work) => work(),
}: OrdersOptions) {
  /** The buyer by the app's ID. Polar still names a deleted customer by it when a new one has it, and the order is not the new one's. */
  async function buyerOf({ id, externalId, deleted }: PolarOrder["customer"]): Promise<string | null> {
    if (deleted || externalId === null) return null
    const row = await database().first<{
      polar_id: string | null
      linked: string | null
    }>`select (select polar_id from polar_customers where server = ${server} and id = ${externalId}) as polar_id,
      (select polar_id from polar_links where server = ${server} and customer = ${externalId}) as linked`
    if (row?.linked && row.linked !== id) return null
    if (!row?.polar_id || row.polar_id === id) return externalId
    const path = customerPath(externalId)
    const answer = await call("GET", path)
    if (!answer.ok) {
      if (isMissing(answer)) return null
      throw refused("GET", path, answer)
    }
    return polarIdOf(answer.data) === id ? externalId : null
  }

  /** The name of the order's product; `undefined` for one the config does not list. */
  async function productOf({ product }: PolarOrder): Promise<ProductName | undefined> {
    const name = product === null ? null : await externalIdOf(product)
    return name !== null && Object.hasOwn(names.products, name) ? (name as ProductName) : undefined
  }

  /** A paid event can arrive before an earlier one. The order's creation time is not its payment time. */
  async function duplicateOf(order: PolarOrder, product: ProductName, from: Date): Promise<string | null> {
    if (names.products[product]!.per) return null
    const benefits = names.products[product]!.benefits
    const covers = (name: string) =>
      name !== product &&
      names.products[name]!.per !== "seat" &&
      benefits.every((benefit) => names.products[name]!.benefits.includes(benefit))
    if (!benefits.length || !Object.keys(names.products).some(covers)) return null
    const customer = order.customer.id
    const result = await call("GET", "/v1/events/", {
      query: {
        customer_id: customer,
        source: "system",
        name: "order.paid",
        start_timestamp: from.toISOString(),
        limit: 100,
      },
    })
    if (!result.ok || !isObject(result.data) || !Array.isArray(result.data.items)) return null
    const payments = []
    for (const item of result.data.items) {
      if (!isObject(item) || item.source !== "system" || item.name !== "order.paid" || item.customer_id !== customer)
        continue
      const { metadata, timestamp } = item
      if (
        !isObject(metadata) ||
        typeof metadata.order_id !== "string" ||
        typeof metadata.product_id !== "string" ||
        typeof timestamp !== "string"
      )
        continue
      const at = Date.parse(timestamp)
      if (!(at >= from.getTime())) continue
      // Keep Polar's microseconds. Its order ID breaks exact ties regardless of webhook order.
      const micros = at * 1000 + Number((/\.(\d+)/.exec(timestamp)?.[1] ?? "").padEnd(6, "0").slice(3, 6))
      payments.push({ id: metadata.order_id, product: metadata.product_id, micros })
    }
    const current = payments.find((p) => p.id === order.id && p.product === order.product)
    if (!current) return null
    for (const p of payments) {
      if (p.id === order.id || p.micros > current.micros || (p.micros === current.micros && p.id > order.id)) continue
      const name = await externalIdOf(p.product)
      if (!name || !Object.hasOwn(names.products, name) || !covers(name)) continue
      const answer = await call("GET", `/v1/orders/${encodeURIComponent(p.id)}`)
      if (!answer.ok) return null
      const prior = orderOf(answer.data)
      if (
        !prior ||
        prior.id !== p.id ||
        prior.customer.id !== customer ||
        prior.product !== p.product ||
        !prior.paid ||
        prior.full ||
        prior.amount <= 0
      )
        continue
      if (prior.reason === "purchase") return prior.id
      if (prior.reason !== "subscription_create" || !isObject(answer.data)) continue
      const sub = answer.data.subscription
      if (
        isObject(sub) &&
        sub.status === "active" &&
        sub.product_id === p.product &&
        typeof sub.current_period_start === "string" &&
        Date.parse(sub.current_period_start) <= current.micros / 1000 &&
        typeof sub.current_period_end === "string" &&
        Date.parse(sub.current_period_end) > current.micros / 1000
      )
        return prior.id
    }
    return null
  }

  async function newsOf(
    order: PolarOrder,
    { at, paidAt, refunded }: OrderNews,
    observed: Date,
    checkedFrom?: Date,
  ): Promise<NewEvent[]> {
    const paid = order.paid && paidAt !== undefined ? observed : undefined
    const givenBack = refunded === true && order.refunded > 0
    if (!paid && !givenBack) return []
    const product = await productOf(order)
    if (product === undefined) return []
    const { id, currency, customer } = order
    // First, since the order is not looked at again once its events are written, and whose it is may have to be asked.
    const gone = customer.externalId === null ? undefined : await deletedAt(database(), server, customer.externalId)
    if (gone && !customer.deleted) await deleteAgain(database(), server, customer.externalId!, new Date(now()))
    if (customer.externalId !== null && !customer.deleted && !gone) {
      const settled = new Date(at.getTime() + settle)
      if (settle > 0 && settled.getTime() > now()) await checkFrom(database(), server, customer.externalId, settled)
      else await checkBy(database(), server, customer.externalId, new Date(now()))
    }
    const shared = { customer: gone ? null : await buyerOf(customer), order: id, product, currency }
    const news: NewEvent[] = []
    if (paid)
      news.push({
        id: paidEventId(id),
        name: "polar.order.paid",
        orderedAt: new Date(order.createdAt),
        payload: {
          ...shared,
          // Missing scope or inconclusive evidence must never prevent a payment notification.
          duplicateOf:
            checkedFrom &&
            shared.customer &&
            !order.full &&
            order.amount > 0 &&
            (order.reason === "purchase" || order.reason === "subscription_create")
              ? await duplicateOf(order, product, checkedFrom).catch(() => null)
              : null,
          quantity: order.quantity ?? null,
          amount: order.amount,
          tax: order.tax,
          reason: order.reason,
          subscription: order.subscription,
          paidAt: paid.toISOString(),
        },
      })
    if (givenBack)
      news.push({
        id: refundEventId(id, order.refunded),
        name: "polar.order.refunded",
        orderedAt: new Date(order.createdAt),
        payload: { ...shared, refunded: order.refunded, full: order.full },
      })
    return news
  }

  /** Warns of a payment for an account the app had deleted: its deletion ends the subscription and gives no money back. */
  async function warnOfDeleted({ id, customer }: PolarOrder, paidAt: Date | null): Promise<void> {
    if (customer.externalId === null) return
    const link = await linkTo(database(), server, customer.externalId)
    const gone = link?.polarId === customer.id ? link.endedAt : await deletedAt(database(), server, customer.externalId)
    if (!gone || (paidAt && paidAt <= gone)) return
    const warning = diagnostic(HAMUR_W7222, { order: id })
    log().warn(
      paidAt ? warning : `${warning}. Payment time unknown. Check whether it followed deletion before refunding.`,
    )
  }

  async function markCheckout(
    { id, checkout, full, paid, customer }: PolarOrder,
    paidAt: Date,
  ): Promise<{ result: string; checkedFrom?: Date }> {
    if (checkout === null) return { result: "nothing to do" }
    if (full) {
      await markRefunded(database(), server, checkout)
      return { result: "stored" }
    }
    const row = await checkoutById(database(), server, checkout)
    if (!row || !paid) return { result: "nothing to do" }
    // Polar may sell to a customer of the app who has the email address of the guest.
    if (row.guest) {
      await markPaid(database(), server, checkout, paidAt)
      return { result: "stored" }
    }
    if (customer.externalId !== row.customer)
      return { result: "not stored, the order is another customer's than the checkout" }
    await markPaid(database(), server, checkout, paidAt)
    await noteOrder(database(), server, checkout, id, new Date(now() + GRANTED_BY))
    if (names.products[row.product]?.per === "seat")
      await later(() =>
        firstSeat(database(), server, call, now, checkout, log()).catch((error) =>
          log().error(error, "polar: first seat will be tried again"),
        ),
      )
    return { result: "stored", checkedFrom: row.checkedFrom }
  }

  return {
    productOf,
    readDispute: (id: string) => readDispute(call, id),
    async disputed(change: Dispute): Promise<string> {
      const { createdAt, asOf, ...facts } = change
      const db = database()
      const prior = await db.first<{
        as_of: string
        status: string
      }>`select as_of,status from polar_disputes where server=${server} and dispute_id=${facts.dispute}`
      if (prior && prior.as_of >= asOf) return "nothing to do"
      const write = saveDispute(db, server, change)
      if (prior?.status === facts.status) {
        await write
        return "stored"
      }
      const order = await this.read(facts.order)
      if (!order) return "nothing to do"
      const product = await productOf(order)
      if (!product) return "nothing to do"
      const external = order.customer.externalId
      const customer = external && (await deletedAt(db, server, external)) ? null : await buyerOf(order.customer)
      const id = `order.disputed:${facts.dispute}:${facts.status}`
      const written = await events.write(
        [
          {
            name: "polar.order.disputed",
            id,
            orderedAt: new Date(order.createdAt),
            payload: { customer, product, ...facts },
          },
        ],
        write,
      )
      if (written.length && facts.status === "needs_response")
        log().warn(
          diagnostic(HAMUR_W7239, {
            dispute: facts.dispute,
            deadline: facts.answerBy ?? "the deadline shown in the dashboard",
          }),
        )
      return "stored"
    },

    /** The order with Polar's ID, asked of Polar; `undefined` for one it does not have. */
    async read(id: string): Promise<PolarOrder | undefined> {
      const path = `/v1/orders/${encodeURIComponent(id)}`
      const answer = await call("GET", path)
      if (!answer.ok) {
        if (isMissing(answer)) return undefined
        throw refused("GET", path, answer)
      }
      const order = orderOf(answer.data)
      if (!order) throw unreadable("answered GET /v1/orders/<id> without an order")
      return order
    },

    /** Marks the checkout of the order, has its buyer read and writes the events of `news`; says what was done. */
    async apply(order: PolarOrder, news: OrderNews): Promise<string> {
      const observed = news.paidAt ?? new Date(now())
      const { result, checkedFrom } = await markCheckout(order, observed)
      const told = await newsOf(order, news, observed, checkedFrom)
      const written = await events.write(told)
      if (news.paidAt !== undefined && written.includes(paidEventId(order.id))) await warnOfDeleted(order, news.paidAt)
      return told.length && result === "nothing to do" ? "stored" : result
    },
  }
}
