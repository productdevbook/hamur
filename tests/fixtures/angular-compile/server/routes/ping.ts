import { defineHandler } from "hamur/server"

export const ping = defineHandler({
  route: "/ping",
  handler() {
    return { ok: true }
  },
})
