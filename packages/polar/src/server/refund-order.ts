import type { Database } from "@hamur/db"
import { fail, type ActionFailure, type Logger } from "hamur/server"
import { DiagnosticError, diagnostic, sha256Hex } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_W7235 } from "../diagnostics/HAMUR_W7235.ts"
import { HAMUR_W7236 } from "../diagnostics/HAMUR_W7236.ts"
import type { Names } from "./billing.ts"
import { isRateLimited, isAbout, isMissing, refused, unreadable, type PolarCall } from "./request.ts"
import { isObject } from "./state.ts"

export type RefundReason =
  "duplicate" | "fraudulent" | "customer_request" | "service_disruption" | "satisfaction_guarantee" | "other"
export type RefundOptions = { reason: RefundReason; comment?: string; revoke?: boolean } & (
  { amount?: undefined; id?: string } | { amount: number; id: string }
)
export interface Refund {
  id: string | null
  status: "pending" | "succeeded"
  amount: number
  tax: number
  currency: string
  revoked: boolean
}
export type RefundFailure =
  { reason: "none" | "unpaid" | "refunded" | "disputed" | "busy" | "failed" } | { reason: "amount"; refundable: number }
interface Options {
  server: PolarServer
  names: Names
  database(): Database
  call: PolarCall
  externalIdOf(id: string): Promise<string | null>
  log(): Logger
  now(): number
}
const path = "/v1/refunds/"
const leaseTime = 5 * 60000

/** The lease outlives the request, even if Polar took the money and the reply was lost.
 * Use a separate prefix from the refund events that sync still has to read. */
async function reserve(db: Database, server: PolarServer, order: string, id: string, now: () => number) {
  const name = "refund-call:" + (await sha256Hex(JSON.stringify([order, id]))).slice(0, 52)
  const start = new Date(now())
  if (db.dialect === "mysql")
    await db.run`insert into polar_sync (server,name,due_at,since) values (${server},${name},${start},${start}) on duplicate key update name=values(name)`
  else
    await db.run`insert into polar_sync (server,name,due_at,since) values (${server},${name},${start},${start}) on conflict do nothing`
  let until = new Date(start.getTime() + leaseTime)
  const take =
    await db.run`update polar_sync set due_at=${until} where server=${server} and name=${name} and due_at<=${start}`
  if (!take.changes) return
  // Paging can outlast the lease. Only its current holder may send the POST.
  return {
    async release() {
      await db.run`delete from polar_sync where server=${server} and name=${name} and due_at=${until}`
    },
    async renew() {
      const at = new Date(now())
      const next = new Date(Math.max(at.getTime() + leaseTime, until.getTime() + 1))
      const renewed =
        await db.run`update polar_sync set due_at=${next} where server=${server} and name=${name} and due_at=${until} and due_at>${at}`
      if (!renewed.changes) return false
      until = next
      return true
    },
  }
}

async function prior(call: PolarCall, order: string, id: string, implicit: boolean) {
  for (let page = 1; ; page++) {
    const result = await call("GET", path, { query: { order_id: order, page, limit: 100 } })
    if (!result.ok) throw refused("GET", path, result)
    const data = result.data
    if (
      !isObject(data) ||
      !Array.isArray(data.items) ||
      !isObject(data.pagination) ||
      typeof data.pagination.max_page !== "number"
    )
      throw unreadable("answered without a refund list")
    for (const item of data.items) {
      if (!isObject(item) || item.order_id !== order || !isObject(item.metadata))
        throw unreadable("answered with an incomplete refund")
      if (item.metadata.hamur_refund !== id) continue
      if (implicit && (item.status === "failed" || item.status === "canceled")) continue
      return item
    }
    if (page >= data.pagination.max_page) return
  }
}

