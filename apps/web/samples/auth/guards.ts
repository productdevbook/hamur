import type { User } from "@hamur/auth"
import { createError, defineMiddleware } from "hamur/server"

export const requireAdmin = defineMiddleware<{ user?: User }>(({ context }) => {
  if (context.user?.role !== "admin") throw createError({ status: 403, message: "Forbidden" })
})
