import { requireUser } from "@hamur/auth/middleware"
import { createError, defineHandler } from "hamur/server"
import { findById } from "./accounts.ts"

export const dashboard = defineHandler({
  route: "/api/dashboard",
  method: "GET",
  middleware: [requireUser],
  async handler(_, { context }) {
    const account = await findById(context.user.id)
    if (!account) throw createError({ status: 404, message: "Account not found" })
    return { name: account.name, email: account.email, plan: account.plan }
  },
})
