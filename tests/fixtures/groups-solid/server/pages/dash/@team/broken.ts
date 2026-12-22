import { defineHandler } from "hamur/server"
import { createError } from "hamur/app"

export const loadDashTeamBroken = defineHandler({
  method: "GET",
  handler: () => {
    throw createError({ status: 503, message: "team down" })
  },
})
