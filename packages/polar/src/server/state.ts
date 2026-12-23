import type { PolarInterval } from "../types.ts"

export interface StateSubscription {
  id: string
  /** The product's external ID. */
  product: string | null
  status: "active" | "trialing"
  amount: number
  currency: string
  interval: PolarInterval
  periodEnd: string
  cancelled: boolean
  endsAt: string | null
  trialEnd: string | null
}

/** What `polar_customers.state` holds: what Polar says a customer has, of every app of the organization, and nobody's name or address. */
export interface CustomerState {
  /** The external ID of each granted benefit, by the grant that gave it. */
  benefits: Array<{ grant: string; benefit: string }>
  subscriptions: StateSubscription[]
  meters: Array<{ meter: string; used: number; included: number; balance: number }>
  /** Since when a customer who had something has nothing. */
  emptySince?: string
}

/** A state, whose it is by Polar's own ID, and when Polar gave it. */
export interface DatedState {
  state: CustomerState
  /** `undefined` when Polar did not name the customer, as in a 404. */
  polarId: string | undefined
  asOf: Date
  /** Of a customer who is deleted in Polar, whose external ID a new one may have by now. */
  deleted?: boolean
}

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** Polar tries a failed card for up to 21 days, so a customer who lost everything may come back without a webhook. */
const WATCHED_AFTER_LOSS = 30 * DAY

export const INTERVALS: ReadonlySet<unknown> = new Set<PolarInterval>(["day", "week", "month", "year"])

export const emptyState = (): CustomerState => ({ benefits: [], subscriptions: [], meters: [] })

export const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null

/** Thrown inside `stateOf` for a field that is not what Polar's schema says. */
class Unreadable extends Error {}

function text(value: unknown): string {
  if (typeof value !== "string" || value === "") throw new Unreadable()
  return value
}

function amount(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Unreadable()
  return value
}

function time(value: unknown): string {
  const at = Date.parse(text(value))
  if (Number.isNaN(at)) throw new Unreadable()
  return new Date(at).toISOString()
}

const orNull = (value: unknown, read: (value: unknown) => string): string | null =>
  value === null || value === undefined ? null : read(value)

function rows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isObject)) throw new Unreadable()
  return value
}

function subscriptionOf(row: Record<string, unknown>): StateSubscription[] {
  const { status, recurring_interval: interval } = row
  if (status !== "active" && status !== "trialing") return []
  if (!INTERVALS.has(interval)) throw new Unreadable()
  const endsAt = orNull(row.ends_at, time)
  return [
    {
      id: text(row.id),
      product: orNull(row.external_product_id, text),
      status,
      amount: amount(row.amount),
      currency: text(row.currency),
      interval: interval as PolarInterval,
      periodEnd: time(row.current_period_end),
      cancelled: row.cancel_at_period_end === true || endsAt !== null,
      endsAt,
      trialEnd: orNull(row.trial_end, time),
    },
  ]
}

/** What is kept of a customer state of Polar; `undefined` for anything else, which must never read as a customer who has nothing. */
export function stateOf(data: unknown): CustomerState | undefined {
  if (!isObject(data)) return undefined
  if (data.deleted_at !== null && data.deleted_at !== undefined) return emptyState()
  try {
    return {
      benefits: rows(data.granted_benefits).flatMap(({ id, external_benefit_id: benefit }) =>
        benefit === null ? [] : [{ grant: text(id), benefit: text(benefit) }],
      ),
      subscriptions: rows(data.active_subscriptions).flatMap(subscriptionOf),
      meters: rows(data.active_meters).flatMap(({ external_meter_id: meter, ...units }) =>
        meter === null
          ? []
          : [
              {
                meter: text(meter),
                used: amount(units.consumed_units),
                included: amount(units.credited_units),
                balance: amount(units.balance),
              },
            ],
      ),
    }
  } catch (error) {
    if (error instanceof Unreadable) return undefined
    throw error
  }
}

/** Polar's own ID of the customer of `data`. A deleted customer keeps it; the external ID can be that of a new customer at once. */
export const polarIdOf = (data: unknown): string | undefined =>
  isObject(data) && typeof data.id === "string" && data.id !== "" ? data.id : undefined

/** A database may give the keys of a JSON value back in another order. */
const canonical = ({ emptySince: _, ...held }: CustomerState): string =>
  JSON.stringify(held, (_key, value: unknown) =>
    isObject(value) && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  )

/** Whether both say that the customer has the same. */
export const isSameState = (a: CustomerState, b: CustomerState): boolean => canonical(a) === canonical(b)

const isEmpty = ({ benefits, subscriptions }: CustomerState): boolean => !benefits.length && !subscriptions.length

/** `next` with the time since which the customer has nothing, for one who had something in `previous`. */
export function following(previous: CustomerState | undefined, next: CustomerState, asOf: Date): CustomerState {
  if (!isEmpty(next) || !previous) return next
  const emptySince = isEmpty(previous) ? previous.emptySince : asOf.toISOString()
  return emptySince === undefined ? next : { ...next, emptySince }
}

/** When the state is to be read from Polar again in case a webhook is lost; `null` for a customer with nothing to lose. */
export function checkAt(state: CustomerState, asOf: Date): Date | null {
  const now = asOf.getTime()
  if (isEmpty(state)) {
    const lost = state.emptySince === undefined ? undefined : Date.parse(state.emptySince)
    return lost !== undefined && now < lost + WATCHED_AFTER_LOSS ? new Date(now + DAY) : null
  }
  const ends = state.subscriptions
    .flatMap(({ periodEnd, trialEnd, endsAt }) => [periodEnd, trialEnd, endsAt])
    .flatMap((end) => (end === null ? [] : [Date.parse(end) + HOUR]))
    .filter((at) => at > now)
  return new Date(Math.min(now + DAY, ...ends))
}
