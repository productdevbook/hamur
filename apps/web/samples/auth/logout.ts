import { clearUserSession } from "@hamur/auth/server"
import { defineHandler } from "hamur/server"

export const logout = defineHandler({
  route: "/auth/logout",
  method: "POST",
  async handler(_, { event }) {
    await clearUserSession(event)
    return { ok: true }
  },
})
