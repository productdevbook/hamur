import { definePlugin } from "hamur/server"
import { captureException } from "./reporter.ts"

export default definePlugin((server) => {
  server.hooks.hook("error", (error, event, context) => {
    if (context.masked.status < 500 && context.handled) return
    captureException(error, {
      requestId: context.requestId,
      traceId: context.traceId,
      phase: context.phase,
      route: context.route,
      url: event.url.pathname,
    })
  })
})
