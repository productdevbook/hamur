import { defineHandler } from "hamur/server"

export const getApiXk = defineHandler({
  route: "/api/xk",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { xk: event.request.headers.get("x-k") }
  },
})
