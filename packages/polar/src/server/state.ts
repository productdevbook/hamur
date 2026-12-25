import type { PolarInterval } from "../types.ts"

export interface StateSubscription {
  id: string
  /** The product's external ID. */
  product: string | null
  status: "active" | "trialing"
  amount: number
  currency: string
  interval: PolarInterval
  seats?: number | null
  units?: number
  periodEnd: string
  cancelled: boolean
  endsAt: string | null
  trialEnd: string | null
}

/** What `polar_customers.state` holds: what Polar says a customer has, of every app of the organization, and nobody's name or address. */
export interface Grant {
  grant: string
  benefit: string
  member?: string
  user?: string
  to?: "member" | "customer"
  ask?: boolean
  benefitId?: string | null
  /** Absent in older copies. Null means the grant was read and has no key. */
  licenseKey?: string | null
  /** In a combined seat view only, the customer whose grant this is. */
  payer?: string
}
export interface CustomerState {
  /** The external ID of each granted benefit, by the grant that gave it. */
  benefits: Grant[]
  subscriptions: StateSubscription[]
  meters: Array<{ meter: string; used: number; included: number; balance: number }>
  /** Since when a customer who had something has nothing. */
  emptySince?: string
  /** Benefits that the last states lack and nobody was told of yet, each since when; with `back` one that a state has again since then. */
  leaving?: Array<{ benefit: string; member?: string; since: string; back?: string }>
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

/** Thrown inside `readable` for a field that is not what Polar's schema says. */
class Unreadable extends Error {}

/** What `read` makes of an answer of Polar; `undefined` when a field is not what it should be. */
export function readable<T>(read: () => T): T | undefined {
  try {
    return read()
  } catch (error) {
    if (error instanceof Unreadable) return undefined
    throw error
  }
}

export function text(value: unknown): string {
  if (typeof value !== "string" || value === "") throw new Unreadable()
  return value
}

export function amount(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Unreadable()
  return value
}

export function time(value: unknown): string {
  const at = Date.parse(text(value))
  if (Number.isNaN(at)) throw new Unreadable()
  return new Date(at).toISOString()
}

export const orNull = (value: unknown, read: (value: unknown) => string): string | null =>
  value === null || value === undefined ? null : read(value)

export function fieldsOf(value: unknown): Record<string, unknown> {
  if (!isObject(value)) throw new Unreadable()
  return value
}

function rows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isObject)) throw new Unreadable()
  return value
}

function subscriptionOf(row: Record<string, unknown>, seats: boolean): StateSubscription[] {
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
      ...(typeof row.units === "number" ? { units: row.units } : {}),
      ...(seats && (row.seats === null || typeof row.seats === "number") ? { seats: row.seats } : {}),
      periodEnd: time(row.current_period_end),
      cancelled: row.cancel_at_period_end === true || endsAt !== null,
      endsAt,
      trialEnd: orNull(row.trial_end, time),
    },
  ]
}

/** What is kept of a customer state of Polar; `undefined` for anything else, which must never read as a customer who has nothing. */
export function stateOf(data: unknown, seats = false): CustomerState | undefined {
  if (!isObject(data)) return undefined
  if (data.deleted_at !== null && data.deleted_at !== undefined) return emptyState()
  return readable(() => ({
    benefits: rows(data.granted_benefits).flatMap((row) => {
      if (row.external_benefit_id === null) return []
      const grant: Grant = {
        grant: text(row.id),
        benefit: text(row.external_benefit_id),
        benefitId: null,
        licenseKey: null,
      }
      if ((seats || row.benefit_type === "downloadables") && typeof row.member_id === "string")
        grant.member = row.member_id
      if (seats && typeof row.external_member_id === "string") grant.user = row.external_member_id
      // A grant with no member cannot open a file. Keep null so it is not mistaken for an old copy.
      if (grant.member && row.benefit_type === "downloadables" && typeof row.benefit_id === "string")
        grant.benefitId = row.benefit_id
      if (
        row.benefit_type === "license_keys" &&
        isObject(row.properties) &&
        typeof row.properties.license_key_id === "string"
      )
        grant.licenseKey = row.properties.license_key_id
      return [grant]
    }),
    subscriptions: rows(data.active_subscriptions).flatMap((row) => subscriptionOf(row, seats)),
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
  }))
}

/** Polar's own ID of the customer of `data`. A deleted customer keeps it; the external ID can be that of a new customer at once. */
export const polarIdOf = (data: unknown): string | undefined =>
  isObject(data) && typeof data.id === "string" && data.id !== "" ? data.id : undefined

/** A database may give the keys of a JSON value back in another order. */
const canonical = ({ emptySince: _, leaving: _leaving, ...held }: CustomerState): string =>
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

/** What the app is told of a new state. */
export interface AccessChange {
  granted: string[]
  revoked: string[]
  /** The benefits that are gone, or back, for less than `settle` ms. */
  leaving: NonNullable<CustomerState["leaving"]>
}

/**
 * Which of the `listed` benefits `next` has gained and lost. Polar can say that one is gone and seconds later that it is not, so it is
 * lost once it has been gone for `settle` ms, by Polar's clock; one that is back before that was never lost. Polar also answers from a
 * cache with a state from before the loss and a later time, so one that is back is only sure once it has been for as long.
 */
export function accessChange(
  previous: CustomerState | undefined,
  next: CustomerState,
  asOf: Date,
  listed: readonly string[],
  settle: number,
): AccessChange {
  const held = new Set(next.benefits.map(({ benefit }) => benefit))
  const had = new Set(previous?.benefits.map(({ benefit }) => benefit))
  const marks = new Map(previous?.leaving?.map((mark) => [mark.benefit, mark]))
  const isSettled = (from: string) => asOf.getTime() - Date.parse(from) >= settle
  const change: AccessChange = { granted: [], revoked: [], leaving: [] }
  for (const benefit of listed) {
    const mark = marks.get(benefit)
    if (held.has(benefit)) {
      const back = mark?.back ?? asOf.toISOString()
      if (mark && !isSettled(back)) change.leaving.push({ benefit, since: mark.since, back })
      else if (!mark && !had.has(benefit)) change.granted.push(benefit)
    } else if (mark || had.has(benefit)) {
      const since = mark && !mark.back ? mark.since : asOf.toISOString()
      if (isSettled(since)) change.revoked.push(benefit)
      else change.leaving.push({ benefit, since })
    }
  }
  return change
}

/** When the state is to be read from Polar again in case a webhook is lost; `null` for a customer with nothing to lose. */
export function checkAt(state: CustomerState, asOf: Date, settle = 0): Date | null {
  const now = asOf.getTime()
  const leaving = state.leaving?.map(({ since, back }) => Date.parse(back ?? since) + settle) ?? []
  if (isEmpty(state)) {
    const lost = state.emptySince === undefined ? undefined : Date.parse(state.emptySince)
    const watched = lost !== undefined && now < lost + WATCHED_AFTER_LOSS ? [now + DAY] : []
    const next = [...leaving, ...watched]
    return next.length ? new Date(Math.min(...next)) : null
  }
  const ends = state.subscriptions
    .flatMap(({ periodEnd, trialEnd, endsAt }) => [periodEnd, trialEnd, endsAt])
    .flatMap((end) => (end === null ? [] : [Date.parse(end) + HOUR]))
    .filter((at) => at > now)
  const retry = state.benefits.some((g) => g.ask) ? now + 60000 : now + DAY
  return new Date(Math.min(retry, ...leaving, ...ends))
}
