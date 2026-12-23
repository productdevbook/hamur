import { defineHandler, useSession, type HamurEvent } from "hamur/server"

export const getSession = (event: HamurEvent) => useSession<{ user?: string }>(event, { maxAge: 60 * 60 * 24 * 7 })

export const logout = defineHandler({
  async handler(_input: unknown, { event }) {
    const session = await getSession(event)
    await session.clear()
  },
})
