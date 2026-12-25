import type { Database } from "@hamur/db"
import { fail, type ActionFailure, type Logger } from "hamur/server"
import { DiagnosticError, diagnostic, sha256Hex } from "hamur/server/internal"
import type { PolarServer } from "../types.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"
import { HAMUR_W7235 } from "../diagnostics/HAMUR_W7235.ts"
import type { Names } from "./billing.ts"
import { isAbout, isMissing, refused, unreadable, type PolarCall } from "./request.ts"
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
const minute = 60000

/** The lease outlives the request, even if Polar took the money and the reply was lost.
 * Use a separate prefix from the refund events that sync still has to read. */
async function reserve(db: Database, server: PolarServer, order: string, id: string, now: () => number) {
  const name = "refund-call:" + (await sha256Hex(JSON.stringify([order, id]))).slice(0, 52)
  const start = new Date(now())
  if (db.dialect === "mysql")
    await db.run`insert into polar_sync (server,name,due_at,since) values (${server},${name},${start},${start}) on duplicate key update name=values(name)`
  else
    await db.run`insert into polar_sync (server,name,due_at,since) values (${server},${name},${start},${start}) on conflict do nothing`
  const until = new Date(start.getTime() + minute)
  const take =
    await db.run`update polar_sync set due_at=${until} where server=${server} and name=${name} and due_at<=${start}`
  if (!take.changes) return
  // Paging can outlast the lease. Only its current holder may send the POST.
  return async () => {
    const at = new Date(now())
    const next = new Date(Math.max(at.getTime() + minute, until.getTime() + 1))
    const renewed =
      await db.run`update polar_sync set due_at=${next} where server=${server} and name=${name} and due_at=${until} and due_at>${at}`
    return renewed.changes > 0
  }
}

async function prior(call: PolarCall, order: string, id: string) {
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
      if (item.metadata.hamur_refund === id) return item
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
    } catch {
      // The money was returned. The caller needs that receipt even if cancellation failed.
    }
    log().warn(diagnostic(HAMUR_W7235, { order }))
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
    if (typeof id !== "string" || !id.trim() || id.length > 500)
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "refundOrder: id",
        expected: "a non-empty refund ID up to 500 characters",
        shown: typeof id,
      })
    const current = await read(order)
    if (!current) return fail(404, { reason: "none" })
    if (!current.paid) return fail(409, { reason: "unpaid" })
    const { subscription, refundable, currency } = current
    const renew = await reserve(database(), server, order, id, now)
    let refund = await prior(call, order, id)
    if (!refund) {
      if (!renew) return fail(409, { reason: "busy" })
      if (!refundable) {
        if (subscription && options.revoke === true)
          return { id: null, amount: 0, tax: 0, currency, status: "succeeded", revoked: await end(subscription, order) }
        return fail(409, { reason: "refunded" })
      }
      const amount = options.amount === undefined ? refundable : options.amount
      if (!Number.isSafeInteger(amount) || amount <= 0 || amount > refundable)
        return fail(422, { reason: "amount", refundable })
      if (!(await renew())) return fail(409, { reason: "busy" })
      const answer = await call("POST", path, {
        body: {
          order_id: order,
          reason: options.reason,
          comment: options.comment,
          amount,
          metadata: { hamur_refund: id },
          ...(!subscription && options.revoke === true ? { revoke_benefits: true } : {}),
        },
      })
      if (!answer.ok) {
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
    if (status === "failed" || status === "canceled") return fail(409, { reason: "failed" })
    if (
      (status !== "pending" && status !== "succeeded") ||
      typeof amount !== "number" ||
      typeof tax !== "number" ||
      refund.currency !== currency
    )
      throw unreadable("answered with an incomplete refund")
    const revoked = subscription
      ? options.revoke === true && (await end(subscription, order))
      : refund.revoke_benefits === true
    return { id: receipt, status, amount, tax, currency, revoked }
  }
}
