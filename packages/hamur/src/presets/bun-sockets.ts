import { MAX_BACKPRESSURE, type WebSocketOptions } from "../server/websocket.ts"
import { socketHandlers } from "../server/socket-peers.ts"
import { socketListener, type Settings } from "./socket-listener.ts"
import { serveRequests, type AnsweringHandler } from "./bun.ts"

/** Bun's per-server socket settings. */
export interface SocketSettings {
  backpressureLimit: number
  perMessageDeflate: boolean
}

/** The largest `maxBackpressure` of the socket routes, and `perMessageDeflate` when one sets `compress`. */
export function bunSocketSettings(routes: readonly WebSocketOptions[]): SocketSettings {
  return {
    backpressureLimit: routes.length
      ? Math.max(...routes.map((route) => route.maxBackpressure ?? MAX_BACKPRESSURE))
      : MAX_BACKPRESSURE,
    perMessageDeflate: routes.some((route) => route.compress === true),
  }
}

export function bunSockets(options: Settings) {
  return socketListener(options, socketHandlers())
}

export function bunServe(handler: { fetch: AnsweringHandler["answer"] }, options: Settings) {
  const sockets = bunSockets(options)
  return { ...serveRequests(handler, sockets), websocket: sockets.websocket }
}
