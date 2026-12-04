import { defineRouteMiddleware, rewrite } from "hamur/app"

export default defineRouteMiddleware(() => rewrite("/login", { status: 401 }))
