import { setCookie, defineHandler } from "hamur/server"

export const getApiK37 = defineHandler({
  route: "/api/k37",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    setCookie(event, "k37", "v1")
    return { ok: true }
  },
})
