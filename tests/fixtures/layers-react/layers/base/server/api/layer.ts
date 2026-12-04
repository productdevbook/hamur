import { defineHandler } from "hamur/server"

export const apiLayer = defineHandler({
  route: "/api/layer",
  method: "*",
  raw: true,
  handler() {
    return { from: "base" }
  },
})
