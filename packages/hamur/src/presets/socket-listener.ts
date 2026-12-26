import { MAX_BACKPRESSURE, type SocketBinding } from "../server/websocket.ts"
import type { socketHandlers } from "../server/socket-peers.ts"
import type { Platform } from "../runtime/handler/response.ts"
import type { SocketSettings } from "./bun-sockets.ts"

export interface BunSockets {
  websocket: Bun.WebSocketHandler<SocketBinding>
  upgraded: WeakSet<Request>
  upgrade(server: Bun.Server<SocketBinding>): NonNullable<Platform["upgrade"]>
}

export type Settings = { maxPayloadLength: number } & Partial<SocketSettings>

const upgraded = new WeakSet<Request>()

// Bun needs the callbacks at listen time, before a lazy HTTP handler can call a socket in process.
export function socketListener(options: Settings, sockets?: ReturnType<typeof socketHandlers>): BunSockets {
  // Bun's idle timeout is per server and rounds 1 – 7 s up to 8, so each peer runs Hamur's timer instead.
  const websocket: Bun.WebSocketHandler<SocketBinding> = {
    open: (ws) => {
      sockets ??= ws.data.peers!()
      return sockets.open(ws)
    },
    message: (ws, message) => sockets!.message(ws, message),
    close: (ws, code, reason) => sockets!.close(ws, code, reason),
    drain: (ws) => sockets!.drain(ws),
    ping: (ws) => sockets!.alive(ws),
    pong: (ws) => sockets!.alive(ws),
    maxPayloadLength: options.maxPayloadLength,
    idleTimeout: 0,
    sendPings: false,
    backpressureLimit: options.backpressureLimit ?? MAX_BACKPRESSURE,
    closeOnBackpressureLimit: true,
    perMessageDeflate: options.perMessageDeflate ?? false,
  }
  return {
    websocket,
    upgraded,
    upgrade: (server) => (data, headers, request) => {
      const taken = server.upgrade(request, { data: data as SocketBinding, headers })
      if (taken) upgraded.add(request)
      return taken
    },
  }
}
