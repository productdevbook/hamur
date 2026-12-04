import { getCookie, getQuery, readBody, setCookie, setResponseStatus, defineHandler } from "hamur/server"

export const postApiEcho = defineHandler({
  route: "/api/echo",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const body = await readBody(event, { maxBodySize: 64 })
    setCookie(event, "seen", getCookie(event, "visit") ?? "first", { httpOnly: true })
    setResponseStatus(event, 201)
    return { body, query: getQuery(event) }
  },
})
