import { defineHandler } from "hamur/server"

export const apiHello = defineHandler({
  route: "/api/hello",
  method: "*",
  raw: true,
  handler() {
    return { hello: "route-1" }
  },
})
