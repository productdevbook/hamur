import { redirect } from "hamur/app"
import { defineMiddleware, useSession } from "hamur/server"

export const session = defineMiddleware(async ({ event }) => {
  const { data } = await useSession<{ user?: string }>(event)
  event.context.user = data.user ?? null
})

export const securityHeaders = defineMiddleware(async ({ event, next }) => {
  const answer = await next()
  event.response.headers.set("x-frame-options", "DENY")
  return answer
})

export const admin = defineMiddleware(({ event }) => {
  if (!event.context.user) throw redirect("/login")
})
