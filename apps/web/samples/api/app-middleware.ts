import { createError, defineRouteMiddleware, redirect } from "hamur/app"
import type { Middleware, MiddlewareContext } from "hamur/app"

const guard: Middleware = (to, from, ctx: MiddlewareContext) => {
  if (to.path.startsWith("/admin") && ctx.state.get("role") !== "admin") {
    if (ctx.state.has("role")) throw createError({ status: 403, message: "Admins only" })
    return redirect("/login")
  }
}

export default defineRouteMiddleware(guard)
