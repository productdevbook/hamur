import { defineHandler } from "hamur/server"

let count = 0

export const feed = defineHandler({
  route: "/feed",
  method: "*",
  raw: true,
  handler() {
    return { count: ++count }
  },
})
