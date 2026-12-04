import { createError } from "hamur/app"
import { defineHandler } from "hamur/server"

export const loadBoom = defineHandler({
  method: "GET",
  handler() {
    throw createError({ status: 500 })
  },
})
