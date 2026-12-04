import { defineHandler } from "hamur/server"

export const getApiHello = defineHandler({
  route: "/api/hello",
  method: "GET",
  raw: true,
  handler() {
    return { hello: "world" }
  },
})
