import { defineHandler, publish } from "hamur/server"

export const room = defineHandler({
  route: "/api/room",
  websocket: {
    open: (peer) => peer.subscribe("room"),
    message: (peer, message) => peer.publish("room", message),
    close: (peer) => console.log(peer.id, "held", [...peer.topics]),
  },
})

export const announce = defineHandler({
  route: "/api/announce",
  method: "POST",
  handler: async () => {
    await publish("room", { notice: "maintenance at 22:00" })
  },
})
