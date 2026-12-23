import { createError, defineMiddleware, useRuntimeConfig } from "hamur/server"

export const requireToken = defineMiddleware(({ event, next }) => {
  const token = useRuntimeConfig(event).mcpToken as string | undefined
  if (!token || event.request.headers.get("authorization") !== `Bearer ${token}`) throw createError({ status: 401 })
  return next()
})
