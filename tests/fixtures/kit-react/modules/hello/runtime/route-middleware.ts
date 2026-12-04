import { defineRouteMiddleware } from "hamur/app"

export default defineRouteMiddleware((_to, _from, { state }) => {
  state.set("routeMiddleware", "MODULE_ROUTE_MIDDLEWARE")
})
