import { defineHandler, deleteCookie, getCookie, setCookie } from "hamur/server"
import type { CookieOptions } from "hamur/server"

const options: CookieOptions = { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 }

export const visits = defineHandler({
  route: "/api/visits",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const visits = Number(getCookie(event, "visits") ?? 0) + 1
    if (visits > 10) deleteCookie(event, "visits")
    else setCookie(event, "visits", String(visits), options)
    return { visits }
  },
})
