import { rewrite } from "hamur/app"
import { defineMiddleware, getCookie, getRequestURL } from "hamur/server"

export const bucket = defineMiddleware(({ event }) => {
  if (getRequestURL(event).pathname === "/" && getCookie(event, "bucket") === "b") return rewrite("/home-b")
})
