import { defineHandler, publish } from "hamur/server"

export const announce = defineHandler({
  route: "/api/announce",
  method: "GET",
  raw: true,
  handler: async () => (await publish("room", { news: 1 }), Response.json({ sent: true })),
})
