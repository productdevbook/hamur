import { defineRouteMiddleware, permanentRedirect, setPageLayout } from "hamur/app"

export default defineRouteMiddleware((to, _from, ctx) => {
  if (to.path === "/home") return permanentRedirect("/")
  if (to.path === "/login") setPageLayout("guest", ctx, { props: { compact: true } })
})
