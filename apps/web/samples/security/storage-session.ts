import { defineHandler, useSession, useStorage } from "hamur/server"

const options = { storage: "session", maxAge: 60 * 60 * 24 * 30, idleTimeout: 60 * 60 * 24 * 7 }

export const login = defineHandler({
  route: "/api/login",
  method: "POST",
  async handler({ name }: { name: string }, { event }) {
    const session = await useSession<{ user?: string }>(event, options)
    await session.regenerate({ data: { user: name } })
    return { id: session.id }
  },
})

export const revoke = (sessionId: string) => useStorage("session").removeItem(`__Host-hamur-session:${sessionId}`)
