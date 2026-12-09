import { defineHandler } from "hamur/server"

export const getApiK52Logs = defineHandler({
  route: "/api/k52-logs",
  method: "GET",
  raw: true,
  handler() {
    return (globalThis as { __k52Logs?: unknown[] }).__k52Logs ?? []
  },
})
