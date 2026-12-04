import { setUserSession } from "@hamur/auth/server"
import { defineHandler } from "hamur/server"

export const login = defineHandler({
  route: "/login",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    await setUserSession(event, { user: { name: "ada" }, secure: { token: "secret-token-of-ada" } })
    return { ok: true }
  },
})
