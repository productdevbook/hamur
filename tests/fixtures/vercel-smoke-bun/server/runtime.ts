import { defineHandler } from "hamur/server"

export const getRuntime = defineHandler({
  route: "/api/runtime",
  method: "GET",
  raw: true,
  handler() {
    return { bun: typeof Bun !== "undefined", version: typeof Bun !== "undefined" ? Bun.version : null }
  },
})
