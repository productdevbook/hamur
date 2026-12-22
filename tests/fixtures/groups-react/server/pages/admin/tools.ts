import { defineHandler } from "hamur/server"
import { createError } from "hamur/app"

export const loadAdminTools = defineHandler({
  method: "GET",
  handler: () => {
    throw createError({ status: 503, message: "the load of admin/tools ran" })
  },
})
