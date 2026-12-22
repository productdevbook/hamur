import { defineHandler, getCookie } from "hamur/server"

export const getNotice = defineHandler({
  method: "GET",
  handler: (_input, { event }) => `Notice for ${getCookie(event, "user") ?? "everyone"}`,
})

export const getVisitor = defineHandler({
  method: "GET",
  async handler(_input, { event }) {
    const user = getCookie(event, "user") ?? "guest"
    await new Promise((resolve) => setTimeout(resolve, 100))
    return `Visitor ${user}`
  },
})
