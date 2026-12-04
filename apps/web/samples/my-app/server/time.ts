import { defineHandler } from "hamur/server"

export const getTime = defineHandler({
  route: "/api/time",
  method: "GET",
  handler: () => ({ time: new Date().toISOString() }),
})
