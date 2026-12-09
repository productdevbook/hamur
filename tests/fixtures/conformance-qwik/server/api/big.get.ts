import { defineHandler } from "hamur/server"

export const getApiBig = defineHandler({
  route: "/api/big",
  method: "GET",
  raw: true,
  handler() {
    return { big: "big-payload" }
  },
})
