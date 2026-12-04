import { defineHandler, getCookie } from "hamur/server"

export const getViewer = defineHandler({
  method: "GET",
  handler: (_input: unknown, { event }) => ({ user: getCookie(event, "user") ?? null }),
})
