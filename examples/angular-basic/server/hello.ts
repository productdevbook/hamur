import { defineHandler } from "hamur/server"

export const hello = defineHandler({
  route: "/api/hello",
  method: "GET",
  handler: () => ({ message: "Hello from angular-basic" }),
})
