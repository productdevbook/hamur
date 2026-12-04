import { defineMiddleware } from "hamur/server"

export const middleware01User = defineMiddleware(({ event }) => {
  event.context.user = event.request.headers.get("x-user") ?? undefined
  event.response.headers.set("x-middleware", "1")
})
