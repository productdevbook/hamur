import { defineHandler } from "hamur/server"

export const room = defineHandler({
  route: "/ws/:who",
  websocket: {
    open(peer) {
      peer.send(`hi ${peer.params.who}`)
    },
    message(peer, message) {
      if (typeof message !== "string") return
      if (message === "join") return (peer.subscribe("room"), peer.send("joined"))
      if (message.startsWith("say ")) return peer.publish("room", `${peer.params.who}: ${message.slice(4)}`)
      if (message === "fill" || message === "grow") {
        const length = message === "fill" ? 250 : 100
        let topic = ""
        let count = 0
        try {
          for (; count < 40; count++) peer.subscribe((topic = `t${count}`.padEnd(length, "x")))
        } catch (error) {
          return peer.send(JSON.stringify({ error: String(error), added: peer.topics.has(topic), count }))
        }
        return peer.send(JSON.stringify({ error: null, count }))
      }
      peer.send(`echo ${message}`)
    },
  },
})
