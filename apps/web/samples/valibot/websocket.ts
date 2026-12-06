import { defineHandler } from "hamur/server"
import * as v from "valibot"

const message = v.object({ text: v.pipe(v.string(), v.maxLength(200)) })

export const chat = defineHandler({
  route: "/ws/chat",
  websocket: {
    schema: { message, send: message },
    message(peer, { text }) {
      peer.send({ text: text.toUpperCase() })
    },
  },
})
