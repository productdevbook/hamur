import { defineHandler } from "hamur/server"

export const getApiC611Errors = defineHandler({
  route: "/api/c611-errors",
  method: "GET",
  raw: true,
  handler() {
    return (globalThis as { __c611Errors?: unknown[] }).__c611Errors ?? []
  },
})
