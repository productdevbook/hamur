import { defineHandler } from "hamur/server"

export const loadK66Brief = defineHandler({
  method: "GET",
  async handler() {
    await new Promise<void>((resolve) => setTimeout(resolve, 1100))
    return { brief: true }
  },
})
