import type { HamurRedirect } from "hamur/app"
import { fail, type ActionFailure, type HamurEvent } from "hamur/server"
import type { ProductName } from "../index.ts"
import type { PolarInterval } from "../types.ts"
import type { Access, Who } from "./access.ts"
import { refused, unavailable, isAbout } from "./request.ts"
import { isRunning, type Shop, type OpenSubscription } from "./shop.ts"
import { isObject, INTERVALS } from "./state.ts"

export type CancelReason =
  | "customer_service"
  | "low_quality"
  | "missing_features"
  | "switched_service"
  | "too_complex"
  | "too_expensive"
  | "unused"
  | "other"
export type CancelFailure = { reason: "none" | "several" | "busy" }
export type PauseFailure = { reason: CancelFailure["reason"] | "cancelled" | "trial" | "paused" | "until" }
export type ResumeFailure = { reason: CancelFailure["reason"] | "unpaid" | "paused" }
export interface Subscription {
  id: string
  product: ProductName
  status: "active" | "trialing" | "past_due" | "unpaid" | "paused" | "trial_ended"
  amount: number
  currency: string
  interval: PolarInterval
  intervalCount: number
  quantity: number | null
  renewsAt: string | null
  endsAt: string | null
  pausesAt: string | null
  resumesAt: string | null
  next: { product: ProductName | null; quantity: number | null; at: string } | null
}

type Plan = OpenSubscription & { product: ProductName }
type Decision<R extends string> = R | undefined | Record<string, unknown>
const changed = new Set([
  "CannotPauseSubscription",
  "NotPausedSubscription",
  "NoScheduledPause",
  "SubscriptionNotScheduledToCancel",
  "AlreadyCanceledSubscription",
])
const quantity = (row: Record<string, unknown>) =>
  typeof row.seats === "number" ? row.seats : typeof row.units === "number" ? row.units : null
const date = (v: unknown) => (typeof v === "string" ? v : null)

