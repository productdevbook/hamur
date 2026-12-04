import { defineHandler } from "hamur/server"

export const postApiHello = defineHandler({
  route: "/api/hello",
  method: "POST",
  raw: true,
  handler() {
    return { hello: "post" }
  },
})
