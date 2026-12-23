import { defineMiddleware } from "hamur/server"
import { redirect } from "hamur/app"
import { checkout } from "./runtime.ts"

/** The address Polar sends a buyer back to. It runs before the app's own steps, as the webhook does. */
export const returnStep = defineMiddleware(async ({ event, next }) => {
  if (event.request.method !== "GET" && event.request.method !== "HEAD") return next()
  const path: string = await checkout.comeBack(event)
  event.response.headers.set("cache-control", "private, no-store")
  event.response.headers.set("referrer-policy", "no-referrer")
  throw redirect(path, 303)
})
