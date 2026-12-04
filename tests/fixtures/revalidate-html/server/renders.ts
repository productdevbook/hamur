import { defineHandler } from "hamur/server"

let renders = 0

export const countRender = defineHandler({
  method: "GET",
  handler() {
    return { renders: ++renders }
  },
})
