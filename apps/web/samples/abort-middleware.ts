import { abortNavigation, defineRouteMiddleware } from "hamur/app"

export default defineRouteMiddleware((to, from, ctx) => {
  if (to.path.startsWith("/checkout") && ctx.state.get("cart") === undefined) return abortNavigation()
})
