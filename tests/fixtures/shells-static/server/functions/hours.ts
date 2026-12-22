import { defineHandler } from "hamur/server"

export const getHours = defineHandler({
  method: "GET",
  async handler() {
    await new Promise((resolve) => setTimeout(resolve, 5))
    return "Open until six"
  },
})
