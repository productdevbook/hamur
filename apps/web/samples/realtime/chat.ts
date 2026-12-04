import { defineHandler } from "hamur/server"
import { schema } from "./schema.ts"

const incoming = schema<{ text: string }>((value) => {
  const { text } = (value ?? {}) as { text?: unknown }
  return typeof text === "string" && text
    ? { value: { text } }
    : { issues: [{ message: "text is required", path: ["text"] }] }
})

const outgoing = schema<{ text: string; at: number }>((value) => ({ value: value as { text: string; at: number } }))

export const chat = defineHandler({
  route: "/api/chat",
  websocket: {
    origin: ["https://app.example"],
    idleTimeout: 120,
    ping: 30,
    maxBackpressure: 16 * 1024 * 1024,
    compress: false,
    schema: { message: incoming, send: outgoing },
    open: (peer) => peer.send({ text: `${peer.peers.size} online`, at: Date.now() }),
    message: (peer, { text }) => peer.send({ text, at: Date.now() }),
    close: (peer, code, reason) => console.log(peer.id, code, reason),
    error: (peer, error) => console.error(peer.id, error),
    drain: (peer) => console.log(peer.id, "buffer flushed"),
  },
})
