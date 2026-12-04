import { defineHandler } from "hamur/server"

let count = 0

export const apiCount = defineHandler({
  route: "/api/count",
  method: "*",
  raw: true,
  handler() {
    return { count: ++count }
  },
})
