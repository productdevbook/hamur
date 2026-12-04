import { defineHandler } from "hamur/server"

export const getApiEchoSlug = defineHandler({
  route: "/api/echo/:slug",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return { echo: event.params.slug }
  },
})
