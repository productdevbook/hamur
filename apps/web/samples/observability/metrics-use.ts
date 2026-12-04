import { defineHandler, useMetrics } from "hamur/server"

const orders = useMetrics().counter("shop.orders", { description: "Orders placed." })
const basket = useMetrics().histogram("shop.basket.items", {
  description: "Items per order.",
  buckets: [1, 2, 5, 10, 20],
})

export const placeOrder = defineHandler({
  route: "/api/orders",
  method: "POST",
  raw: true,
  handler() {
    orders.add(1, { plan: "pro" })
    basket.record(3, { plan: "pro" })
    return { ok: true }
  },
})
