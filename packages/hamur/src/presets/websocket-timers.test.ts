import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import type { Server } from "node:http"
import { connect as tcp, type Socket } from "node:net"
import { freePort } from "../../../../tests/utils/app.ts"
import { rawRoutes, socket } from "../../../../tests/utils/route.ts"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { CLOSE_TIMEOUT, MAX_BACKPRESSURE, type WebSocketPeer } from "../server/websocket.ts"
import { bunServe, bunSocketSettings } from "./bun-sockets.ts"
import { listenNode, nodeListener, nodeUpgradeListener } from "./node.ts"
import { nodeWebSockets } from "./node-ws.ts"

const MIB = 1024 * 1024
const DRAIN_MESSAGES = 32
const FLOOD_MESSAGES = 64
const chunk = new Uint8Array(MIB)

const timeout = (ms: number) => new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), ms))

/** Routes, each test with its own id: `closeOf`, `sentOf` and `drainedOf` resolve for that id's peer. */
function timerApp() {
  const closes = new Map<string, (close: [number, string]) => void>()
  const sent = new Map<string, (buffered: number) => void>()
  const drained = new Map<string, () => void>()
  const drains = new Map<string, number>()
  const id = (peer: WebSocketPeer) => String(peer.params.id)
  const close = (peer: WebSocketPeer, code: number, reason: string) => closes.get(id(peer))?.([code, reason])
  const closeOf = (key: string) => new Promise<[number, string]>((resolve) => closes.set(key, resolve))
  const sentOf = (key: string) => new Promise<number>((resolve) => sent.set(key, resolve))
  const drainedOf = (key: string) => new Promise<void>((resolve) => drained.set(key, resolve))
  const route = (name: string, hooks: Parameters<typeof socket>[0], options: Parameters<typeof socket>[1]) => ({
    name,
    path: `/${name}/:id`,
    websocket: true as const,
    handler: async () => ({ default: socket({ close, ...hooks }, options) }),
  })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
    rootId: "r",
    serverRoutes: rawRoutes([
      route("idle", {}, { ping: 0, idleTimeout: 1 }),
      route("ping", {}, { ping: 1, idleTimeout: 2 }),
      route("pings", {}, { ping: 1, idleTimeout: 0 }),
      route(
        "drain",
        {
          open: (peer) => {
            let most = 0
            for (let i = 0; i < DRAIN_MESSAGES; i++) most = Math.max(most, peer.send(chunk))
            sent.get(id(peer))?.(most)
          },
          drain: (peer) => {
            drains.set(id(peer), (drains.get(id(peer)) ?? 0) + 1)
            drained.get(id(peer))?.()
          },
        },
        { ping: 0, idleTimeout: 0, maxBackpressure: 64 * MIB },
      ),
      route(
        "flood",
        {
          open: (peer) => {
            for (let i = 0; i < FLOOD_MESSAGES && peer.readyState === 1; i++) peer.send(chunk)
          },
        },
        { ping: 0, idleTimeout: 0, maxBackpressure: MIB },
      ),
    ]),
  })
  return { handler, closeOf, sentOf, drainedOf, drainsOf: (key: string) => drains.get(key) ?? 0 }
}

function client(url: string) {
  const ws = new WebSocket(url)
  const closed = new Promise<CloseEvent>((resolve) => (ws.onclose = resolve))
  const opened = new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve()
    ws.onerror = () => reject(new Error(`no socket on ${url}`))
  })
  return { ws, opened, closed }
}

