import { createDevMiddleware } from "hamur/kit"

const dev = await createDevMiddleware()

Bun.serve({
  development: { hmr: true },
  routes: { ...dev.routes, "/health": new Response("ok") },
  async fetch(request, server) {
    const answer = await dev.fetch(request, server)
    if (answer === null) return
    return answer ?? new Response("host")
  },
  websocket: dev.websocket,
})

process.on("SIGINT", () => void dev.close().finally(() => process.exit(0)))
