import { defineRouteMiddleware, redirect } from "hamur/app"

export default defineRouteMiddleware((to) => {
  if (to.path === "/moved") return redirect("/text")
})
