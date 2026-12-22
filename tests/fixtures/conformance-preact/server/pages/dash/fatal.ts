import { defineHandler } from "hamur/server"
import { createError } from "hamur/app"

export const loadDashFatal = defineHandler({
  method: "GET",
  handler: () => {
    throw createError({ status: 500, message: "K61 fatal", fatal: true })
  },
})
