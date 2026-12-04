import { defineHandler, useSession } from "hamur/server"

const password = process.env.SESSION_PASSWORD as string

export const logout = defineHandler({
  route: "/api/logout",
  method: "POST",
  async handler(_, { event }) {
    const session = await useSession(event, { password })
    await session.clear()
    return null
  },
})
