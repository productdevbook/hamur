import { defineHandler } from "hamur/server"

let count = 0

export const count2 = defineHandler({
  route: "/count2",
  method: "*",
  raw: true,
  handler() {
    return { count: ++count }
  },
})
