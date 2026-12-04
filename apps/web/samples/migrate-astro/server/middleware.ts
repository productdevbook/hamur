import { redirect } from "hamur/app"
import { defineMiddleware, getCookie } from "hamur/server"

export const session = defineMiddleware(({ event }) => {
  event.context.user = getCookie(event, "user") ?? null
})

export const admin = defineMiddleware(({ event }) => {
  if (!event.context.user) throw redirect("/login")
})
