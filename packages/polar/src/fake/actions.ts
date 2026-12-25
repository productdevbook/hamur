import { POLAR_VERSION } from "../polar-fields.ts"
import { refundedTax, type Bodies } from "./bodies.ts"
import { ORGANIZATION, PRICE, type Catalog, type CatalogProduct } from "./catalog.ts"
import {
  periodEnd,
  type Change,
  type FakeCheckout,
  type FakeCustomer,
  type FakeOrder,
  type FakeRefund,
  type FakeSession,
  type FakeSubscription,
} from "./data.ts"

const HOUR = 3_600_000

export type Actions = ReturnType<typeof createActions>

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
    const subscription = data.subscriptions.find((s) => s.id === source)
    const product = subscription?.product ?? data.orders.find((o) => o.id === source)?.product
    const licenseFor = (benefit: string) => {
      const rule = data.licenses?.find((item) => item.benefit === benefit)
      return rule
        ? {
            license: {
              id: crypto.randomUUID(),
              key: crypto.randomUUID(),
              limit: rule.limit,
              allowed: rule.allowed,
              usage: 0,
              devices: [],
            },
          }
        : {}
    }
    const seats = product !== undefined && catalog.sold(product)?.per === "seat"
    data.grants = data.grants.filter(
      (held) => held.source !== source || (benefits.includes(held.benefit) && !!held.member === seats),
    )
    if (subscription?.status === "canceled") {
      for (const seat of data.seats) if (seat.subscription_id === source) seat.status = "revoked"
    }
    if (seats) {
      for (const seat of data.seats.filter(
        (s) => (s.subscription_id ?? s.order_id) === source && s.status === "claimed",
      )) {
        for (const benefit of new Set(benefits))
          if (!data.grants.some((g) => g.source === source && g.benefit === benefit && g.member === seat.member_id))
            data.grants.push({
              id: crypto.randomUUID(),
              createdAt: now(),
              customer,
              benefit,
              source,
              ...licenseFor(benefit),
              member: seat.member_id,
            })
      }
      return
    }
    for (const benefit of new Set(benefits))
      if (!data.grants.some((held) => held.source === source && held.benefit === benefit))
        data.grants.push({
          ...licenseFor(benefit),
          id: crypto.randomUUID(),
          createdAt: now(),
          customer,
          benefit,
          source,
        })
  }

  const grantSubscription = (change: Change, subscription: FakeSubscription) =>
    grant(
      change,
      subscription.customer,
      subscription.id,
      subscription.status === "active" || subscription.status === "trialing"
        ? catalog.held(subscription.product, subscription).benefits
        : [],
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
      amount: PRICE * (fields.quantity ?? 1),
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
    data.members.push({
      id: crypto.randomUUID(),
      customer_id: customer.id,
      external_id: customer.externalId,
      email: customer.email,
      role: "owner",
    })
    data.customers.push(customer)
    return customer
  }

  /** A purchase or an ended trial. The state goes out once all of it is open; that of a new customer has gone out empty before. */
  function buy(
    change: Change,
    customer: FakeCustomer,
    product: CatalogProduct,
    {
      checkout,
      quantity = checkout?.quantity,
      tax = 0,
      endedTrial,
      grant: give = true,
    }: { quantity?: number; checkout?: FakeCheckout; tax?: number; endedTrial?: boolean; grant?: boolean } = {},
  ): void {
    const { data, now } = change
    const { name, interval, intervalCount, benefits } = product
    const shared = {
      quantity: product.per ? (quantity ?? 1) : undefined,
      customer: customer.id,
      product: name,
      checkout: checkout?.id ?? null,
      metadata: checkout?.metadata ?? {},
    }
    if (interval === null) {
      const paid = order(change, { ...shared, tax, reason: "purchase" })
      sendOrder(change, "order.paid", paid)
      if (give) grant(change, customer.id, paid.id, benefits)
      sendState(change, customer)
      return
    }
    const today = now()
    const start = endedTrial ? new Date(Date.parse(today) - 24 * HOUR).toISOString() : today
    const subscription: FakeSubscription = {
      id: crypto.randomUUID(),
      createdAt: start,
      ...shared,
      interval,
      intervalCount,
      status: endedTrial ? "trial_ended" : "active",
      periodStart: start,
      periodEnd: endedTrial ? today : periodEnd(start, interval, intervalCount),
      cancelAtPeriodEnd: false,
      canceledAt: null,
      endsAt: endedTrial ? periodEnd(today, "day", 14) : null,
      endedAt: null,
      pastDueAt: null,
    }
    data.subscriptions.push(subscription)
    if (endedTrial) {
      subscription.trialEnd = today
      sendState(change, customer)
      return
    }
    const period = { start, end: subscription.periodEnd, interval, intervalCount }
    const paid = order(change, { ...shared, tax, subscription: subscription.id, reason: "subscription_create", period })
    sendOrder(change, "order.paid", paid)
    grantSubscription(change, subscription)
    sendState(change, customer)
  }

  function startPeriod(change: Change, subscription: FakeSubscription, paid: boolean): FakeOrder {
    const { interval, intervalCount } = subscription
    if (!subscription.awaitingCharge) {
      subscription.periodStart = subscription.periodEnd
      subscription.periodEnd = periodEnd(subscription.periodStart, interval, intervalCount)
    }
    delete subscription.awaitingCharge
    const start = subscription.periodStart
    return order(change, {
      customer: subscription.customer,
      product: subscription.product,
      subscription: subscription.id,
      quantity: subscription.quantity,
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
    grant,
    grantSubscription,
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

    /** Pay an open order, or start the first paid period after a trial. */
    payOpen(change: Change, subscription: FakeSubscription): void {
      if (subscription.status === "trial_ended") {
        subscription.status = "active"
        subscription.endsAt = null
        subscription.periodEnd = change.now()
        sendOrder(change, "order.paid", startPeriod(change, subscription, true))
        settle(change, subscription)
        return
      }
      const open = change.data.orders.find((row) => row.subscription === subscription.id && !row.paid)
      subscription.status = "active"
      subscription.pastDueAt = null
      if (open) {
        open.paid = true
        open.paidAt = change.now()
        sendOrder(change, "order.paid", open)
      }
      settle(change, subscription)
    },

    resumePaused(change: Change, subscription: FakeSubscription, start = change.now()): void {
      subscription.status = "active"
      delete subscription.pausedAt
      delete subscription.resumesAt
      subscription.periodStart = start
      subscription.periodEnd = periodEnd(subscription.periodStart, subscription.interval, subscription.intervalCount)
      // Access starts before Polar attempts payment. The next renew or failPayment settles this period.
      subscription.awaitingCharge = true
      settle(change, subscription)
    },

    /** The period is over: the next one is paid, or a subscription that was cancelled ends. */
    renew(change: Change, subscription: FakeSubscription): void {
      if (subscription.status === "trialing") subscription.status = "active"
      if (subscription.cancelAtPeriodEnd && !subscription.awaitingCharge) {
        subscription.status = "canceled"
        subscription.endedAt = change.now()
      } else if (subscription.pauseAtPeriodEnd && !subscription.awaitingCharge) {
        subscription.status = "paused"
        subscription.pausedAt = subscription.periodEnd
        delete subscription.pauseAtPeriodEnd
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
      delete subscription.pauseAtPeriodEnd
      delete subscription.resumesAt
      subscription.cancelAtPeriodEnd = true
      subscription.endsAt = subscription.periodEnd
      settle(change, subscription)
    },

    resume(change: Change, subscription: FakeSubscription): void {
      delete subscription.reason
      delete subscription.comment
      subscription.cancelAtPeriodEnd = false
      subscription.canceledAt = null
      subscription.endsAt = null
      settle(change, subscription)
    },

    cancelNow(change: Change, subscription: FakeSubscription): void {
      const now = change.now()
      subscription.status = "canceled"
      subscription.canceledAt = subscription.endsAt = subscription.endedAt = now
      for (const row of change.data.orders) if (row.subscription === subscription.id && !row.paid) row.voided = true
      settle(change, subscription)
    },

    /** The product with another interval starts a period now and is paid now, less what is left of the old one. */
    changeQuantity(change: Change, row: FakeSubscription, quantity: number) {
      row.quantity = quantity
      delete row.pending
      sendState(
        change,
        change.data.customers.find((c) => c.id === row.customer)!,
      )
    },
    changeProduct(change: Change, subscription: FakeSubscription, product: CatalogProduct): void {
      const interval = product.interval!
      const { intervalCount } = product
      const renewed = interval !== subscription.interval || intervalCount !== (subscription.intervalCount ?? 1)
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

    dispute(change: Change, row: FakeOrder, status: import("../events.ts").DisputeStatus) {
      const prior = row.dispute
      const at = change.now()
      row.dispute = {
        id: prior?.id ?? crypto.randomUUID(),
        created_at: prior?.created_at ?? at,
        modified_at: at,
        status,
        payment_id: prior?.payment_id ?? crypto.randomUUID(),
      }
      row.disputed = status !== "won"
      send(change, prior ? "dispute.updated" : "dispute.created", bodies.dispute(change.data, row))
      const plan = change.data.subscriptions.find((s) => s.id === row.subscription)
      if (status === "won" && plan && isBillable(plan)) this.cancelAtEnd(change, plan)
      if (status !== "lost" && status !== "prevented") return
      if (plan) this.cancelNow(change, plan)
      else {
        for (const seat of change.data.seats) if (seat.order_id === row.id) seat.status = "revoked"
        grant(change, row.customer, row.id, [])
        sendState(change, customerOf(change, row.customer))
      }
    },
    /** `revoke` closes what the order opened; without it a refund takes no benefit away. */
    refund(
      change: Change,
      row: FakeOrder,
      amount: number,
      revoke: boolean,
      reason = "customer_request",
      metadata: Record<string, unknown> = {},
    ): FakeRefund {
      const taxBefore = refundedTax(row)
      row.refunded += amount
      const refund: FakeRefund = {
        reason,
        metadata,
        id: crypto.randomUUID(),
        createdAt: change.now(),
        status: "succeeded",
        order: row.id,
        amount,
        tax: refundedTax(row) - taxBefore,
        revoke,
      }
      change.data.refunds.push(refund)
      sendOrder(change, "order.refunded", row)
      if (!revoke) return refund
      grant(change, row.customer, row.id, [])
      sendState(change, customerOf(change, row.customer))
      return refund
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
      // Polar's customer deletion cancels billable and paused subscriptions, excluding ended trials.
      const running = data.subscriptions.filter(
        (row) => row.customer === customer.id && isBillable(row) && row.status !== "trial_ended",
      )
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
