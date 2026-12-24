import { redirect, type HamurRedirect } from "hamur/app"
import { fail, type ActionFailure, type HamurEvent } from "hamur/server"
import { clearMemo, DiagnosticError } from "hamur/server/internal"
import type { ProductName } from "../index.ts"
import { isAbout, refused, unavailable } from "./request.ts"
import { isRunning, noteFailure, sendTo, type OpenSubscription, type Shop } from "./shop.ts"
import { isObject } from "./state.ts"
import { sellsSeats } from "./billing.ts"
import { HAMUR_E7201 } from "../diagnostics/HAMUR_E7201.ts"

/** Why there is no portal: Polar does not know the customer, who never bought anything. */
export interface PortalFailure {
  reason: "none"
}

/** Why the plan stays as it is. */
export interface PlanFailure {
  reason: "none" | "unpaid" | "several" | "cancelled" | "busy" | "payment"
}

const SESSIONS = "/v1/customer-sessions/"

/** `openPortal` and `changePlan`. */
export function createPortal(shop: Shop) {
  const { redirect: targets, call } = shop

  function checkPlan(name: unknown) {
    if (!shop.productOf("changePlan", name).interval)
      throw new DiagnosticError(HAMUR_E7201, {
        subject: "changePlan: product",
        expected: "a product with an interval",
        shown: JSON.stringify(name),
      })
  }

  /**
   * What Polar is to change for the subscription to be, or become, one for `name`; `undefined` when it is, and `"busy"` when that
   * would also undo what the seller planned for the next period.
   */
  async function changeTo(name: string, { product, pending }: OpenSubscription): Promise<object | "busy" | undefined> {
    const next = pending?.product ?? null
    if (next === null && product === name) return undefined
    if (next !== null && (await shop.externalIdOf(next)) === name) return undefined
    if (pending && !pending.alone) return "busy"
    return product === name ? { pending_update: null } : { external_product_id: name }
  }

  return {
    async openPortal(event: HamurEvent): Promise<HamurRedirect | ActionFailure<PortalFailure>> {
      const buyer = await shop.buyer(event, true)
      const { id, linked, member, pays } = buyer
      const restricted = pays === false
      let holder = id
      let person: string | undefined
      let expected = linked?.polarId
      if (restricted || (!member && sellsSeats(shop.names) && !linked && !(await shop.customerAt(id)))) {
        const user = member?.id ?? id
        const rows = await shop.database().sql<{ member_id: string; customer_id: string; polar_id: string }>`
          select m.member_id,m.customer_id,m.polar_id from polar_members m join polar_customers c on c.server=m.server and c.id=m.customer_id and c.polar_id=m.polar_id
          where m.server=${shop.server} and m.user_id=${user} and m.ended_at is null and c.deleted_at is null and c.delete_at is null and (${restricted ? 1 : 0}=0 or m.customer_id=${id}) order by m.member_id`
        for (const found of rows) {
          if (expected && found.polar_id !== expected) continue
          const check = await call(
            "GET",
            `/v1/customers/${encodeURIComponent(found.polar_id)}/members/${encodeURIComponent(found.member_id)}`,
          )
          if (
            !check.ok ||
            !isObject(check.data) ||
            check.data.id !== found.member_id ||
            check.data.customer_id !== found.polar_id ||
            check.data.role !== "member"
          )
            continue
          holder = found.customer_id
          person = found.member_id
          expected = found.polar_id
          break
        }
        if (!person) return fail(409, { reason: "none" })
      }
      const body = {
        external_customer_id: holder,
        ...(person ? { member_id: person } : {}),
        return_url: shop.addressOf(event, targets.account),
      }
      const answer = await call("POST", SESSIONS, { body })
      if (!answer.ok) {
        if (isAbout(answer, "external_customer_id")) return fail(409, { reason: "none" })
        throw refused("POST", SESSIONS, answer)
      }
      if (expected && (!isObject(answer.data) || answer.data.customer_id !== expected))
        return fail(409, { reason: "none" })
      const url = isObject(answer.data) ? answer.data.customer_portal_url : undefined
      if (typeof url !== "string" || !/^https?:\/\//.test(url))
        throw unavailable(`answered POST ${SESSIONS} without a portal`, {})
      return sendTo(event, url)
    },

    async changePlan(
      event: HamurEvent,
      name: ProductName,
      options?: { from: ProductName },
    ): Promise<HamurRedirect | ActionFailure<PlanFailure>> {
      checkPlan(name)
      const from = options?.from
      if (options !== undefined) checkPlan(from)
      const { id, linked } = await shop.buyer(event)
      // The state at Polar, and so the copy, stays old for seconds after a change; the list does not.
      const open = shop.ownOf(await shop.subscriptionsOf(id, linked))
      const matches = from === undefined ? open : open.filter((row) => row.product === from)
      if (matches.length > 1) return fail(409, { reason: "several" })
      const subscription = matches[0]
      if (!subscription) return fail(409, { reason: "none" })
      if (!isRunning(subscription)) return fail(409, { reason: "unpaid" })
      // Polar takes the present plan without a word, and the subscription still ends.
      if (subscription.cancelled) return fail(409, { reason: "cancelled" })
      const body = await changeTo(name, subscription)
      if (body === "busy") return fail(409, { reason: "busy" })
      if (body) {
        const path = `/v1/subscriptions/${encodeURIComponent(subscription.id)}`
        const answer = await call("PATCH", path, { body })
        if (!answer.ok) {
          if (answer.status === 402) return fail(402, { reason: "payment" })
          if (answer.status === 409) return fail(409, { reason: "busy" })
          if (answer.type === "AlreadyCanceledSubscription") return fail(409, { reason: "cancelled" })
          throw refused("PATCH", path, answer)
        }
      }
      try {
        await shop.refresh(id)
      } catch (error) {
        noteFailure(event, error)
      }
      if (body) await shop.readAgain(id)
      clearMemo(event)
      return redirect(targets.account, 303)
    },
  }
}
