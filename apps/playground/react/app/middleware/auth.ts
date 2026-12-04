import { defineRouteMiddleware, redirect } from "hamur/app"

export default defineRouteMiddleware((to) => (to.query.guest ? redirect("/") : undefined))
