import type { OrderAction, SubscriptionAction, TabCustomer, TabOrder, TabSubscription } from "../server/devtools.ts"
import { isBillable, type Actions } from "./actions.ts"
import { CURRENCY } from "./catalog.ts"
import type { Change, FakeOrder, FakeStore, FakeSubscription } from "./data.ts"
import type { createDelivery } from "./webhooks.ts"

export interface FakeTabOptions {
  store: FakeStore
  actions: Actions
  delivery: ReturnType<typeof createDelivery>
}

export interface FakeTab {
  /** The newest `most` customers with what they bought, how the webhooks stand and the IDs of those that can be sent again. */
  overview(most: number): Promise<{
    customers: Array<Omit<TabCustomer, "access">>
    sent: string[]
    held: boolean
    waiting: number
  }>
  /** Does `action` and waits until the app has answered its webhooks; what is wrong when nothing with this `id` can have it. */
  act(action: string, id: string | undefined): Promise<string | undefined>
}

function subscriptionActions(row: FakeSubscription): SubscriptionAction[] {
  if (!isBillable(row)) return []
  return row.status === "active" && !row.cancelAtPeriodEnd
    ? ["renew", "failPayment", "endPeriod", "revoke"]
    : row.status === "active"
      ? ["endPeriod", "revoke"]
      : ["renew", "revoke"]
}

function orderActions(row: FakeOrder): OrderAction[] {
  if (!row.paid || row.refunded >= row.amount) return []
  return row.subscription === null ? ["refund", "refundAndRevoke"] : ["refund"]
}

const subscriptionOf = (row: FakeSubscription): TabSubscription => ({
  id: row.id,
  product: row.product,
  status: row.status,
  periodEnd: row.periodEnd,
  cancelled: row.cancelAtPeriodEnd,
  actions: subscriptionActions(row),
})

const orderOf = (row: FakeOrder): TabOrder => ({
  id: row.id,
  product: row.product,
  amount: row.amount + row.tax,
  refunded: row.refunded,
  currency: CURRENCY,
  actions: orderActions(row),
})

/** What the Polar tab of the devtools does with the fake: by hand, and to one subscription, order or webhook, what `fakePolar` does in a test. */
export function createTab({ store, actions, delivery }: FakeTabOptions): FakeTab {
  const onSubscription: Record<SubscriptionAction, (change: Change, row: FakeSubscription) => void> = {
    renew: (change, row) => (row.status === "past_due" ? actions.payOpen(change, row) : actions.renew(change, row)),
    failPayment: actions.failRenewal,
    endPeriod(change, row) {
      if (!row.cancelAtPeriodEnd) actions.cancelAtEnd(change, row)
      actions.renew(change, row)
    },
    revoke: actions.cancelNow,
  }

  const onOrder: Record<OrderAction, (change: Change, row: FakeOrder) => void> = {
    refund: (change, row) => actions.refund(change, row, row.amount - row.refunded, false),
    refundAndRevoke: (change, row) => actions.refund(change, row, row.amount - row.refunded, true),
  }

  /** `false` when no subscription and no order with this ID can have `action` now. */
  function change(all: Change, action: string, id: string | undefined): boolean {
    const subscription = all.data.subscriptions.find((row) => row.id === id)
    const ofSubscription = subscription && subscriptionActions(subscription).find((name) => name === action)
    if (ofSubscription) {
      onSubscription[ofSubscription](all, subscription)
      return true
    }
    const order = all.data.orders.find((row) => row.id === id)
    const ofOrder = order && orderActions(order).find((name) => name === action)
    if (!ofOrder) return false
    onOrder[ofOrder](all, order)
    return true
  }

  /** Lets the webhooks go that were held, in the order they were made in or from the last to the first. */
  async function release(reversed: boolean): Promise<void> {
    const waiting = await store.change(({ data }) => {
      data.held = false
      return [...data.webhooks]
    })
    await delivery.sendAll(reversed ? waiting.toReversed() : waiting)
  }

  return {
    overview: (most) =>
      store.change(({ data }) => {
        const of = <T extends { customer: string }>(rows: T[], customer: string) =>
          rows.filter((row) => row.customer === customer).toReversed()
        return {
          customers: data.customers
            .filter(({ deletedAt }) => deletedAt === null)
            .slice(-most)
            .toReversed()
            .map(({ id, externalId }) => ({
              key: id,
              id: externalId,
              granted: [...new Set(data.grants.filter((row) => row.customer === id).map(({ benefit }) => benefit))],
              subscriptions: of(data.subscriptions, id).map(subscriptionOf),
              orders: of(data.orders, id)
                .filter(({ paid }) => paid)
                .map(orderOf),
            })),
          sent: data.sent.map((webhook) => webhook.id),
          held: data.held,
          waiting: data.webhooks.length,
        }
      }),

    async act(action, id) {
      switch (action) {
        case "hold":
          await store.change(({ data }) => {
            data.held = true
          })
          return undefined
        case "release":
        case "releaseReversed":
          await release(action === "releaseReversed")
          return undefined
        case "sendAgain": {
          const webhook = await store.change(({ data }) => data.sent.find((sent) => sent.id === id))
          if (!webhook) return "The fake has this webhook no longer"
          await delivery.sendAll([webhook])
          return undefined
        }
        default: {
          if (!(await store.change((all) => change(all, action, id))))
            return "This cannot be done now: read the tab again"
          await delivery.deliver()
          return undefined
        }
      }
    },
  }
}