export function createPlans(shop: Shop, access: Pick<Access, "asked">) {
  const list = async (id: string, polarId?: string) =>
    shop.ownOf(await shop.subscriptionsOf(id, polarId ? { polarId } : undefined))
  async function describe(plan: Plan): Promise<Subscription> {
    const { id, product, status, cancelled, data } = plan
    const {
      amount,
      currency,
      recurring_interval: interval,
      recurring_interval_count: count,
      current_period_end: end,
      pending_update: pending,
    } = data
    if (
      typeof amount !== "number" ||
      typeof currency !== "string" ||
      !INTERVALS.has(interval) ||
      typeof count !== "number" ||
      typeof end !== "string"
    )
      throw unavailable("answered GET /v1/subscriptions/ with an incomplete subscription", {})
    let next: Subscription["next"] = null
    if (isObject(pending) && typeof pending.applies_at === "string") {
      const name = typeof pending.product_id === "string" ? await shop.externalIdOf(pending.product_id) : null
      next = {
        product: name && Object.hasOwn(shop.names.products, name) ? (name as ProductName) : null,
        quantity: quantity(pending),
        at: pending.applies_at,
      }
    }
    const pausesAt = data.pause_at_period_end === true ? end : null
    const endsAt = date(data.ends_at) ?? (cancelled ? end : null)
    return {
      id,
      product,
      status,
      amount,
      currency,
      interval: interval as PolarInterval,
      intervalCount: count,
      quantity: quantity(data),
      renewsAt: isRunning(plan) && !endsAt && !pausesAt ? end : null,
      endsAt,
      pausesAt,
      resumesAt: date(data.resumes_at),
      next,
    }
  }

  async function update<R extends string>(
    event: HamurEvent,
    product: ProductName,
    caller: string,
    decide: (p: Plan) => Decision<R>,
    invalidUntil?: R,
  ): Promise<HamurRedirect | ActionFailure<{ reason: R | CancelFailure["reason"] }>> {
    shop.checkPlan(caller, product)
    const { id, linked } = await shop.buyer(event)
    const matches = async () => (await list(id, linked?.polarId)).filter((p) => p.product === product)
    const items = await matches()
    if (items.length > 1) return fail(409, { reason: "several" })
    const plan = items[0]
    if (!plan) return fail(409, { reason: "none" })
    const body = decide(plan)
    if (typeof body === "string") return fail(409, { reason: body })
    if (body) {
      const path = "/v1/subscriptions/" + encodeURIComponent(plan.id)
      const answer = await shop.call("PATCH", path, { body })
      if (!answer.ok) {
        if (answer.type === "SubscriptionLocked") return fail(409, { reason: "busy" })
        if (invalidUntil && isAbout(answer, "resumes_at")) return fail(409, { reason: invalidUntil })
        if (!answer.type || !changed.has(answer.type)) throw refused("PATCH", path, answer)
        // A stale button cannot authorize a different change, even on a replacement of the same product.
        const again = await matches()
        if (again.length > 1) return fail(409, { reason: "several" })
        if (again[0]?.id !== plan.id)
          return caller === "cancelPlan" && !again.length
            ? shop.afterPlan(event, id, false)
            : fail(409, { reason: "none" })
        const now = decide(again[0])
        if (typeof now === "string") return fail(409, { reason: now })
        if (now) throw refused("PATCH", path, answer)
      }
    }
    return shop.afterPlan(event, id, !!body)
  }
  return {
    async getSubscriptions(who: Who): Promise<Subscription[]> {
      if ("request" in who) {
        const buyer = await shop.buyer(who)
        return Promise.all((await list(buyer.id, buyer.linked?.polarId)).map(describe))
      }
      const asked = await access.asked("getSubscriptions", who)
      return asked ? Promise.all((await list(asked.id, asked.polarId)).map(describe)) : []
    },
    cancelPlan(event: HamurEvent, product: ProductName, options: { reason?: CancelReason; comment?: string } = {}) {
      return update<never>(event, product, "cancelPlan", (plan) => {
        if (plan.cancelled && isRunning(plan)) return
        return {
          ...(isRunning(plan) ? { cancel_at_period_end: true } : { revoke: true }),
          customer_cancellation_reason: options.reason,
          customer_cancellation_comment: options.comment,
        }
      })
    },
    pausePlan(event: HamurEvent, product: ProductName, options: { until?: Date | string } = {}) {
      return update<PauseFailure["reason"]>(
        event,
        product,
        "pausePlan",
        ({ status, cancelled, data }) => {
          if (cancelled) return "cancelled"
          if (status === "trialing") return "trial"
          if (status === "paused") return "paused"
          if (status !== "active") return "none"
          const until = options.until
          const time =
            until === undefined
              ? null
              : until instanceof Date
                ? until.getTime()
                : typeof until === "string"
                  ? Date.parse(until)
                  : NaN
          if (
            time !== null &&
            (!Number.isFinite(time) || !(time > shop.now() && time > Date.parse(String(data.current_period_end))))
          )
            return "until"
          if (data.pause_at_period_end === true)
            return time === (typeof data.resumes_at === "string" ? Date.parse(data.resumes_at) : null)
              ? undefined
              : "paused"
          return { pause_at_period_end: true, ...(time === null ? {} : { resumes_at: new Date(time).toISOString() }) }
        },
        "until",
      )
    },
    resumePlan(event: HamurEvent, product: ProductName, options: { charge?: true } = {}) {
      return update<ResumeFailure["reason"]>(event, product, "resumePlan", (plan) => {
        if (plan.status === "paused") return options.charge === true ? { resume: true } : "paused"
        if (!isRunning(plan)) return "unpaid"
        if (plan.cancelled) return { cancel_at_period_end: false }
        if (plan.data.pause_at_period_end === true) return { pause_at_period_end: false }
        return
      })
    },
  }
}
