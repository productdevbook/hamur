import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import { replaceFile } from "hamur/server/internal"
import type { PolarInterval } from "../types.ts"

export interface FakeCustomer {
  id: string
  createdAt: string
  /** `null` for a guest. A customer who is deleted keeps it, and another one may have it then. */
  externalId: string | null
  email: string
  name: string | null
  metadata: Record<string, unknown>
  deletedAt: string | null
}

export interface FakeCheckout {
  quantity?: number
  id: string
  secret: string
  createdAt: string
  expiresAt: string
  paid: boolean
  /** How many more answers call the paid checkout `confirmed`. */
  confirming: number
  /** The last try was declined, which the page says. */
  declined: boolean
  /** The external IDs of the products it offers; the first is sold. */
  products: string[]
  /** Polar's ID of the customer, known at the start or once it is paid. */
  customer: string | null
  externalCustomerId: string | null
  email: string | null
  name: string | null
  ip: string | null
  successUrl: string | null
  returnUrl: string | null
  allowTrial: boolean
  metadata: Record<string, unknown>
}

export interface FakeSession {
  member?: string
  id: string
  token: string
  createdAt: string
  expiresAt: string
  customer: string
  returnUrl: string | null
}

export interface FakeSubscription {
  quantity?: number
  id: string
  createdAt: string
  customer: string
  product: string
  interval: PolarInterval
  /** Every how many intervals it is paid; 1 in a file from before the fake wrote it. */
  intervalCount?: number
  checkout: string | null
  pauseAtPeriodEnd?: boolean
  pausedAt?: string
  resumesAt?: string
  reason?: string
  comment?: string
  awaitingCharge?: boolean
  status: "active" | "paused" | "trialing" | "unpaid" | "past_due" | "trial_ended" | "canceled"
  trialEnd?: string
  periodStart: string
  periodEnd: string
  cancelAtPeriodEnd: boolean
  canceledAt: string | null
  endsAt: string | null
  endedAt: string | null
  pastDueAt: string | null
  /** What changes with the next period. The fake changes a plan at once, so only a test writes one. */
  pending?: { product: string | null; fields?: Record<string, unknown> }
  metadata: Record<string, unknown>
}

export interface FakeOrder {
  quantity?: number
  id: string
  createdAt: string
  number: number
  customer: string
  product: string
  subscription: string | null
  checkout: string | null
  reason: "purchase" | "subscription_create" | "subscription_cycle" | "subscription_update"
  paid: boolean
  voided?: boolean
  paidAt?: string
  /** The price, without the tax on top of it, as is what was refunded of it. */
  amount: number
  tax: number
  invoice?: { token: string; expires: string }
  dispute?: {
    id: string
    created_at: string
    modified_at: string
    status: import("../events.ts").DisputeStatus
    payment_id: string
  }
  disputed?: boolean
  refunded: number
  /** The period it pays for. */
  period: { start: string; end: string; interval?: PolarInterval; intervalCount?: number } | null
  metadata: Record<string, unknown>
}

/** Money that was given back of an order. */
export interface FakeRefund {
  id: string
  createdAt: string
  /** The fake gives back at once, so only a test writes one that is not done. */
  status: "pending" | "succeeded" | "failed" | "canceled"
  reason?: string
  metadata?: Record<string, unknown>
  order: string
  amount: number
  tax: number
  revoke: boolean
}

/** A benefit that a subscription or an order opened. */
export interface FakeGrant {
  license?: {
    id: string
    key: string
    limit: number | null
    allowed: number | null
    usage: number
    devices: Array<{
      id: string
      label: string
      at: string
      conditions: Record<string, unknown>
      meta: Record<string, unknown>
    }>
  }
  member?: string
  id: string
  createdAt: string
  customer: string
  benefit: string
  source: string
}

export interface FakeUsage {
  /** The `external_id` of the event. */
  id: string | null
  externalCustomerId: string
  customerId?: string
  name: string
  at: string
  amount: number
}

/** What a customer had before their subscription was changed, which the next `reads` of their state still give. */
export interface FakeStale {
  customer: string
  reads: number
  state: unknown
}

/** A webhook the app has not taken yet. */
export interface FakeWebhook {
  id: string
  type: string
  body: string
}

