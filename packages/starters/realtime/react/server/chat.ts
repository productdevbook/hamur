import { defineHandler, publish } from "hamur/server"
import { MAX_TEXT, type ChatLine } from "../shared/chat.ts"

export const chat = defineHandler({
  route: "/api/chat",
  websocket: {
    open: (peer) => peer.subscribe("chat"),
    async message(_peer, message) {
      const text = (typeof message === "string" ? message : new TextDecoder().decode(message)).trim().slice(0, MAX_TEXT)
      if (!text) return
      const line: ChatLine = { text, at: Date.now() }
      await publish("chat", JSON.stringify(line))
    },
  },
})
