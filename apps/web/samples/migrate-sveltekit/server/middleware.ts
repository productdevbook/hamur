import { redirect } from "hamur/app"
import { defineMiddleware, getCookie } from "hamur/server"

export const session = defineMiddleware(({ event }) => {
  event.context.user = getCookie(event, "session") ?? null
})

export const securityHeaders = defineMiddleware(async ({ event, next }) => {
  const answer = await next()
  event.response.headers.set("x-frame-options", "DENY")
  return answer
})

export const admin = defineMiddleware(({ event }) => {
  if (!event.context.user) throw redirect("/login")
})
