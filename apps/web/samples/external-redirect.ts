import { defineRouteMiddleware, redirect } from "hamur/app"

export default defineRouteMiddleware((to) => {
  if (to.path === "/billing") return redirect("https://billing.example.com/", { external: true })
})