export interface FakeData {
  files?: Array<{
    id: string
    name: string
    text: string
    benefit: string
    signed?: { token: string; expires: string }
  }>
  licenses?: Array<{ benefit: string; limit: number | null; allowed: number | null }>
  answers?: Record<string, unknown>
  createdAt: string
  /** The last time the fake gave, in milliseconds. */
  clock: number
  customers: FakeCustomer[]
  checkouts: FakeCheckout[]
  sessions: FakeSession[]
  subscriptions: FakeSubscription[]
  orders: FakeOrder[]
  refunds: FakeRefund[]
  members: Array<{ id: string; customer_id: string; external_id: string | null; email: string; role: string }>
  seats: Array<{
    id: string
    customer_id: string
    member_id: string
    order_id: string | null
    subscription_id: string | null
    status: string
  }>
  grants: FakeGrant[]
  usage: FakeUsage[]
  webhooks: FakeWebhook[]
  /** The last webhooks the app took, the newest last. */
  sent: FakeWebhook[]
  /** Webhooks wait until they are released. */
  held: boolean
  /** The status every call fails with. */
  failure: number | null
  /** For how many answers a payment is `confirmed`, and a state the old one after a change. */
  lag: { payment: number; state: number }
  stale: FakeStale[]
}

/** One change: the data, and a clock that never gives one time twice, so of two states the later one is always known. */
export interface Change {
  data: FakeData
  now(): string
}

export interface FakeStore {
  /** Runs `work` on the data, one at a time, and writes what it changed; a `work` that throws changes nothing. */
  change<T>(work: (change: Change) => T): Promise<T>
}

export const emptyData = (now: number): FakeData => ({
  createdAt: new Date(now).toISOString(),
  clock: 0,
  customers: [],
  checkouts: [],
  sessions: [],
  subscriptions: [],
  orders: [],
  refunds: [],
  grants: [],
  members: [],
  seats: [],
  usage: [],
  webhooks: [],
  sent: [],
  held: false,
  failure: null,
  lag: { payment: 0, state: 0 },
  stale: [],
})

async function textOf(file: string): Promise<string | undefined> {
  try {
    return await readFile(file, "utf8")
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") return undefined
    throw error
  }
}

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

function dataOf(text: string | undefined, now: number): FakeData {
  if (text === undefined) return emptyData(now)
  let data: FakeData
  try {
    data = { ...emptyData(now), ...(JSON.parse(text) as FakeData) }
  } catch {
    return emptyData(now)
  }
  // Before interval counts, each period was exactly one interval. The product may have changed since.
  for (const { period } of data.orders) {
    if (!period || period.interval || !Number.isFinite(Date.parse(period.start))) continue
    for (const interval of ["day", "week", "month", "year"] as const) {
      if (periodEnd(period.start, interval) !== period.end) continue
      period.interval = interval
      period.intervalCount = 1
      break
    }
  }
  return data
}

/** All but the clock, which a call that only reads moves on too. */
const contentOf = (data: FakeData): string => JSON.stringify({ ...data, clock: 0 })

/** What a process keeps of one file: `hamur dev` loads this module anew at each change, and both instances use the file. */
export interface Shared {
  clock: number
  work: Promise<unknown>
  sending: Promise<unknown>
  secret: string
}

const KEY = Symbol.for("hamur.polar.fake")
const registry = globalThis as typeof globalThis & { [KEY]?: Map<string, Shared> }

const newSecret = () => `whsec_${btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))))}`

export function sharedOf(file: string): Shared {
  const files = (registry[KEY] ??= new Map())
  let shared = files.get(file)
  if (!shared) {
    shared = { clock: 0, work: Promise.resolve(), sending: Promise.resolve(), secret: newSecret() }
    files.set(file, shared)
  }
  return shared
}

export function createStore(file: string, clock: () => number): FakeStore {
  const shared = sharedOf(file)
  async function run<T>(work: (change: Change) => T): Promise<T> {
    const text = await textOf(file)
    const data = dataOf(text, clock())
    const read = text === undefined ? undefined : contentOf(data)
    const result = work({
      data,
      now() {
        shared.clock = data.clock = Math.max(clock(), shared.clock + 1, data.clock + 1)
        return new Date(data.clock).toISOString()
      },
    })
    if (contentOf(data) === read) return result
    const next = `${JSON.stringify(data, null, 2)}\n`
    const temporary = `${file}.${crypto.randomUUID()}.tmp`
    await mkdir(dirname(file), { recursive: true })
    await writeFile(temporary, next)
    await replaceFile(temporary, file, next)
    return result
  }
  return {
    change(work) {
      const result = shared.work.then(() => run(work))
      shared.work = result.catch(() => undefined)
      return result
    },
  }
}
