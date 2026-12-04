import { defineMiddleware, redirect } from "hamur/app"
import { getSession } from "../utils/auth.ts"

export const requireLogin = defineMiddleware<{}, { user: string }>(async ({ event, next }) => {
  const session = await getSession(event)
  if (!session.data.user) throw redirect("/login")
  return next({ context: { user: session.data.user } })
})
