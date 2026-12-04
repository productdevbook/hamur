import { defineHandler } from "hamur/server"
import type { WebSocketData, WebSocketHooks, WebSocketOptions, WebSocketPeer } from "hamur/server"

const send = (peer: WebSocketPeer, data: WebSocketData) => {
  const buffered = peer.send(data)
  if (buffered > 0) console.log(peer.id, buffered, "bytes buffered")
}

const hooks: WebSocketHooks = {
  open: (peer) => send(peer, `hello ${peer.id}`),
  message: (peer, message) => send(peer, message),
  close: (peer, code, reason) => console.log(peer.id, code, reason),
  error: (peer, error) => console.error(peer.id, error),
  drain: (peer) => console.log(peer.id, "buffer flushed"),
}

const options: WebSocketOptions = {
  origin: ["https://app.example"],
  idleTimeout: 60,
  ping: 20,
  maxBackpressure: 1024 * 1024,
}

export const chat = defineHandler({ route: "/ws", websocket: { ...hooks, ...options } })
