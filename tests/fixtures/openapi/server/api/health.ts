import { defineHandler } from "hamur/server"
export const apiHealth = defineHandler({
  route: "/api/health",
  method: "*",
  raw: true,
  handler() {
    return "ok"
  },
})