export function createRefundOrder({ server, names, database, call, externalIdOf, log, now }: Options) {
  async function read(order: string) {
    const url = "/v1/orders/" + encodeURIComponent(order)
    const answer = await call("GET", url)
    if (!answer.ok) {
      if (isMissing(answer)) return
      throw refused("GET", url, answer)
    }
    const row = answer.data
    if (
      !isObject(row) ||
      row.id !== order ||
      typeof row.refundable_amount !== "number" ||
      typeof row.currency !== "string" ||
      typeof row.paid !== "boolean" ||
      (row.subscription_id !== null && typeof row.subscription_id !== "string")
    )
      throw unreadable("answered with an incomplete order")
    const product = typeof row.product_id === "string" ? await externalIdOf(row.product_id) : null
    if (!product || !Object.hasOwn(names.products, product)) return
    return {
      paid: row.paid,
      refundable: row.refundable_amount,
      currency: row.currency,
      subscription: row.subscription_id,
    }
  }

  async function end(subscription: string, order: string) {
    try {
      const result = await call("PATCH", "/v1/subscriptions/" + encodeURIComponent(subscription), {
        body: { revoke: true },
      })
      if (result.ok || result.type === "AlreadyCanceledSubscription") return true
      throw refused("PATCH", "/v1/subscriptions/<id>", result)
    } catch (error) {
      // Only the safe message goes in the log. Polar's detail may repeat customer data.
      log().warn(diagnostic(HAMUR_W7235, { order }), { cause: error instanceof Error ? error.message : "unknown" })
    }
    return false
  }

  return async function refundOrder(
    order: string,
    options: RefundOptions,
  ): Promise<Refund | ActionFailure<RefundFailure>> {
    if (typeof order !== "string" || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(order))
      return fail(404, { reason: "none" })
    order = order.toLowerCase()
    const id = options.id === undefined && options.amount === undefined ? order : options.id
    if (
      typeof id !== "string" ||
      !id.trim() ||
      id.length > 500 ||
      (options.amount !== undefined && id.toLowerCase() === order)
    )
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "refundOrder: id",
        expected: "a non-empty refund ID up to 500 characters, different from the order ID for a partial refund",
        shown: typeof id,
      })
    const current = await read(order)
    if (!current) return fail(404, { reason: "none" })
    if (!current.paid) return fail(409, { reason: "unpaid" })
    const { subscription, refundable, currency } = current
    const lease = await reserve(database(), server, order, id, now)
    let uncertain = false
    try {
      let refund = await prior(call, order, id, options.id === undefined)
      if (refund) {
        const full = isObject(refund.metadata) ? refund.metadata.hamur_full : undefined
        if (
          options.amount !== undefined
            ? refund.amount !== options.amount
            : full === false || (full !== true && refundable > 0)
        )
          return fail(422, { reason: "amount", refundable })
      }
      if (!refund) {
        if (!lease) return fail(409, { reason: "busy" })
        if (!refundable) {
          if (subscription && options.revoke === true)
            return {
              id: null,
              amount: 0,
              tax: 0,
              currency,
              status: "succeeded",
              revoked: await end(subscription, order),
            }
          if (!subscription && options.revoke) log().warn(diagnostic(HAMUR_W7236, { order }))
          return fail(409, { reason: "refunded" })
        }
        const amount = options.amount === undefined ? refundable : options.amount
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > refundable)
          return fail(422, { reason: "amount", refundable })
        if (!(await lease.renew())) return fail(409, { reason: "busy" })
        uncertain = true
        const answer = await call("POST", path, {
          body: {
            order_id: order,
            reason: options.reason,
            comment: options.comment,
            amount,
            metadata: { hamur_refund: id, hamur_full: options.amount === undefined },
            ...(!subscription && options.revoke === true ? { revoke_benefits: true } : {}),
          },
        }).catch((error) => {
          if (error instanceof DiagnosticError || isRateLimited(error)) uncertain = false
          throw error
        })
        if (!answer.ok) {
          uncertain = false
          if (answer.type === "RefundDisputedPayment") return fail(409, { reason: "disputed" })
          if (
            isAbout(answer, "amount") ||
            answer.type === "RefundedAlready" ||
            (answer.status === 422 && answer.type === "PolarRequestValidationError")
          ) {
            const latest = await read(order)
            if (!latest) return fail(404, { reason: "none" })
            if (!latest.refundable) return fail(409, { reason: "refunded" })
            if (amount > latest.refundable || isAbout(answer, "amount"))
              return fail(422, { reason: "amount", refundable: latest.refundable })
          }
          throw refused("POST", path, answer)
        }
        if (!isObject(answer.data)) throw unreadable("answered without a refund")
        refund = answer.data
      }
      const { id: receipt, status, amount, tax_amount: tax } = refund
      if (refund.order_id !== order || typeof receipt !== "string") throw unreadable("answered with a different refund")
      if (status === "failed" || status === "canceled") {
        uncertain = false
        return fail(409, { reason: "failed" })
      }
      if (
        (status !== "pending" && status !== "succeeded") ||
        typeof amount !== "number" ||
        typeof tax !== "number" ||
        refund.currency !== currency
      )
        throw unreadable("answered with an incomplete refund")
      uncertain = false
      if (!subscription && options.revoke && !refund.revoke_benefits) log().warn(diagnostic(HAMUR_W7236, { order }))
      const revoked = subscription
        ? options.revoke === true && (await end(subscription, order))
        : refund.revoke_benefits === true
      return { id: receipt, status, amount, tax, currency, revoked }
    } finally {
      if (!uncertain) await lease?.release()
    }
  }
}
