import { rewrite } from "hamur/app"
import { defineMiddleware, getRequestURL } from "hamur/server"

export const tenant = defineMiddleware(({ event }) => {
  const { hostname, pathname } = getRequestURL(event)
  if (pathname.startsWith("/_hamur/") || pathname.startsWith("/api/")) return
  return rewrite(`/tenants/${hostname}${pathname === "/" ? "" : pathname}`)
})
