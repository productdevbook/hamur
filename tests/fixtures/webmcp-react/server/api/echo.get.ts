import { getCookie, defineHandler } from "hamur/server"

export const getApiEcho = defineHandler({
  route: "/api/echo",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { echo: "webmcp-echo", session: getCookie(event, "session") ?? null }
  },
})
