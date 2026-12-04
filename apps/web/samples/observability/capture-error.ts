import { captureError, defineHandler } from "hamur/server"

declare function sendReceipt(orderId: string): Promise<void>

export const receipt = defineHandler({
  route: "/api/receipt",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    try {
      await sendReceipt("order-1")
    } catch (error) {
      captureError(event, error, { tags: { area: "mail" } })
    }
    return { ok: true }
  },
})
