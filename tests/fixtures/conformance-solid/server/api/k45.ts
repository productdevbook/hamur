import { createError, defineHandler } from "hamur/server"

export const apiK45 = defineHandler({
  route: "/api/k45",
  method: "*",
  raw: true,
  handler() {
    throw createError({ status: 404, message: "k45 nope", data: { reason: "gone" } })
  },
})
