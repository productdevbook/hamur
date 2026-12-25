import { defineListener, useLogger } from "hamur/server"

export default defineListener({
  on: "polar.order.disputed",
  async run({ order, dispute, status, answerBy }) {
    if (status === "needs_response")
      useLogger().warn(
        `Order ${order}, dispute ${dispute}. Submit evidence in Polar by ${answerBy ?? "the dashboard deadline"}.`,
      )
  },
})