/** A TCP client that sends the handshake and reads nothing until `resume`; it counts the bytes and the server frames' opcodes it read. */
function rawClient(port: number, path: string) {
  const headers: Record<string, string> = {
    host: `127.0.0.1:${port}`,
    upgrade: "websocket",
    connection: "Upgrade",
    "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
    "sec-websocket-version": "13",
  }
  const socket: Socket = tcp({ port, host: "127.0.0.1" })
  socket.on("error", () => {})
  const ended = new Promise<void>((resolve) => socket.once("close", () => resolve()))
  socket.pause()
  socket.write(
    [`GET ${path} HTTP/1.1`, ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`), "", ""].join(
      "\r\n",
    ),
  )
  let bytes = 0
  let buffer = new Uint8Array(0)
  let head = true
  const opcodes: number[] = []
  const watchers: Array<() => void> = []
  const read = () => {
    for (;;) {
      if (head) {
        const at = new TextDecoder("latin1").decode(buffer).indexOf("\r\n\r\n")
        if (at < 0) return
        buffer = buffer.subarray(at + 4)
        head = false
      }
      if (buffer.byteLength < 2) return
      let length = buffer[1]! & 0x7f
      let offset = 2
      if (length === 126) [length, offset] = [(buffer[2]! << 8) | buffer[3]!, 4]
      else if (length === 127)
        [length, offset] = [Number(new DataView(buffer.buffer, buffer.byteOffset).getBigUint64(2)), 10]
      if (buffer.byteLength < offset + length) return
      opcodes.push(buffer[0]! & 0x0f)
      buffer = buffer.subarray(offset + length)
    }
  }
  socket.on("data", (data: Uint8Array) => {
    bytes += data.byteLength
    const next = new Uint8Array(buffer.byteLength + data.byteLength)
    next.set(buffer)
    next.set(data, buffer.byteLength)
    buffer = next
    read()
    for (const watch of watchers) watch()
  })
  socket.pause()
  const until = (done: () => boolean) =>
    new Promise<void>((resolve) => {
      const watch = () => done() && resolve()
      watchers.push(watch)
      watch()
    })
  return { socket, opcodes, ended, received: () => bytes, until, resume: () => socket.resume() }
}

test("Bun's backpressureLimit is the largest maxBackpressure of the routes, 16 MiB for a route without one, and perMessageDeflate follows compress", () => {
  expect(bunSocketSettings([])).toEqual({ backpressureLimit: MAX_BACKPRESSURE, perMessageDeflate: false })
  expect(bunSocketSettings([{ maxBackpressure: 1024 }, { maxBackpressure: 64 * MIB }])).toEqual({
    backpressureLimit: 64 * MIB,
    perMessageDeflate: false,
  })
  expect(bunSocketSettings([{ maxBackpressure: 1024 }, {}])).toEqual({
    backpressureLimit: MAX_BACKPRESSURE,
    perMessageDeflate: false,
  })
  expect(bunSocketSettings([{ maxBackpressure: 1024 }])).toEqual({ backpressureLimit: 1024, perMessageDeflate: false })
  expect(bunSocketSettings([{ compress: false }, { compress: true }]).perMessageDeflate).toBe(true)
})

interface Served {
  port: number
  app: ReturnType<typeof timerApp>
  stop(): Promise<void>
}

const presets: Array<[string, () => Promise<Served>]> = [
  [
    "bun",
    async () => {
      const app = timerApp()
      const server = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        ...bunServe(app.handler, { maxPayloadLength: 1024, backpressureLimit: 64 * MIB }),
      })
      return {
        port: server.port!,
        app,
        stop: async () => {
          await server.stop(true)
          await app.handler.close?.()
        },
      }
    },
  ],
  [
    "node",
    async () => {
      const app = timerApp()
      const sockets = nodeWebSockets({ maxPayload: 1024 })
      const port = freePort()
      const server: Server = listenNode(nodeListener(app.handler), { PORT: String(port), HOST: "127.0.0.1" })
      server.on("upgrade", nodeUpgradeListener(app.handler, sockets))
      await new Promise((resolve) => server.once("listening", resolve))
      return {
        port,
        app,
        stop: async () => {
          sockets.destroyAll()
          await new Promise((resolve) => server.close(resolve))
          await app.handler.close?.()
        },
      }
    },
  ],
]

for (const [preset, start] of presets) {
  describe(`idleTimeout, ping, maxBackpressure and drain on the ${preset} preset`, () => {
    let served: Served
    beforeAll(async () => {
      served = await start()
    })
    afterAll(() => served.stop())

    const url = (path: string) => `ws://127.0.0.1:${served.port}${path}`

    test("ping: 0, idleTimeout: 1 closes a silent client after one second with 1001", async () => {
      const silent = client(url("/idle/a"))
      const closed = served.app.closeOf("a")
      await silent.opened
      const started = performance.now()
      const event = await Promise.race([silent.closed, timeout(10_000)])
      expect(event).not.toBe("timeout")
      // real clock: idleTimeout: 1 is the behaviour under test; a lower bound cannot fail on a slow runner
      expect(performance.now() - started).toBeGreaterThan(900)
      expect([(event as CloseEvent).code, (event as CloseEvent).reason]).toEqual([1001, "idle timeout"])
      expect(await closed).toEqual([1001, "idle timeout"])
    })

    test("ping: 1, idleTimeout: 2 keeps a client that answers pings open 5 s", async () => {
      const answering = client(url("/ping/b"))
      await answering.opened
      expect(await Promise.race([answering.closed, timeout(5000)])).toBe("timeout")
      answering.ws.close(1000)
      expect((await answering.closed).code).toBe(1000)
    }, 10_000)

    test("ping: 1 sends a ping every second", async () => {
      const raw = rawClient(served.port, "/pings/c")
      raw.resume()
      const pings = () => raw.opcodes.filter((opcode) => opcode === 9).length
      expect(await Promise.race([raw.until(() => pings() >= 2), timeout(3500)])).not.toBe("timeout")
      raw.socket.destroy()
    })

    test("drain runs once after a send that filled the buffer has flushed", async () => {
      const sent = served.app.sentOf("d")
      const drained = served.app.drainedOf("d")
      const closed = served.app.closeOf("d")
      const raw = rawClient(served.port, "/drain/d")
      expect(await sent).toBeGreaterThan(0)
      expect(served.app.drainsOf("d")).toBe(0)
      raw.resume()
      await drained
      await raw.until(() => raw.received() >= DRAIN_MESSAGES * MIB)
      raw.socket.destroy()
      await closed
      expect(served.app.drainsOf("d")).toBe(1)
    }, 15_000)

    test("a client that never reads is closed with 1008", async () => {
      const closed = served.app.closeOf("e")
      const raw = rawClient(served.port, "/flood/e")
      expect(await closed).toEqual([1008, "backpressure"])
      raw.socket.destroy()
    }, 15_000)

    test("a client that never reads is terminated within CLOSE_TIMEOUT of its close, and close runs", async () => {
      const pending = new Set(["close hook", "connection end"])
      const closed = served.app.closeOf("f").then((close) => (pending.delete("close hook"), close))
      const raw = rawClient(served.port, "/flood/f")
      void raw.ended.then(() => pending.delete("connection end"))
      const shown = (value: unknown) => (value === "timeout" ? `timed out, pending: ${[...pending].join(", ")}` : value)
      expect(shown(await Promise.race([closed, timeout(CLOSE_TIMEOUT + 3000)]))).toEqual([1008, "backpressure"])
      // A paused socket sees the server's reset or FIN only when it reads, so it reads once the server had CLOSE_TIMEOUT to end it.
      await timeout(CLOSE_TIMEOUT + 500)
      raw.resume()
      expect(shown(await Promise.race([raw.ended.then(() => "ended"), timeout(3000)]))).toBe("ended")
    }, 20_000)
  })
}
