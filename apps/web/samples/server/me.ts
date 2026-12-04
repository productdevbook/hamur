import { createError, defineHandler, useSession } from "hamur/server"

const password = process.env.SESSION_PASSWORD as string

export const me = defineHandler({
  route: "/api/me",
  method: "GET",
  async handler(_, { event }) {
    const session = await useSession<{ user?: string }>(event, { password })
    if (!session.data.user) throw createError({ status: 401, message: "Not signed in" })
    return { user: session.data.user }
  },
})
