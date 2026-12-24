import type { PolarInterval } from "../types.ts"
import { POLAR_VERSION } from "../polar-fields.ts"
import { refundedTax, type Bodies } from "./bodies.ts"
import { ORGANIZATION, PRICE, type Catalog, type CatalogProduct } from "./catalog.ts"
import type { Change, FakeCheckout, FakeCustomer, FakeOrder, FakeSession, FakeSubscription } from "./data.ts"

const HOUR = 3_600_000

export type Actions = ReturnType<typeof createActions>

/** The end of the period that starts at `start`; the last day of a month stands for a day the month has not. */
export function periodEnd(start: string, interval: PolarInterval, count = 1): string {
  const from = new Date(start)
  if (interval === "day" || interval === "week")
    return new Date(from.getTime() + (interval === "day" ? 1 : 7) * count * 86_400_000).toISOString()
  const end = new Date(from)
  end.setUTCMonth(from.getUTCMonth() + (interval === "month" ? 1 : 12) * count)
  if (end.getUTCDate() !== from.getUTCDate()) end.setUTCDate(0)
  return end.toISOString()
}

export const isBillable = ({ status }: FakeSubscription): boolean => status !== "canceled"

/** What happens at Polar: each action changes the data and puts the webhooks that Polar sends for it in line. */
export function createActions(catalog: Catalog, bodies: Bodies) {
  function send({ data, now }: Change, type: string, body: unknown): void {
    const id = crypto.randomUUID()
    const payload = {
      event_id: id,
      type,
      timestamp: now(),
      organization_id: ORGANIZATION,
      external_organization_id: null,
      api_version: POLAR_VERSION,
      data: body,
    }
    data.webhooks.push({ id, type, body: JSON.stringify(payload) })
  }

  const sendState = (change: Change, customer: FakeCustomer) =>
    send(change, "customer.state_changed", bodies.state(change.data, customer))

  const customerOf = ({ data }: Change, id: string) => data.customers.find((customer) => customer.id === id)!

  /** Gives and takes grants until `source` has opened exactly `benefits`. */
  function grant({ data, now }: Change, customer: string, source: string, benefits: readonly string[]): void {
    data.grants = data.grants.filter((held) => held.source !== source || benefits.includes(held.benefit))
    for (const benefit of new Set(benefits))
      if (!data.grants.some((held) => held.source === source && held.benefit === benefit))
        data.grants.push({ id: crypto.randomUUID(), createdAt: now(), customer, benefit, source })
  }

  const grantSubscription = (change: Change, subscription: FakeSubscription) =>
    grant(
      change,
      subscription.customer,
      subscription.id,
      subscription.status === "active" ? catalog.held(subscription.product, subscription).benefits : [],
    )

  function order(
    { data, now }: Change,
    fields: Pick<FakeOrder, "customer" | "product" | "reason"> & Partial<FakeOrder>,
  ): FakeOrder {
    const row: FakeOrder = {
      id: crypto.randomUUID(),
      createdAt: now(),
      number: data.orders.length + 1,
      subscription: null,
      checkout: null,
      paid: true,
      amount: PRICE,
      tax: 0,
      refunded: 0,
      period: null,
      metadata: {},
      ...fields,
    }
    data.orders.push(row)
    return row
  }

  const sendOrder = (change: Change, type: "order.paid" | "order.refunded", row: FakeOrder) =>
    send(change, type, bodies.order(change.data, row))

  function addCustomer(
    { data, now }: Change,
    fields: Pick<FakeCustomer, "externalId" | "email" | "name">,
  ): FakeCustomer {
    const customer: FakeCustomer = {
      id: crypto.randomUUID(),
      createdAt: now(),
      metadata: {},
      deletedAt: null,
      ...fields,
    }
    data.customers.push(customer)
    return customer
  }

  /** A paid purchase. The state goes out once all of it is open; that of a new customer has gone out empty before. */
  function buy(
    change: Change,
    customer: FakeCustomer,
    product: CatalogProduct,
    { checkout, tax = 0 }: { checkout?: FakeCheckout; tax?: number } = {},
  ): void {
    const { data, now } = change
    const { name, interval, intervalCount, benefits } = product
    const shared = {
      customer: customer.id,
      product: name,
      checkout: checkout?.id ?? null,
      metadata: checkout?.metadata ?? {},
    }
    if (interval === null) {
      const paid = order(change, { ...shared, tax, reason: "purchase" })
      sendOrder(change, "order.paid", paid)
      grant(change, customer.id, paid.id, benefits)
      sendState(change, customer)
      return
    }
    const start = now()
    const subscription: FakeSubscription = {
      id: crypto.randomUUID(),
      createdAt: start,
      ...shared,
      interval,
      intervalCount,
      status: "active",
      periodStart: start,
      periodEnd: periodEnd(start, interval, intervalCount),
      cancelAtPeriodEnd: false,
      canceledAt: null,
      endsAt: null,
      endedAt: null,
      pastDueAt: null,
    }
    data.subscriptions.push(subscription)
    const period = { start, end: subscription.periodEnd, interval, intervalCount }
    const paid = order(change, { ...shared, tax, subscription: subscription.id, reason: "subscription_create", period })
    sendOrder(change, "order.paid", paid)
    grantSubscription(change, subscription)
    sendState(change, customer)
  }

  function startPeriod(change: Change, subscription: FakeSubscription, paid: boolean): FakeOrder {
    const { periodEnd: start, interval, intervalCount } = subscription
    subscription.periodStart = start
    subscription.periodEnd = periodEnd(start, interval, intervalCount)
    return order(change, {
      customer: subscription.customer,
      product: subscription.product,
      subscription: subscription.id,
      reason: "subscription_cycle",
      paid,
      period: { start, end: subscription.periodEnd, interval, intervalCount },
    })
  }

  function settle(change: Change, subscription: FakeSubscription): void {
    const customer = customerOf(change, subscription.customer)
    grantSubscription(change, subscription)
    sendState(change, customer)
  }

  return {
    addCustomer,
    buy,
    sendState,

    /** Opens the portal to a customer for an hour. */
    openSession({ data, now }: Change, customer: string, returnUrl: string | null): FakeSession {
      const createdAt = now()
      const session = {
        id: crypto.randomUUID(),
        token: `polar_cst_${crypto.randomUUID().replaceAll("-", "")}`,
        createdAt,
        expiresAt: new Date(Date.parse(createdAt) + HOUR).toISOString(),
        customer,
        returnUrl,
      }
      data.sessions.push(session)
      return session
    },

    /** The card is charged again and pays the order that is open. */
    payOpen(change: Change, subscription: FakeSubscription): void {
      const open = change.data.orders.find((row) => row.subscription === subscription.id && !row.paid)
      subscription.status = "active"
      subscription.pastDueAt = null
      if (open) {
        open.paid = true
        sendOrder(change, "order.paid", open)
      }
      settle(change, subscription)
    },

    /** The period is over: the next one is paid, or a subscription that was cancelled ends. */
    renew(change: Change, subscription: FakeSubscription): void {
      if (subscription.cancelAtPeriodEnd) {
        subscription.status = "canceled"
        subscription.endedAt = change.now()
      } else sendOrder(change, "order.paid", startPeriod(change, subscription, true))
      settle(change, subscription)
    },

    /** The period is over and the card is refused, so the benefits are gone until it pays. */
    failRenewal(change: Change, subscription: FakeSubscription): void {
      startPeriod(change, subscription, false)
      subscription.status = "past_due"
      subscription.pastDueAt = change.now()
      settle(change, subscription)
    },

    cancelAtEnd(change: Change, subscription: FakeSubscription): void {
      subscription.canceledAt = change.now()
      subscription.cancelAtPeriodEnd = true
      subscription.endsAt = subscription.periodEnd
      settle(change, subscription)
    },

    resume(change: Change, subscription: FakeSubscription): void {
      subscription.cancelAtPeriodEnd = false
      subscription.canceledAt = null
      subscription.endsAt = null
      settle(change, subscription)
    },

    cancelNow(change: Change, subscription: FakeSubscription): void {
      const now = change.now()
      subscription.status = "canceled"
      subscription.canceledAt = subscription.endsAt = subscription.endedAt = now
      settle(change, subscription)
    },

    /** The product with another interval starts a period now and is paid now, less what is left of the old one. */
    changeProduct(change: Change, subscription: FakeSubscription, product: CatalogProduct): void {
      const interval = product.interval!
      const { intervalCount } = product
      const renewed = interval !== subscription.interval || intervalCount !== (subscription.intervalCount ?? 1)
      // An older file kept the interval only on the subscription. Save it before changing the product.
      for (const previous of change.data.orders) {
        if (
          previous.subscription !== subscription.id ||
          previous.product !== subscription.product ||
          !previous.period ||
          previous.period.interval
        )
          continue
        previous.period.interval = subscription.interval
        previous.period.intervalCount = subscription.intervalCount ?? 1
      }
      subscription.product = product.name
      if (renewed) {
        const start = change.now()
        const whole = Date.parse(subscription.periodEnd) - Date.parse(subscription.periodStart)
        const left = Math.max(0, Date.parse(subscription.periodEnd) - Date.parse(start))
        subscription.interval = interval
        subscription.intervalCount = intervalCount
        subscription.periodStart = start
        subscription.periodEnd = periodEnd(start, interval, intervalCount)
        const paid = order(change, {
          customer: subscription.customer,
          product: product.name,
          subscription: subscription.id,
          reason: "subscription_update",
          amount: PRICE - Math.floor(PRICE * Math.min(1, left / whole)),
          period: { start, end: subscription.periodEnd, interval, intervalCount },
        })
        sendOrder(change, "order.paid", paid)
      }
      settle(change, subscription)
    },

    /** `revoke` closes what the order opened; without it a refund takes no benefit away. */
    refund(change: Change, row: FakeOrder, amount: number, revoke: boolean): void {
      const taxBefore = refundedTax(row)
      row.refunded += amount
      change.data.refunds.push({
        id: crypto.randomUUID(),
        createdAt: change.now(),
        status: "succeeded",
        order: row.id,
        amount,
        tax: refundedTax(row) - taxBefore,
        revoke,
      })
      sendOrder(change, "order.refunded", row)
      if (!revoke) return
      grant(change, row.customer, row.id, [])
      sendState(change, customerOf(change, row.customer))
    },

    /** The customer keeps the external ID. The first state still has what they had, and a second one says that it is gone. */
    remove(change: Change, customer: FakeCustomer, anonymize: boolean): void {
      const { data } = change
      const now = change.now()
      if (anonymize) {
        const scrubbed = customer.id.replaceAll("-", "")
        customer.email = `${scrubbed}@anonymized.polar.sh`
        customer.name = customer.name && scrubbed
        customer.metadata = { ...customer.metadata, __anonymized_at: now }
      }
      if (customer.externalId !== null) customer.metadata = { ...customer.metadata, __external_id: customer.externalId }
      customer.deletedAt = now
      send(change, "customer.deleted", bodies.customer(customer))
      sendState(change, customer)
      const running = data.subscriptions.filter((row) => row.customer === customer.id && isBillable(row))
      const kept = data.grants.filter((held) => held.customer !== customer.id)
      if (!running.length && kept.length === data.grants.length) return
      for (const subscription of running) {
        subscription.status = "canceled"
        subscription.canceledAt = subscription.endsAt = subscription.endedAt = now
      }
      data.grants = kept
      sendState(change, customer)
    },
  }
}
