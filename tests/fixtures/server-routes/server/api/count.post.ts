import { defineHandler } from "hamur/server"

let count = 0

export const postApiCount = defineHandler({
  route: "/api/count",
  method: "POST",
  raw: true,
  handler() {
    return { count: ++count }
  },
})
