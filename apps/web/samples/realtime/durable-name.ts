import { defineHandler } from "hamur/server"

export const board = defineHandler({
  route: "/api/boards/:id",
  websocket: {
    durableName: (event) => `board-${event.params.id ?? "main"}`,
    open: (peer) => peer.subscribe("cursor"),
    message: (peer, message) => peer.publish("cursor", message),
  },
})
