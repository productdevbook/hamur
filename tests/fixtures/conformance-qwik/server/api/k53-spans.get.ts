import { defineHandler } from "hamur/server"

export const getApiK53Spans = defineHandler({
  route: "/api/k53-spans",
  method: "GET",
  raw: true,
  handler() {
    return (globalThis as { __k53Spans?: unknown[] }).__k53Spans ?? []
  },
})
