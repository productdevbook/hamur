import { defineHandler } from "hamur/server"

export const loadMatchesChild = defineHandler({
  method: "GET",
  handler() {
    return { title: "Child title" }
  },
})
