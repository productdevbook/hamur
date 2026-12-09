import { defineHandler } from "hamur/server"

let loads = 0

export const loadMatches = defineHandler({
  method: "GET",
  handler() {
    return { title: "Parent title", loads: ++loads }
  },
})
