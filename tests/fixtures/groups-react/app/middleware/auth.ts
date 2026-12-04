import { defineRouteMiddleware, redirect } from "hamur/app"
import { groupSession } from "#server"

export default defineRouteMiddleware(async () => {
  if (!(await groupSession())) return redirect("/login")
})
