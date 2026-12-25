import { polarRequest, refundOrder } from "@hamur/polar/server"
import { defineListener, isActionFailure } from "hamur/server"

export default defineListener({
  on: "polar.order.paid",
  async run({ order, duplicateOf, reason, amount, tax }, { log }) {
    if (!duplicateOf || reason !== "purchase") return
    const current = await polarRequest("GET", `/v1/orders/${encodeURIComponent(order)}`)
    if (!current || typeof current !== "object" || !("refundable_amount" in current)) return
    const refundable = current.refundable_amount
    if (typeof refundable !== "number" || refundable <= 0 || refundable !== amount - tax) return
    const result = await refundOrder(order, { reason: "duplicate", amount: refundable, id: `duplicate:${order}` })
    if (!isActionFailure(result)) return
    if (result.data.reason === "busy") throw new Error("Refund in progress")
    log.warn("Review this duplicate payment", { order, reason: result.data.reason })
  },
})
