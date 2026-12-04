import { defineHandler, useSession, type HamurEvent } from "hamur/server"

function zoneSession(event: HamurEvent) {
  const domain = process.env.COOKIE_DOMAIN
  return useSession<{ user?: string }>(event, {
    password: process.env.SESSION_PASSWORD as string,
    cookie: domain ? { domain } : {},
  })
}

export const login = defineHandler({
  route: "/api/login",
  method: "POST",
  async handler(_, { event }) {
    const session = await zoneSession(event)
    await session.regenerate()
    await session.update({ user: "ada" })
    return { user: "ada" }
  },
})

export const whoami = defineHandler({
  route: "/api/whoami",
  method: "GET",
  async handler(_, { event }) {
    const session = await zoneSession(event)
    return { user: session.data.user ?? null }
  },
})
