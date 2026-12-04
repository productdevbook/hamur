import { defineHandler } from "hamur/server"

export const getClock = defineHandler({
  route: "/api/clock",
  method: "GET",
  handler: () => ({ year: new Date().getUTCFullYear() }),
})
