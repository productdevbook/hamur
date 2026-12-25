import { requireUserSession } from "@hamur/auth/server"
import { refundOrder } from "@hamur/polar/server"
import { createError, defineHandler, std } from "hamur/server"

// Populate this from your own admin list on the server.
const billingAdmins = new Set<string>()

export const refundPart = defineHandler({
  method: "POST",
  input: std.object({ order: std.string(), amount: std.string({ min: 1 }), id: std.string({ min: 1 }) }),
  async handler({ order, amount, id }, { event }) {
    const { user } = await requireUserSession(event)
    if (!billingAdmins.has(user.id)) throw createError({ status: 403, message: "Billing admin required" })
    return refundOrder(order, { reason: "customer_request", amount: Number(amount), id })
  },
})
