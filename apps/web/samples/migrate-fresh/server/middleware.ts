import { redirect } from "hamur/app"
import { defineMiddleware, getCookie } from "hamur/server"

export const session = defineMiddleware(({ event }) => {
  event.context.user = getCookie(event, "session") ?? null
})

export const admin = defineMiddleware(({ event }) => {
  if (!event.context.user) throw redirect("/login")
})

export const timing = defineMiddleware(async ({ event, next }) => {
  const started = performance.now()
  const answer = await next()
  event.response.headers.set("server-timing", `total;dur=${Math.round(performance.now() - started)}`)
  return answer
})
