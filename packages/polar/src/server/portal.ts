import { redirect, type HamurRedirect } from "hamur/app"
import { fail, type ActionFailure, type HamurEvent } from "hamur/server"
import { clearMemo, DiagnosticError } from "hamur/server/internal"
import type { ProductName } from "../index.ts"
import { refused, unavailable } from "./request.ts"
import { isRunning, noteFailure, sendTo, type Shop } from "./shop.ts"
import { isObject } from "./state.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** Why there is no portal: Polar does not know the customer, who never bought anything. */
export interface PortalFailure {
  reason: "none"
}

/** Why the plan stays as it is. */
export interface PlanFailure {
  reason: "none" | "unpaid" | "several" | "busy" | "payment"
}

const SESSIONS = "/v1/customer-sessions/"

/** Whether a 422 is about the customer and not about another field. */
const isAboutCustomer = (detail: unknown): boolean =>
  Array.isArray(detail) &&
  detail.some((item) => isObject(item) && Array.isArray(item.loc) && item.loc.includes("external_customer_id"))

/** `openPortal` and `changePlan`. */
export function createPortal(shop: Shop) {
  const { redirect: targets, call } = shop

  return {
    async openPortal(event: HamurEvent): Promise<HamurRedirect | ActionFailure<PortalFailure>> {
      const { id } = await shop.buyer(event)
      const body = { external_customer_id: id, return_url: shop.addressOf(event, targets.account) }
      const answer = await call("POST", SESSIONS, { body })
      if (!answer.ok) {
        if (answer.status === 422 && isAboutCustomer(answer.detail)) return fail(409, { reason: "none" })
        throw refused("POST", SESSIONS, answer)
      }
      const url = isObject(answer.data) ? answer.data.customer_portal_url : undefined
      if (typeof url !== "string" || !/^https?:\/\//.test(url))
        throw unavailable(`answered POST ${SESSIONS} without a portal`, {})
      return sendTo(event, url)
    },

    async changePlan(event: HamurEvent, name: ProductName): Promise<HamurRedirect | ActionFailure<PlanFailure>> {
      if (!shop.productOf("changePlan", name).interval)
        throw new DiagnosticError(HAMUR_E7201, {
          subject: "changePlan: product",
          expected: "a product with an interval",
          shown: JSON.stringify(name),
        })
      const { id } = await shop.buyer(event)
      const done = () => redirect(targets.account, 303)
      const held = (await shop.stateOf(id))?.subscriptions ?? []
      if (held.length === 1 && held[0]!.product === name) return done()

      const open = await shop.subscriptionsOf(id)
      const running = open.filter(isRunning)
      if (running.length > 1) return fail(409, { reason: "several" })
      const subscription = running[0]
      if (!subscription) return fail(409, { reason: open.length ? "unpaid" : "none" })
      if (subscription.product !== name) {
        const path = `/v1/subscriptions/${encodeURIComponent(subscription.id)}`
        const answer = await call("PATCH", path, { body: { external_product_id: name } })
        if (!answer.ok) {
          if (answer.status === 402) return fail(402, { reason: "payment" })
          if (answer.status === 409) return fail(409, { reason: "busy" })
          throw refused("PATCH", path, answer)
        }
      }
      try {
        await shop.refresh(id)
      } catch (error) {
        noteFailure(event, error)
      }
      clearMemo(event)
      return done()
    },
  }
}
