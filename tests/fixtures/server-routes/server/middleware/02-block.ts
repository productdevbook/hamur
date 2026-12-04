import { defineMiddleware } from "hamur/server"

export const middleware02Block = defineMiddleware(({ event }) => {
  if (event.url.pathname === "/blocked") return new Response("blocked by middleware", { status: 403 })
})
