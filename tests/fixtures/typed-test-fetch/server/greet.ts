import { defineHandler } from "hamur/server"

export const greet = defineHandler({
  route: "/api/greet",
  method: "GET",
  handler: () => ({ hello: "world", count: 1 }),
})
