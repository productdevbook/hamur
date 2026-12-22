import { defineHandler } from "hamur/server"

export const loadDashTeamSlow = defineHandler({
  method: "GET",
  handler: async () => {
    await new Promise((resolve) => setTimeout(resolve, 1000))
    return { note: "slot slow data" }
  },
})
