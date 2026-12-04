import { defineHandler, getSignedCookie, setCookie } from "hamur/server"

export const login = defineHandler({
  route: "/api/login",
  method: "POST",
  raw: true,
  handler(_, { event }) {
    setCookie(event, "__Host-sid", "ada", { signed: true, secure: true, httpOnly: true, sameSite: "lax" })
    return { ok: true }
  },
})

export const me = defineHandler({
  route: "/api/me",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    return { user: (await getSignedCookie(event, "__Host-sid")) ?? null }
  },
})
