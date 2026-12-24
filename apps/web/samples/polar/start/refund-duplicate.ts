import { polarRequest } from "@hamur/polar/server"
import { defineListener } from "hamur/server"

export default defineListener({
  on: "polar.order.paid",
  async run({ order, duplicateOf, reason, amount, tax }) {
    if (!duplicateOf || reason !== "purchase") return
    const current = await polarRequest("GET", `/v1/orders/${encodeURIComponent(order)}`)
    if (!current || typeof current !== "object" || !("refundable_amount" in current)) return
    const refundable = current.refundable_amount
    if (typeof refundable !== "number" || refundable <= 0 || refundable !== amount - tax) return
    await polarRequest("POST", "/v1/refunds/", {
      body: { order_id: order, reason: "duplicate", amount: refundable },
    })
  },
})
