import { defineRouteMiddleware, redirect } from "hamur/app"

export default defineRouteMiddleware(() => redirect("/login"))
