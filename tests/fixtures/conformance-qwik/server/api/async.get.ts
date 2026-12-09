import { defineHandler } from "hamur/server"

export const getApiAsync = defineHandler({
  route: "/api/async",
  method: "GET",
  raw: true,
  handler() {
    return { value: "from-api" }
  },
})
