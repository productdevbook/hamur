import { defineHandler } from "hamur/server"

let saved = 0

export const loadStatus = defineHandler({
  method: "GET",
  handler() {
    return { saved }
  },
})

export const actionStatus = defineHandler({
  method: "POST",
  async handler() {
    await new Promise((resolve) => setTimeout(resolve, 600))
    saved++
    return { saved }
  },
})
