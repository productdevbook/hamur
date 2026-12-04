import { definePlugin } from "hamur/server"

export const timer = definePlugin((server) => {
  server.hooks.hook("request", (event) => {
    event.context.startedAt = performance.now()
  })
  server.hooks.hook("afterResponse", (event, response) => {
    const took = performance.now() - (event.context.startedAt as number)
    server.log.info("request", { path: event.url.pathname, status: response.status, ms: Math.round(took) })
  })
})
