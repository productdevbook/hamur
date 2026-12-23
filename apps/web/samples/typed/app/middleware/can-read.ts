import { abortNavigation, defineRouteMiddleware } from "hamur/app"
import { userContext } from "../context.ts"

export default defineRouteMiddleware((to, from, ctx) => {
  if (!ctx.context.get(userContext)?.can("read")) return abortNavigation({ status: 403 })
})
