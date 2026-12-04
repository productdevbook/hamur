import { defineHandler } from "hamur/server"

export const loadIndex = defineHandler({
  method: "GET",
  handler() {
    return { version: "loader-1" }
  },
})
