import { defineHandler } from "hamur/server"

export const webhook = defineHandler({
  route: "/api/webhook",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const body = await event.request.text()
    return new Response(`received ${body.length} bytes`, { status: 202 })
  },
})
