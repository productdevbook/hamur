import { defineRouteMiddleware, redirect } from "hamur/app"
import { k78Session } from "#server"

export default defineRouteMiddleware(async () => {
  if (!(await k78Session())) return redirect("/login")
})
