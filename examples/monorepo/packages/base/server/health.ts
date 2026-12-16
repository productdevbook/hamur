import { defineHandler } from "hamur/server"

export const health = defineHandler({
  route: "/api/health",
  method: "GET",
  handler: () => ({ status: "ok" }),
})
