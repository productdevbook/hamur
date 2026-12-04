import { defineHandler } from "hamur/server"

export const getApiCached = defineHandler({
  route: "/api/cached",
  method: "GET",
  cache: { maxAge: 1 },
  handler() {
    return { id: "x" }
  },
})
