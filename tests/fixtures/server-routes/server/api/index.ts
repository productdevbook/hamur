import { defineHandler } from "hamur/server"
export const api = defineHandler({
  route: "/api",
  method: "*",
  raw: true,
  handler() {
    return "api root"
  },
})
