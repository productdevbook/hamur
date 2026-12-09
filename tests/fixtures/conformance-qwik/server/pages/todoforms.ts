import { defineHandler } from "hamur/server"

export const actionTodoforms = defineHandler({
  method: "POST",
  async handler() {
    await new Promise((resolve) => setTimeout(resolve, 600))
    return { ok: true }
  },
})
