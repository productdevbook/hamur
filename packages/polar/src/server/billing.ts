import type { BenefitName, MeterName, ProductName } from "../index.ts"
import type { PolarInterval, PolarProduct } from "../types.ts"
import { emptyState, type CustomerState, type StateSubscription } from "./state.ts"

/** What a customer has, of what the config lists. Times are ISO 8601. */
export interface Billing {
  /** The benefits that are open, by external ID. */
  access: BenefitName[]
  subscriptions: Array<{
    id: string
    /** `null` for a product the config does not list. */
    product: ProductName | null
    status: "active" | "trialing"
    /** In the smallest unit of the currency. */
    quantity: number | null
    amount: number
    currency: string
    interval: PolarInterval
    /** Every how many intervals it is paid; `null` where the config does not say, as for a product it does not list. */
    intervalCount: number | null
    /** Expected renewal, `null` once cancelled. Customer state omits scheduled pauses. */
    renewsAt: string | null
    endsAt: string | null
    trialEndsAt: string | null
  }>
  meters: Partial<Record<MeterName, { used: number; included: number; balance: number }>>
  /** Paid, and Polar has not granted the benefits yet. */
  activating: ProductName[]
}

/** The names of the config, which are all an answer holds: a copy has those of every app of the organization. */
export interface Names {
  products: Readonly<Record<string, PolarProduct>>
  meters: readonly string[]
}

export const sellsSeats = ({ products }: Names): boolean =>
  Object.values(products).some((product) => product.per === "seat")

export const benefitsOf = ({ products }: Names): string[] => [
  ...new Set(Object.values(products).flatMap(({ benefits }) => benefits)),
]

const subscriptionOf = (
  {
    id,
    product,
    status,
    seats,
    units,
    amount,
    currency,
    interval,
    periodEnd,
    cancelled,
    endsAt,
    trialEnd,
  }: StateSubscription,
  names: Names,
): Billing["subscriptions"][number] => {
  const listed = product !== null && Object.hasOwn(names.products, product) ? names.products[product]! : undefined
  return {
    id,
    product: listed ? (product as ProductName) : null,
    status,
    quantity: seats ?? units ?? null,
    amount,
    currency,
    interval,
    // Polar's state of a customer has the interval and not the count.
    intervalCount: listed?.interval === interval ? (listed.intervalCount ?? 1) : null,
    renewsAt: cancelled ? null : periodEnd,
    endsAt,
    trialEndsAt: status === "trialing" ? trialEnd : null,
  }
}

/** `paid`: the products whose checkout was paid a short time ago. */
export function billingOf(state: CustomerState | undefined, names: Names, paid: readonly string[] = []): Billing {
  const { benefits, subscriptions, meters: counted } = state ?? emptyState()
  const granted = new Set(benefits.map(({ benefit }) => benefit))
  const seats = sellsSeats(names)
  const meters = counted
    .filter(({ meter }) => names.meters.includes(meter))
    .map(({ meter, used, included, balance }) => [meter, { used, included, balance }] as const)
  return {
    access: benefitsOf(names).filter((benefit) => granted.has(benefit)) as BenefitName[],
    subscriptions: subscriptions.map((subscription) => subscriptionOf(subscription, names)),
    meters: Object.fromEntries(meters) as Billing["meters"],
    activating: Object.entries(names.products)
      .filter(
        ([name, product]) =>
          paid.includes(name) &&
          !product.benefits.every((benefit) =>
            benefits.some((g) => g.benefit === benefit && (!seats || (product.per === "seat") === (g.to === "member"))),
          ),
      )
      .map(([name]) => name as ProductName),
  }
}
