import { rewrite } from "hamur/app"
import { defineMiddleware, getRequestURL } from "hamur/server"

export const tenant = defineMiddleware(({ event }) => {
  const url = getRequestURL(event)
  if (url.pathname === "/site") return rewrite(`/tenant/${url.hostname}`)
})
