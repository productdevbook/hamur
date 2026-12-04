import { defineMiddleware, defineServer, getRequestHeader } from "hamur/server"
import { bucket } from "./bucket.ts"

const audit = defineMiddleware(({ event }) => {
  event.context.userAgent = getRequestHeader(event, "user-agent")
})

export default defineServer({
  middleware: [bucket, { route: "/admin/**", handler: audit }],
})
