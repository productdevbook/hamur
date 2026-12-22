import { createError, defineMiddleware } from "hamur/app"

export const signedIn = defineMiddleware({
  async server({ event, next }) {
    const user = event.request.headers.get("x-user")
    if (!user) throw createError({ status: 401, message: "Sign in" })
    return next({ context: { user } })
  },
})
