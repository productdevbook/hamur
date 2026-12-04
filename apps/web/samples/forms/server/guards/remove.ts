import { createError, defineMiddleware, getCallContext, getCookie } from "hamur/server"

export const removeGuard = defineMiddleware(({ event }) => {
  if (getCallContext(event)?.name === "removeTodo" && !getCookie(event, "session")) throw createError({ status: 401 })
})
