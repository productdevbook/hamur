import { unauthorized } from "hamur/app"
import { defineMiddleware, getCookie } from "hamur/server"

export const admin = defineMiddleware(({ event }) => {
  if (!getCookie(event, "session")) unauthorized()
})
