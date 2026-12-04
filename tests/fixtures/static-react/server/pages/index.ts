import { defineHandler } from "hamur/server"

export const loadIndex = defineHandler({
  method: "GET",
  handler() {
    return { greeting: "Home from the loader" }
  },
})
