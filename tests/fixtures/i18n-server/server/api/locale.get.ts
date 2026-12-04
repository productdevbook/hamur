import { defineHandler } from "hamur/server"

export const getApiLocale = defineHandler({
  route: "/api/locale",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    return event.context.locale
  },
})
