import { requireUser } from "@hamur/auth/middleware"
import { defineHandler } from "hamur/server"

export const account = defineHandler({
  route: "/api/account",
  method: "GET",
  middleware: [requireUser],
  handler: (_, { context }) => context.user,
})
