import { requireUser } from "@hamur/auth/middleware"
import { defineHandler } from "hamur/server"
import { findById } from "./users.ts"

export const profile = defineHandler({
  route: "/api/profile",
  method: "GET",
  middleware: [requireUser],
  async handler(_, { context }) {
    const account = await findById(context.user.id)
    return { id: context.user.id, name: context.user.name, email: account?.email ?? null }
  },
})
