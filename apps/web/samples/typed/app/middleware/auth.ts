import { defineRouteMiddleware } from "hamur/app"
import { userContext } from "../context.ts"

export default defineRouteMiddleware((to, from, ctx) => {
  ctx.context.set(userContext, { name: "Ada", can: (permission) => permission === "read" })
})
