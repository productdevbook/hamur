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

export const k80WithUser = defineMiddleware<
  {},
  { user: { name: string; token: string; side: string; greet(): string } }
>({
  server({ next }) {
    const name = "ada"
    return next({
      context: { user: { name, token: "k80-secret-token", side: "server", greet: () => `hi ${name}` } },
    })
  },
})
