import { defineRouteMiddleware } from "hamur/app"
import { k80User } from "../k80-context.ts"

export default defineRouteMiddleware((to, from, ctx) => {
  const name = "ada"
  ctx.context.set(k80User, {
    name,
    token: "k80-secret-token",
    side: typeof window === "undefined" ? "server" : "client",
    greet: () => `hi ${name}`,
  })
})
