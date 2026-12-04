import { defineHandler } from "hamur/server"

export const socket = defineHandler({
  route: "/ws",
  websocket: {
    open(peer) {
      peer.send("welcome")
    },
    message(peer, message) {
      peer.send(`echo: ${message}`)
    },
  },
})
