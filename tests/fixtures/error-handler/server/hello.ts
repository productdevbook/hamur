import { defineHandler } from "hamur/server"

export const hello = defineHandler({
  route: "/api/hello",
  method: "GET",
  raw: true,
  handler() {
    return { hello: "world" }
  },
})
