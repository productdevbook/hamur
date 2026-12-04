import { requireUser } from "@hamur/auth/middleware"
import { defineHandler } from "hamur/server"
import { requireAdmin } from "./guards.ts"
import { listUserRecords } from "./users.ts"

export const listUsers = defineHandler({
  method: "GET",
  middleware: [requireUser, requireAdmin],
  async handler(_, { context }) {
    const asked = context.user.id
    return (await listUserRecords()).map(({ id, name, role }) => ({ id, name, role, you: id === asked }))
  },
})
