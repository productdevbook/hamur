import { createError, defineMiddleware, getCallContext } from "hamur/server"
import { getSession } from "../utils/auth.ts"

export const removeGuard = defineMiddleware(async ({ event }) => {
  if (getCallContext(event)?.name !== "removeTodo") return
  const session = await getSession(event)
  if (!session.data.user) throw createError({ status: 401 })
})
