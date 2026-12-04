import { defineHandler } from "hamur/server"

export const loadIndex = defineHandler({
  method: "GET",
  handler() {
    return { loaded: "LOADER_RAN" }
  },
})
