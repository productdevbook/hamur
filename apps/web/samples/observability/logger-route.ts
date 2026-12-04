import { defineHandler, useLogger } from "hamur/server"

export const placeOrder = defineHandler({
  route: "/api/orders",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    event.log.info("Order received", { items: 3, token: "not-written" })

    const audit = useLogger().child({ name: "audit" })
    audit.warn("Large order", { items: 3 })

    try {
      await Promise.reject(new Error("Payment provider timed out"))
    } catch (error) {
      event.log.error(error, "Payment failed", { provider: "acme" })
    }

    return { ok: true }
  },
})
