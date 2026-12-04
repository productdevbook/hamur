import { createError, defineHandler } from "hamur/server"

export const feed = defineHandler({
  route: "/api/feed",
  websocket: {
    upgrade(event) {
      const token = event.url.searchParams.get("token")
      if (!token) throw createError({ status: 401 })
      if (token === "banned") return new Response("Banned", { status: 403 })
      return {
        protocol: "feed-v1",
        headers: { "x-feed": "1" },
        context: { token, userAgent: event.request.headers.get("user-agent") },
      }
    },
    open(peer) {
      console.log(peer.id, peer.remoteAddress, peer.readyState, peer.context.token, peer.request.url)
      peer.send(`${peer.peers.size} online`)
    },
    message(peer, message) {
      if (message === "bye") peer.close(1000, "bye")
      if (message === "drop") peer.terminate()
    },
  },
})
