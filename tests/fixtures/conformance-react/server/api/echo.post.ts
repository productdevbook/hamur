import { readBody, defineHandler } from "hamur/server"

export const postApiEcho = defineHandler({
  route: "/api/echo",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    return { posted: await readBody(event) }
  },
})
