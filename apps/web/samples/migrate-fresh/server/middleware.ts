import { redirect } from "hamur/app"
import { defineMiddleware, useSession } from "hamur/server"

export const session = defineMiddleware(async ({ event }) => {
  const { data } = await useSession<{ user?: string }>(event)
  event.context.user = data.user ?? null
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
