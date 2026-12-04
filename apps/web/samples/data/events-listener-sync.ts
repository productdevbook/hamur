import { defineListener, useStorage } from "hamur/server"

export default defineListener({
  on: "order.paid",
  async run({ orderId, total }: { orderId: string; total: number }, ctx) {
    ctx.log.info("order paid", { orderId, total })
    await useStorage("audit").setItem(`order:${orderId}`, { total, at: Date.now() })
  },
})
