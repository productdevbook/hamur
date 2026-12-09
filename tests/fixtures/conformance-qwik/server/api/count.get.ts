import { defineHandler } from "hamur/server"

let calls = 0

export const getApiCount = defineHandler({
  route: "/api/count",
  method: "GET",
  raw: true,
  handler() {
    return { calls: ++calls }
  },
})
