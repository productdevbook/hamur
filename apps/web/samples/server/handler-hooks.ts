import { defineHandler } from "hamur/server"

export const secret = defineHandler({
  route: "/api/secret",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    if (!event.request.headers.has("x-api-key")) return new Response("Missing key", { status: 401 })
    return { ok: true }
  },
})
