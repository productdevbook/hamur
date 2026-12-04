import { defineHandler } from "hamur/server"

export const hello = defineHandler({
  route: "/api/hello",
  method: "GET",
  handler() {
    return { message: "Hello" }
  },
})
