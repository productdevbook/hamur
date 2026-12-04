import { defineHandler } from "hamur/server"

export const ws = defineHandler({
  route: "/ws",
  websocket: {
    open(peer) {
      peer.send(`open ${peer.request.headers.get("x-probe") ?? ""}`.trim())
    },
    message(peer, message) {
      if (message === "bye") return peer.close(4000, "done")
      peer.send(typeof message === "string" ? `echo ${message}` : message)
    },
  },
})
