import { defineHandler } from "hamur/server"

export const getApiPair = defineHandler({
  route: "/api/pair",
  method: "GET",
  raw: true,
  handler() {
    return { pair: "get" }
  },
})
