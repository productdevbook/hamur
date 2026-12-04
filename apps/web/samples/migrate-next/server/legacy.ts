import { rewrite } from "hamur/app"
import { defineMiddleware, getRequestURL } from "hamur/server"

export const legacy = defineMiddleware(({ event }) => {
  if (getRequestURL(event).pathname === "/legacy") return rewrite("/blog/hello")
})
