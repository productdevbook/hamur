import { definePlugin } from "hamur/server"

export const reporting = definePlugin(({ hooks, log }) => {
  log.info("server started")

  hooks.hook("fetch:request", ({ request }) => {
    if (new URL(request.url).origin !== "https://api.example.com") return
    const headers = new Headers(request.headers)
    headers.set("x-source", "hamur")
    return new Request(request, { headers })
  })

  hooks.hook("error", (error, event, context) => {
    log.error(`${event.method} ${event.url.pathname} ${context.phase}: ${String(error)}`)
  })
})
