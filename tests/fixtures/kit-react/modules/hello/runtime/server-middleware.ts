import { defineMiddleware } from "hamur/server"

export const mark = defineMiddleware(({ event }) => {
  event.context.fromModule = "MODULE_SERVER_MIDDLEWARE"
})
