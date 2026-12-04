import { defineMiddleware, getRequestHeader } from "hamur/server"

export const locale = defineMiddleware(({ event }) => {
  event.context.locale = getRequestHeader(event, "accept-language")?.split(",")[0] ?? "en"
})
