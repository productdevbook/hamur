import { defineHandler } from "hamur/server"

export const apiPlain = defineHandler({
  route: "/api/plain",
  method: "*",
  raw: true,
  handler() {
    return { from: "js" }
  },
})
