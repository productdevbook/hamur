import { defineHandler } from "hamur/server"

let calls = 0

export const getApiNoContent = defineHandler({
  route: "/api/no-content",
  method: "GET",
  raw: true,
  handler() {
    return new Response(null, { status: 204, headers: { "x-calls": String(++calls) } })
  },
})
