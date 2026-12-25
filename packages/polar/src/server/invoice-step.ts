import { defineMiddleware } from "hamur/server"
import { history } from "./runtime.ts"

export const invoiceStep = defineMiddleware(({ event, next }) => {
  if (event.request.method !== "GET") return next()
  return history.invoice(event, /\/_hamur\/polar\/invoice\/([^/]+)$/.exec(event.url.pathname)?.[1] ?? "")
})
