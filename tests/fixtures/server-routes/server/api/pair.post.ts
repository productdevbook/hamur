import { defineHandler } from "hamur/server"

export const postApiPair = defineHandler({
  route: "/api/pair",
  method: "POST",
  raw: true,
  handler() {
    return { pair: "post" }
  },
})
