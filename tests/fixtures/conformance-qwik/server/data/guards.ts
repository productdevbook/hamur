import { createError, defineMiddleware, redirect } from "hamur/app"
import { signedIn } from "../utils/session.ts"

export const k78RequireUser = defineMiddleware({
  async server({ event, next }) {
    if (!signedIn(event)) throw createError({ status: 401, message: "Sign in first" })
    return next({ context: { user: "ada" } })
  },
})

export const k78RedirectUser = defineMiddleware({
  async server({ event, next }) {
    if (!signedIn(event)) throw redirect("/login")
    return next({ context: { user: "ada" } })
  },
})
