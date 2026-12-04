import { defineHandler } from "hamur/server"

export const getApiWhoami = defineHandler({
  route: "/api/whoami",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { cookie: event.request.headers.get("cookie") }
  },
})
