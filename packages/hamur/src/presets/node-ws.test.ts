import { afterAll, beforeAll, describe, expect, jest, spyOn, test } from "bun:test"
import { connect, type Socket } from "node:net"
import type { IncomingMessage, Server } from "node:http"
import { Duplex } from "node:stream"
import { constants, deflateRawSync, inflateRawSync } from "node:zlib"
import { freePort } from "../../../../tests/utils/app.ts"
import { rawRoutes, socket } from "../../../../tests/utils/route.ts"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { createAppHandler } from "../runtime/handler.ts"
import {
  publish,
  type SocketBinding,
  type WebSocketData,
  type WebSocketHooks,
  type WebSocketOptions,
  type WebSocketPeer,
} from "../server/websocket.ts"
import { setHeader } from "../server/utils.ts"
import { bunServe } from "./bun-sockets.ts"
import { listenNode, nodeListener, nodeUpgradeListener } from "./node.ts"
import {
  acceptKey,
  CLOSE_TIMEOUT,
  COMPRESS_THRESHOLD,
  encodeFrame,
  FrameError,
  FrameParser,
  MAX_FRAGMENTS,
  MAX_PENDING,
  negotiateDeflate,
  nodeWebSockets,
  OPCODE,
  writeRawResponse,
  type Frame,
  type NodeWebSocketOptions,
} from "./node-ws.ts"

const MAX = 70_000
const SIZES = [0, 125, 126, 65_535, 65_536]

function clientFrame(
  opcode: number,
  payload: Uint8Array,
  options: { fin?: boolean; masked?: boolean; rsv?: number; length?: number } = {},
): Uint8Array {
  const { fin = true, masked = true, rsv = 0 } = options
  const length = options.length ?? payload.byteLength
  const offset = length < 126 ? 2 : length < 65_536 ? 4 : 10
  const mask = masked ? new Uint8Array([0x37, 0xfa, 0x21, 0x3d]) : new Uint8Array(0)
  const frame = new Uint8Array(offset + mask.byteLength + payload.byteLength)
  const view = new DataView(frame.buffer)
  frame[0] = (fin ? 0x80 : 0) | (rsv << 4) | opcode
  frame[1] = (masked ? 0x80 : 0) | (offset === 2 ? length : offset === 4 ? 126 : 127)
  if (offset === 4) view.setUint16(2, length)
  if (offset === 10) view.setBigUint64(2, BigInt(length))
  frame.set(mask, offset)
  for (let i = 0; i < payload.byteLength; i++)
    frame[offset + mask.byteLength + i] = masked ? payload[i]! ^ mask[i & 3]! : payload[i]!
  return frame
}

const bytes = (size: number) => Uint8Array.from({ length: size }, (_, i) => (i * 7) & 0xff)
const text = (value: string) => new TextEncoder().encode(value)

function parse(chunks: Uint8Array[], max = MAX, deflate = false): { frames: Frame[]; error?: FrameError } {
  const parser = new FrameParser(max, deflate)
  const frames: Frame[] = []
  try {
    for (const chunk of chunks) parser.push(chunk, (frame) => void frames.push(frame))
  } catch (error) {
    return { frames, error: error as FrameError }
  }
  return { frames }
}

function split(data: Uint8Array, size: number): Uint8Array[] {
  const parts: Uint8Array[] = []
  for (let i = 0; i < data.byteLength; i += size) parts.push(data.subarray(i, i + size))
  return parts
}

interface ServerFrame {
  fin: boolean
  compressed: boolean
  opcode: number
  payload: Uint8Array
}

interface Raw {
  status: number
  head: string
  socket: Socket
  frame(): Promise<ServerFrame>
  ended: Promise<void>
}

async function rawSocket(
  port: number,
  path: string,
  headers: Record<string, string> = {},
  after: Uint8Array = new Uint8Array(0),
  allowHalfOpen = false,
): Promise<Raw> {
  const client = connect({ port, host: "127.0.0.1", allowHalfOpen })
  let buffer = new Uint8Array(0)
  let done = false
  const waiters: Array<() => void> = []
  const wake = () => waiters.splice(0).forEach((resolve) => resolve())
  client.on("data", (chunk: Uint8Array) => {
    buffer = new Uint8Array([...buffer, ...chunk])
    wake()
  })
  const ended = new Promise<void>((resolve) =>
    client.once("close", () => {
      done = true
      wake()
      resolve()
    }),
  )
  client.on("error", () => {})
  async function until<T>(read: () => T | undefined): Promise<T> {
    for (;;) {
      const value = read()
      if (value !== undefined) return value
      if (done) throw new Error("connection closed")
      await new Promise<void>((resolve) => waiters.push(resolve))
    }
  }
  const all = {
    host: `127.0.0.1:${port}`,
    upgrade: "websocket",
    connection: "Upgrade",
    "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
    "sec-websocket-version": "13",
    ...headers,
  }
  const lines = [
    `GET ${path} HTTP/1.1`,
    ...Object.entries(all)
      .filter(([, value]) => value !== "")
      .map(([name, value]) => `${name}: ${value}`),
    "",
    "",
  ]
  client.write(new Uint8Array([...text(lines.join("\r\n")), ...after]))
  const end = await until(() => {
    const at = new TextDecoder("latin1").decode(buffer).indexOf("\r\n\r\n")
    return at < 0 ? undefined : at + 4
  })
  const head = new TextDecoder("latin1").decode(buffer.subarray(0, end))
  buffer = buffer.subarray(end)
  const frame = () =>
    until(() => {
      if (buffer.byteLength < 2) return undefined
      let length = buffer[1]! & 0x7f
      let offset = 2
      if (length === 126) [length, offset] = [(buffer[2]! << 8) | buffer[3]!, 4]
      else if (length === 127)
        [length, offset] = [Number(new DataView(buffer.buffer, buffer.byteOffset).getBigUint64(2)), 10]
      if (buffer.byteLength < offset + length) return undefined
      const read = {
        fin: (buffer[0]! & 0x80) !== 0,
        compressed: (buffer[0]! & 0x40) !== 0,
        opcode: buffer[0]! & 0x0f,
        payload: buffer.slice(offset, offset + length),
      }
      buffer = buffer.subarray(offset + length)
      return read
    })
  return { status: Number(head.split(" ")[1]), head: head.toLowerCase(), socket: client, frame, ended }
}

describe("handshake", () => {
  test("the RFC 6455 §1.3 key gives its accept value", () => {
    expect(acceptKey("dGhlIHNhbXBsZSBub25jZQ==")).toBe("s3pPLMBiTxaQ9kYGzzhZRbK+xOo=")
  })
})

describe("FrameParser", () => {
  test("payloads of every length form arrive whole, in one chunk, byte by byte and in uneven chunks", () => {
    for (const size of SIZES) {
      const payload = bytes(size)
      const frame = clientFrame(OPCODE.binary, payload)
      for (const chunks of [[frame], split(frame, size > 1000 ? 997 : 1), split(frame, 3)]) {
        const { frames, error } = parse(chunks)
        expect(error).toBeUndefined()
        expect(frames).toHaveLength(1)
        expect(frames[0]).toMatchObject({ fin: true, opcode: OPCODE.binary })
        expect(frames[0]!.payload).toEqual(payload)
      }
    }
  })

  test("two frames in one chunk and a frame across two chunks are read in order", () => {
    const first = clientFrame(OPCODE.text, text("one"))
    const second = clientFrame(OPCODE.text, text("two"))
    const third = clientFrame(OPCODE.binary, bytes(300))
    const joined = new Uint8Array([...first, ...second, ...third.subarray(0, 5)])
    const { frames } = parse([joined, third.subarray(5)])
    expect(frames.map((frame) => frame.opcode)).toEqual([OPCODE.text, OPCODE.text, OPCODE.binary])
    expect(new TextDecoder().decode(frames[1]!.payload)).toBe("two")
    expect(frames[2]!.payload).toEqual(bytes(300))
  })

  test("an unmasked frame, reserved bits, an unknown opcode and a bad control frame fail with 1002; frames before them are kept", () => {
    const good = clientFrame(OPCODE.text, text("ok"))
    const cases = [
      clientFrame(OPCODE.text, text("x"), { masked: false }),
      clientFrame(OPCODE.text, text("x"), { rsv: 4 }),
      clientFrame(3, text("x")),
      clientFrame(11, text("x")),
      clientFrame(OPCODE.ping, text("x"), { fin: false }),
      clientFrame(OPCODE.ping, bytes(126)),
    ]
    for (const bad of cases) {
      const { frames, error } = parse([new Uint8Array([...good, ...bad])])
      expect(frames).toHaveLength(1)
      expect(error).toBeInstanceOf(FrameError)
      expect(error!.code).toBe(1002)
    }
  })

  test("a length above the limit fails with 1009 from the header alone, and a 64-bit length with its top bit set with 1002", () => {
    const header = clientFrame(OPCODE.binary, new Uint8Array(0), { length: MAX + 1 })
    expect(parse([header]).error?.code).toBe(1009)
    const huge = clientFrame(OPCODE.binary, new Uint8Array(0), { length: 70_000 })
    huge[2] = 0x80
    expect(parse([huge], Number.MAX_SAFE_INTEGER).error?.code).toBe(1002)
  })

  test("a continuation without a first frame and a data frame inside a fragmented message fail with 1002; a control frame between fragments is read", () => {
    const first = clientFrame(OPCODE.text, text("a"), { fin: false })
    expect(parse([clientFrame(OPCODE.continuation, text("a"))]).error?.code).toBe(1002)
    expect(parse([clientFrame(OPCODE.continuation, text("a"), { fin: false })]).error?.code).toBe(1002)
    for (const opcode of [OPCODE.text, OPCODE.binary]) {
      const inside = parse([first, clientFrame(opcode, text("b"))])
      expect([inside.frames.length, inside.error?.code]).toEqual([1, 1002])
    }
    const between = parse([
      first,
      clientFrame(OPCODE.ping, text("p")),
      clientFrame(OPCODE.continuation, text("b"), { fin: false }),
      clientFrame(OPCODE.continuation, text("c")),
      clientFrame(OPCODE.text, text("d")),
    ])
    expect(between.error).toBeUndefined()
    expect(between.frames.map((frame) => [frame.opcode, frame.fin])).toEqual([
      [OPCODE.text, false],
      [OPCODE.ping, true],
      [OPCODE.continuation, false],
      [OPCODE.continuation, true],
      [OPCODE.text, true],
    ])
  })

  test("a fragmented message is counted as its frames arrive: the header of the frame that passes the limit fails with 1009 before its payload", () => {
    const first = clientFrame(OPCODE.binary, bytes(40_000), { fin: false })
    const next = clientFrame(OPCODE.continuation, new Uint8Array(0), { length: 40_000 })
    const { frames, error } = parse([first, next])
    expect([frames.length, error?.code]).toEqual([1, 1009])
    expect(parse([first, clientFrame(OPCODE.continuation, bytes(30_000))]).error).toBeUndefined()
  })

  test("with permessage-deflate, RSV1 marks the first frame of a message; on a continuation or a control frame it fails with 1002, RSV2 and RSV3 always do", () => {
    expect(parse([clientFrame(OPCODE.text, text("x"), { rsv: 4 })], MAX, true).frames[0]).toMatchObject({
      compressed: true,
    })
    expect(
      parse(
        [clientFrame(OPCODE.text, text("x"), { rsv: 4, fin: false }), clientFrame(OPCODE.continuation, text("y"))],
        MAX,
        true,
      ).frames.map((frame) => frame.compressed),
    ).toEqual([true, false])
    const cases = [
      [
        clientFrame(OPCODE.text, text("x"), { rsv: 4, fin: false }),
        clientFrame(OPCODE.continuation, text("y"), { rsv: 4 }),
      ],
      [clientFrame(OPCODE.ping, text("x"), { rsv: 4 })],
      [clientFrame(OPCODE.text, text("x"), { rsv: 2 })],
      [clientFrame(OPCODE.text, text("x"), { rsv: 1 })],
    ]
    for (const chunks of cases) expect(parse(chunks, MAX, true).error?.code).toBe(1002)
  })

  test("a message of more than MAX_FRAGMENTS frames fails with 1009, empty frames included", () => {
    const empty = clientFrame(OPCODE.continuation, new Uint8Array(0), { fin: false })
    const chunks = [
      clientFrame(OPCODE.text, text("a"), { fin: false }),
      ...Array.from({ length: MAX_FRAGMENTS - 1 }, () => empty),
    ]
    expect(parse(chunks).error).toBeUndefined()
    expect(parse([...chunks, empty]).error?.code).toBe(1009)
  })

  test("a header that has not fully arrived waits for more bytes", () => {
    const frame = clientFrame(OPCODE.binary, bytes(65_536))
    const parser = new FrameParser(MAX)
    const frames: Frame[] = []
    for (const part of [frame.subarray(0, 1), frame.subarray(1, 6), frame.subarray(6, 13), frame.subarray(13)])
      parser.push(part, (one) => void frames.push(one))
    expect(frames).toHaveLength(1)
    expect(frames[0]!.payload.byteLength).toBe(65_536)
  })
})

describe("negotiateDeflate", () => {
  const ACCEPT = "permessage-deflate; server_no_context_takeover; client_no_context_takeover"
  test.each([
    ["permessage-deflate", ACCEPT, 15],
    ["permessage-deflate; client_max_window_bits", ACCEPT, 15],
    ['permessage-deflate; client_max_window_bits="12"; client_no_context_takeover', ACCEPT, 15],
    ["permessage-deflate; server_no_context_takeover", ACCEPT, 15],
    ["permessage-deflate; server_max_window_bits=10", `${ACCEPT}; server_max_window_bits=10`, 10],
    ["permessage-deflate; server_max_window_bits=8, permessage-deflate", ACCEPT, 15],
    ["x-webkit-deflate-frame, Permessage-Deflate", ACCEPT, 15],
  ])("%s is accepted", (offer, header, windowBits) => {
    expect(negotiateDeflate(offer)).toEqual({ header, windowBits })
  })

  test.each([
    [undefined],
    [""],
    ["x-webkit-deflate-frame"],
    ["permessage-deflate; server_max_window_bits=8"],
    ["permessage-deflate; server_max_window_bits"],
    ["permessage-deflate; client_max_window_bits=16"],
    ["permessage-deflate; server_no_context_takeover=1"],
    ["permessage-deflate; server_no_context_takeover; server_no_context_takeover"],
    ["permessage-deflate; unknown"],
  ])("%p is declined", (offer) => {
    expect(negotiateDeflate(offer)).toBeUndefined()
  })
})

describe("encodeFrame", () => {
  test("uses the 7-, 16- and 64-bit length forms", () => {
    expect([...encodeFrame(OPCODE.text, bytes(125)).subarray(0, 2)]).toEqual([0x81, 125])
    expect([...encodeFrame(OPCODE.binary, bytes(126)).subarray(0, 4)]).toEqual([0x82, 126, 0, 126])
    expect([...encodeFrame(OPCODE.binary, bytes(65_536)).subarray(0, 10)]).toEqual([0x82, 127, 0, 0, 0, 0, 0, 1, 0, 0])
    expect([...encodeFrame(OPCODE.text, bytes(3), true).subarray(0, 2)]).toEqual([0xc1, 3])
  })
})

describe("WebSockets on node:http", () => {
  const closeWaiters = new Map<string, (close: { code: number; reason: string }) => void>()
  const closeOf = (room: string) =>
    new Promise<{ code: number; reason: string }>((resolve) => closeWaiters.set(room, resolve))
  const livePeers = new Set<WebSocketPeer>()
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  let slowCloses = 0
  let allSlowClosed!: () => void
  const slowClosed = new Promise<void>((resolve) => (allSlowClosed = resolve))

  const echo = socket({
    open(peer) {
      peer.send(`hello ${peer.params.room} ${peer.context.user}`)
    },
    message(peer, message) {
      if (message === "bye") return peer.close(4000, "done")
      if (message === "long") {
        try {
          peer.close(4000, "x".repeat(124))
        } catch (error) {
          peer.send((error as Error).message)
        }
        return
      }
      peer.send(message as string | Uint8Array<ArrayBuffer>)
    },
    close(peer, code, reason) {
      closeWaiters.get(String(peer.params.room))?.({ code, reason })
    },
  })
  const slow = socket({
    async open(peer) {
      await gate
      livePeers.add(peer)
    },
    close(peer) {
      livePeers.delete(peer)
      if (++slowCloses === 20) allSlowClosed()
    },
  })

  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
    rootId: "r",
    serverMiddleware: [
      {
        name: "user",
        handler: async () => ({
          default: (event: { context: Record<string, unknown> } & Parameters<typeof setHeader>[0]) => {
            event.context.user = "ada"
            setHeader(event, "x-from-middleware", "1")
          },
        }),
      },
    ],
    serverRoutes: rawRoutes([
      { name: "ws-room", path: "/ws/:room", websocket: true, handler: async () => ({ default: echo }) },
      { name: "ws-slow", path: "/slow", websocket: true, handler: async () => ({ default: slow }) },
    ]),
  })
  const sockets = nodeWebSockets({ maxPayload: MAX })
  const port = freePort()
  let server: Server

  beforeAll(async () => {
    server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
    server.on("upgrade", nodeUpgradeListener(handler, sockets))
    await new Promise((resolve) => server.once("listening", resolve))
  })
  afterAll(async () => {
    sockets.destroyAll()
    await new Promise((resolve) => server.close(resolve))
    await handler.close()
  })

  function open(path: string): Promise<{ ws: WebSocket; next(): Promise<unknown>; closed: Promise<CloseEvent> }> {
    const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`)
    ws.binaryType = "arraybuffer"
    const messages: unknown[] = []
    const waiting: Array<(value: unknown) => void> = []
    ws.onmessage = ({ data }) => {
      const resolve = waiting.shift()
      if (resolve) resolve(data)
      else messages.push(data)
    }
    const closed = new Promise<CloseEvent>((resolve) => (ws.onclose = resolve))
    return new Promise((resolve, reject) => {
      ws.onopen = () =>
        resolve({
          ws,
          closed,
          next: () => (messages.length ? Promise.resolve(messages.shift()) : new Promise((r) => waiting.push(r))),
        })
      ws.onerror = () => reject(new Error(`could not connect to ${path}`))
    })
  }

  const raw = (
    path: string,
    headers: Record<string, string> = {},
    after: Uint8Array = new Uint8Array(0),
    allowHalfOpen = false,
  ) => rawSocket(port, path, headers, after, allowHalfOpen)

  const closeCode = (payload: Uint8Array) => (payload[0]! << 8) | payload[1]!

  test("the 101 carries the accept value of the key and the headers middleware set", async () => {
    const client = await raw("/ws/lobby")
    expect(client.status).toBe(101)
    expect(client.head).toContain("sec-websocket-accept: s3pPLMBiTxaQ9kYGzzhZRbK+xOo=".toLowerCase())
    expect(client.head).toContain("x-from-middleware: 1")
    const hello = await client.frame()
    expect(new TextDecoder().decode(hello.payload)).toBe("hello lobby ada")
    client.socket.destroy()
    await client.ended
  })

  test("a close reason over 123 bytes throws with its code", async () => {
    const client = await open("/ws/long-reason")
    await client.next()
    client.ws.send("long")
    expect(String(await client.next())).toContain("HAMUR_E2162 WebSocket close reason must be 123 bytes or fewer")
    client.ws.close()
    await client.closed
  })

  test("a missing key, a bad key and a version other than 13 answer 400; another origin 403; a plain GET 426", async () => {
    const refused: Array<Record<string, string>> = [
      { "sec-websocket-key": "" },
      { "sec-websocket-key": "c2hvcnQ=" },
      { "sec-websocket-version": "8" },
    ]
    for (const headers of refused) {
      const client = await raw("/ws/lobby", headers)
      expect(client.status).toBe(400)
      await client.ended
    }
    const foreign = await raw("/ws/lobby", { origin: "https://evil.example" })
    expect(foreign.status).toBe(403)
    await foreign.ended
    const plain = await fetch(`http://127.0.0.1:${port}/ws/lobby`)
    expect([plain.status, plain.headers.get("upgrade")]).toEqual([426, "websocket"])
  })

  test("text and binary payloads of 0, 125, 126, 65535 and 65536 bytes round-trip", async () => {
    const client = await open("/ws/lobby")
    expect(await client.next()).toBe("hello lobby ada")
    for (const size of SIZES) {
      client.ws.send("é".repeat(size >> 1) + "x".repeat(size & 1))
      expect(await client.next()).toBe("é".repeat(size >> 1) + "x".repeat(size & 1))
      client.ws.send(bytes(size))
      expect(new Uint8Array((await client.next()) as ArrayBuffer)).toEqual(bytes(size))
    }
    client.ws.close(1000, "later")
    expect((await client.closed).code).toBe(1000)
  })

  test("a client close is answered with its code and close runs with its code and reason; peer.close sends its own", async () => {
    const ran = closeOf("a")
    const client = await open("/ws/a")
    await client.next()
    client.ws.close(4001, "bye now")
    expect((await client.closed).code).toBe(4001)
    expect(await ran).toEqual({ code: 4001, reason: "bye now" })

    const done = closeOf("b")
    const other = await open("/ws/b")
    await other.next()
    other.ws.send("bye")
    const event = await other.closed
    expect([event.code, event.reason]).toEqual([4000, "done"])
    expect(await done).toEqual({ code: 4000, reason: "done" })
  })

  test("a frame sent with the upgrade request is read", async () => {
    const client = await raw("/ws/early", {}, clientFrame(OPCODE.text, text("first")))
    expect(client.status).toBe(101)
    expect(new TextDecoder().decode((await client.frame()).payload)).toBe("hello early ada")
    expect(new TextDecoder().decode((await client.frame()).payload)).toBe("first")
    client.socket.destroy()
    await client.ended
  })

  test("an unmasked frame closes with 1002, a frame above the limit with 1009, text that is not UTF-8 with 1007", async () => {
    const cases: Array<[Uint8Array, number]> = [
      [clientFrame(OPCODE.text, text("x"), { masked: false }), 1002],
      [clientFrame(OPCODE.binary, new Uint8Array(0), { length: MAX + 1 }), 1009],
      [clientFrame(OPCODE.text, new Uint8Array([0x68, 0xff, 0xfe])), 1007],
    ]
    for (const [frame, code] of cases) {
      const ran = closeOf(`bad-${code}`)
      const client = await raw(`/ws/bad-${code}`)
      await client.frame()
      client.socket.write(frame)
      const close = await client.frame()
      expect(close.opcode).toBe(OPCODE.close)
      expect(closeCode(close.payload)).toBe(code)
      await client.ended
      expect((await ran).code).toBe(code)
    }
  })

  test("a connection lost without a close frame runs close with 1006", async () => {
    const ran = closeOf("lost")
    const client = await raw("/ws/lost")
    await client.frame()
    client.socket.destroy()
    expect(await ran).toEqual({ code: 1006, reason: "" })
  })

  test("after a bad frame or a close frame the server stops reading and closes, even when the client keeps its side open and keeps sending", async () => {
    const junk = new Uint8Array([...clientFrame(OPCODE.text, text("x"), { masked: false }), ...bytes(4096)])
    const cases: Array<[string, Uint8Array, number]> = [
      ["half-bad", clientFrame(OPCODE.text, text("x"), { masked: false }), 1002],
      [
        "half-close",
        new Uint8Array([
          ...clientFrame(OPCODE.close, new Uint8Array([0x03, 0xe8])),
          ...clientFrame(OPCODE.close, new Uint8Array([0x03, 0xe8])),
        ]),
        1000,
      ],
    ]
    for (const [room, frame, code] of cases) {
      const ran = closeOf(room)
      const client = await raw(`/ws/${room}`, {}, new Uint8Array(0), true)
      await client.frame()
      client.socket.write(frame)
      const close = await client.frame()
      expect(closeCode(close.payload)).toBe(code)
      client.socket.write(junk)
      client.socket.write(junk)
      expect((await ran).code).toBe(code)
      client.socket.destroy()
      await client.ended
    }
  })

  test("20 clients closing before an async open finishes leave no peer in the app's set", async () => {
    const clients = await Promise.all(Array.from({ length: 20 }, () => open("/slow")))
    for (const client of clients) client.ws.close()
    await Promise.all(clients.map((client) => client.closed))
    release()
    await slowClosed
    expect(livePeers.size).toBe(0)
  })
})

describe("WebSocket topics on node:http", () => {
  let closes = 0
  const room = socket({
    message(peer, message) {
      if (message === "join") return (peer.subscribe("room"), peer.send("joined"))
      if (message === "ping") return peer.send("pong")
      if (typeof message === "string" && message.startsWith("say "))
        peer.publish("room", `${peer.params.who}: ${message.slice(4)}`)
    },
    close() {
      closes++
    },
  })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
    rootId: "r",
    serverRoutes: rawRoutes([
      { name: "ws-topics", path: "/topics/:who", websocket: true, handler: async () => ({ default: room }) },
      {
        name: "announce",
        path: "/announce",
        handler: async () => ({ default: async () => (await publish("room", { news: 1 }), "sent") }),
      },
    ]),
  })
  const sockets = nodeWebSockets({ maxPayload: MAX })
  const port = freePort()
  let server: Server

  beforeAll(async () => {
    server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
    server.on("upgrade", nodeUpgradeListener(handler, sockets))
    await new Promise((resolve) => server.once("listening", resolve))
  })
  afterAll(async () => {
    sockets.destroyAll()
    await new Promise((resolve) => server.close(resolve))
    await handler.close()
  })

  function open(path: string): Promise<{ ws: WebSocket; next(): Promise<unknown>; closed: Promise<CloseEvent> }> {
    const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`)
    const messages: unknown[] = []
    const waiting: Array<(value: unknown) => void> = []
    ws.onmessage = ({ data }) => {
      const resolve = waiting.shift()
      if (resolve) resolve(data)
      else messages.push(data)
    }
    const closed = new Promise<CloseEvent>((resolve) => (ws.onclose = resolve))
    return new Promise((resolve, reject) => {
      ws.onopen = () =>
        resolve({
          ws,
          closed,
          next: () => (messages.length ? Promise.resolve(messages.shift()) : new Promise((r) => waiting.push(r))),
        })
      ws.onerror = () => reject(new Error(`could not connect to ${path}`))
    })
  }

  test("of three clients, two in room: a peer's publish reaches the other subscriber only, and a route's publish reaches both", async () => {
    const [a, b, c] = await Promise.all([open("/topics/a"), open("/topics/b"), open("/topics/c")])
    for (const client of [a, b]) {
      client.ws.send("join")
      expect(await client.next()).toBe("joined")
    }
    a.ws.send("say hi")
    expect(await b.next()).toBe("a: hi")
    const announced = await fetch(`http://127.0.0.1:${port}/announce`)
    expect(announced.status).toBe(200)
    expect(await a.next()).toBe('{"news":1}')
    expect(await b.next()).toBe('{"news":1}')
    c.ws.send("ping")
    expect(await c.next()).toBe("pong")
    for (const client of [a, b, c]) {
      client.ws.close()
      await client.closed
    }
  })

  test("a server whose sockets were closed or destroyed no longer receives publish", async () => {
    for (const end of ["closeAll", "destroyAll"] as const) {
      const stopped = nodeWebSockets({ maxPayload: MAX })
      const reached = spyOn(stopped.topics, "publish")
      await publish("room", "before")
      stopped[end]()
      await publish("room", "after")
      expect(reached.mock.calls.map(([, data]) => data)).toEqual(["before"])
    }
  })

  test("after 100 open and close cycles of a subscribed peer the topic map is empty", async () => {
    while (closes < 3) await Bun.sleep(5)
    const before = closes
    for (let cycle = 0; cycle < 100; cycle++) {
      const client = await open(`/topics/p${cycle}`)
      client.ws.send("join")
      expect(await client.next()).toBe("joined")
      client.ws.close()
      await client.closed
    }
    while (closes < before + 100) await Bun.sleep(5)
    expect(sockets.topics.size).toBe(0)
  }, 30_000)
})

describe("limits of one socket", () => {
  const KEY_HEADERS = { "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==", "sec-websocket-version": "13" }

  async function upgraded(
    hooks: WebSocketHooks & WebSocketOptions,
    options: Partial<NodeWebSocketOptions> = {},
    stream = new Duplex({ read() {}, write() {} }),
    headers: Record<string, string> = {},
  ) {
    const sockets = nodeWebSockets({ maxPayload: MAX, ...options })
    const pending = sockets.accept(
      { headers: { ...KEY_HEADERS, ...headers } } as unknown as IncomingMessage,
      stream,
      new Uint8Array(0),
    )
    const binding = {
      hooks,
      event: { request: new Request("http://localhost/"), params: {}, context: {} },
    } as unknown as SocketBinding
    expect(pending.upgrade(binding, new Headers())).toBe(true)
    await pending.finish(new Response(null, { status: 204 }))
    const handled = () => new Promise((resolve) => stream.once("data", resolve))
    return { stream, binding, handled }
  }

  test("pongs to a client that does not read close it with 1008 once the buffered bytes pass the limit", async () => {
    let closed!: (close: [number, string]) => void
    const ran = new Promise<[number, string]>((resolve) => (closed = resolve))
    const { stream, handled } = await upgraded(
      { close: (_peer, code, reason) => closed([code, reason]) },
      { maxBackpressure: 4096 },
    )
    const pings = new Uint8Array(Array.from({ length: 40 }, () => [...clientFrame(OPCODE.ping, bytes(125))]).flat())
    const read = handled()
    stream.push(pings)
    await read
    expect(stream.writableEnded).toBe(true)
    stream.destroy()
    expect(await ran).toEqual([1008, "backpressure"])
  })

  test("a socket whose message hook is slow stops reading while too many messages wait, and reads again once they ran", async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    let seen = 0
    const { stream, binding, handled } = await upgraded({
      async message() {
        seen++
        await gate
      },
    })
    const count = MAX_PENDING.messages + 5
    const frames = new Uint8Array(Array.from({ length: count }, () => [...clientFrame(OPCODE.text, text("m"))]).flat())
    const read = handled()
    stream.push(frames)
    await read
    expect(stream.isPaused()).toBe(true)
    release()
    await binding.queue
    expect(seen).toBe(count)
    expect(stream.isPaused()).toBe(false)
    stream.destroy()
  })

  test("peer.close sends its frame and destroys the socket 5 s later when the client does not answer", async () => {
    jest.useFakeTimers()
    try {
      const written: Uint8Array[] = []
      const stream = new Duplex({
        read() {},
        write(chunk: Uint8Array, _encoding, callback) {
          written.push(new Uint8Array(chunk))
          callback()
        },
      })
      let peer!: WebSocketPeer
      let closed!: (close: [number, string]) => void
      const ran = new Promise<[number, string]>((resolve) => (closed = resolve))
      const { binding } = await upgraded(
        { open: (opened) => void (peer = opened), close: (_peer, code, reason) => closed([code, reason]) },
        {},
        stream,
      )
      await binding.queue
      written.length = 0
      peer.close(4000, "bye")
      expect(written).toEqual([new Uint8Array([0x88, 5, 0x0f, 0xa0, ...text("bye")])])
      jest.advanceTimersByTime(CLOSE_TIMEOUT - 1)
      expect(stream.destroyed).toBe(false)
      jest.advanceTimersByTime(1)
      expect(stream.destroyed).toBe(true)
      expect(await ran).toEqual([4000, "bye"])
    } finally {
      jest.useRealTimers()
    }
  })

  test("compressed messages inflate one at a time and their inflated bytes pause the stream; every message still arrives in order", async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const count = 40
    const seen: number[] = []
    let allSeen!: () => void
    const all = new Promise<void>((resolve) => (allSeen = resolve))
    const { stream, binding } = await upgraded(
      {
        compress: true,
        async message(_peer, message) {
          seen.push((message as Uint8Array)[0]!)
          if (seen.length === count) allSeen()
          await gate
        },
      },
      { maxPayload: 2 * 1_048_576 },
      undefined,
      OFFER,
    )
    const frames = new Uint8Array(
      Array.from({ length: count }, (_, i) => [
        ...clientFrame(OPCODE.binary, deflated(new Uint8Array(1_048_576).fill(i)), { rsv: 4 }),
      ]).flat(),
    )
    expect(frames.byteLength).toBeLessThan(MAX_PENDING.bytes / 100)
    const paused = new Promise((resolve) => stream.once("pause", resolve))
    stream.push(frames)
    await paused
    expect(seen.length).toBeLessThan(count)
    release()
    await all
    await binding.queue
    expect(seen).toEqual(Array.from({ length: count }, (_, i) => i))
    expect(stream.isPaused()).toBe(false)
    stream.destroy()
  })

  test("close runs after a compressed message that was read before the connection dropped", async () => {
    const order: string[] = []
    let closed!: () => void
    const ran = new Promise<void>((resolve) => (closed = resolve))
    const { stream, handled } = await upgraded(
      {
        compress: true,
        message: (_peer, message) => void order.push(`message ${message}`),
        close: () => {
          order.push("close")
          closed()
        },
      },
      {},
      undefined,
      OFFER,
    )
    const read = handled()
    stream.push(clientFrame(OPCODE.text, deflated(text("first")), { rsv: 4 }))
    await read
    stream.destroy()
    await ran
    expect(order).toEqual(["message first", "close"])
  })

  test("frames queued behind a deflate count toward maxBackpressure at send", async () => {
    let closed!: (close: [number, string]) => void
    const ran = new Promise<[number, string]>((resolve) => (closed = resolve))
    const { stream, binding } = await upgraded(
      {
        compress: true,
        open(peer) {
          peer.send(compressible(2 * COMPRESS_THRESHOLD))
          for (let i = 0; i < 100; i++) peer.send("x".repeat(COMPRESS_THRESHOLD - 1))
          peer.close(4000, "not reached")
        },
        close: (_peer, code, reason) => closed([code, reason]),
      },
      { maxBackpressure: 65_536 },
      undefined,
      OFFER,
    )
    await binding.queue
    stream.destroy()
    expect(await ran).toEqual([1008, "backpressure"])
  })

  test("a refused upgrade answer ends and destroys the socket instead of leaving it half-open", async () => {
    const stream = new Duplex({
      read() {},
      write(_chunk, _encoding, callback) {
        callback()
      },
    })
    const closed = new Promise((resolve) => stream.once("close", resolve))
    await writeRawResponse(stream, new Response("no", { status: 403 }))
    await closed
    expect(stream.destroyed).toBe(true)
  })
})

const DEFLATE_TAIL = new Uint8Array([0x00, 0x00, 0xff, 0xff])
const OFFER = { "sec-websocket-extensions": "permessage-deflate; client_max_window_bits" }
const ACCEPTED = "permessage-deflate; server_no_context_takeover; client_no_context_takeover"

const frameOf = (
  opcode: number,
  payload: string | number[] | Uint8Array,
  options?: Parameters<typeof clientFrame>[2],
) => clientFrame(opcode, typeof payload === "string" ? text(payload) : new Uint8Array(payload), options)
const closeBody = (code: number, reason: string | number[] = "") =>
  new Uint8Array([code >> 8, code & 0xff, ...(typeof reason === "string" ? text(reason) : reason)])
const deflated = (payload: Uint8Array) =>
  new Uint8Array(deflateRawSync(payload, { finishFlush: constants.Z_SYNC_FLUSH })).subarray(0, -DEFLATE_TAIL.byteLength)
const inflated = (payload: Uint8Array) =>
  new Uint8Array(inflateRawSync(new Uint8Array([...payload, ...DEFLATE_TAIL]), { finishFlush: constants.Z_SYNC_FLUSH }))
const chopped = (frames: Uint8Array[], size: number) => frames.flatMap((frame) => split(frame, size))
const KOSME = [0xce, 0xba, 0xe1, 0xbd, 0xb9, 0xcf, 0x83, 0xce, 0xbc, 0xce, 0xb5]
const HELLO_UTF8 = "Hello-µ@ßöäüàá-UTF-8!!"

interface Expected {
  opcode: number
  payload: string | Uint8Array
  compressed?: boolean
}

interface AutobahnCase {
  id: string
  title: string
  /** Each entry is one TCP write. */
  writes: Uint8Array[]
  /** The frames the server sends before its close frame, in order. */
  frames?: Expected[]
  /** The code of the server's last frame, a close (1005: an empty one); without it the client closes with 1000 after `frames`. */
  close?: number
  /** The server fails the connection: Autobahn also accepts a TCP drop without a close frame there, so bun may. */
  fails?: true
  /** What `close(peer, code, reason)` ran with. */
  closed?: [number, string]
  /** The route with `compress: true`, and the client's `permessage-deflate` offer unless `offer` says otherwise. */
  compress?: true
  offer?: boolean
  /** The `Sec-WebSocket-Extensions` of the 101; `null` for none. */
  extensions?: string | null
  only?: "node"
  /** What differs on the bun preset. */
  bun?: Partial<AutobahnCase>
}

const echoed = (payload: string | Uint8Array, compressed?: boolean): Expected => ({
  opcode: typeof payload === "string" ? OPCODE.text : OPCODE.binary,
  payload,
  compressed,
})
const pong = (payload: string | Uint8Array): Expected => ({ opcode: OPCODE.pong, payload })

const LENGTHS = [0, 125, 126, 127, 128, 65_535, 65_536]
const VALID_CODES = [1000, 1001, 1002, 1003, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 3000, 3999, 4000, 4999]
const INVALID_CODES = [0, 999, 1004, 1005, 1006, 1015, 1016, 1100, 2000, 2999, 5000, 65_535]
const COMPRESSED_SIZES = [16, 64, 256, 1024, 4096, 65_536]
const compressible = (size: number) => "Hamur frames ".repeat(Math.ceil(size / 13)).slice(0, size)

const AUTOBAHN: AutobahnCase[] = [
  ...LENGTHS.map((length, i) => ({
    id: `1.1.${i + 1}`,
    title: `text message of ${length} bytes`,
    writes: [frameOf(OPCODE.text, "*".repeat(length))],
    frames: [echoed("*".repeat(length))],
  })),
  {
    id: "1.1.8",
    title: "text message of 65536 bytes in chops of 997",
    writes: chopped([frameOf(OPCODE.text, "*".repeat(65_536))], 997),
    frames: [echoed("*".repeat(65_536))],
  },
  ...LENGTHS.map((length, i) => ({
    id: `1.2.${i + 1}`,
    title: `binary message of ${length} bytes`,
    writes: [clientFrame(OPCODE.binary, bytes(length))],
    frames: [echoed(bytes(length))],
  })),
  {
    id: "1.2.8",
    title: "binary message of 65536 bytes in chops of 997",
    writes: chopped([clientFrame(OPCODE.binary, bytes(65_536))], 997),
    frames: [echoed(bytes(65_536))],
  },

  { id: "2.1", title: "ping without payload", writes: [frameOf(OPCODE.ping, "")], frames: [pong("")] },
  {
    id: "2.2",
    title: "ping with a text payload",
    writes: [frameOf(OPCODE.ping, "Hello, world!")],
    frames: [pong("Hello, world!")],
  },
  {
    id: "2.3",
    title: "ping with a binary payload",
    writes: [frameOf(OPCODE.ping, [0x00, 0xff, 0xfe, 0xfd, 0xfc, 0xfb, 0x00, 0xff])],
    frames: [pong(new Uint8Array([0x00, 0xff, 0xfe, 0xfd, 0xfc, 0xfb, 0x00, 0xff]))],
  },
  {
    id: "2.4",
    title: "ping with 125 bytes",
    writes: [clientFrame(OPCODE.ping, bytes(125))],
    frames: [pong(bytes(125))],
  },
  { id: "2.5", title: "ping with 126 bytes", writes: [clientFrame(OPCODE.ping, bytes(126))], close: 1002, fails: true },
  {
    id: "2.6",
    title: "ping with 125 bytes in chops of 1",
    writes: chopped([clientFrame(OPCODE.ping, bytes(125))], 1),
    frames: [pong(bytes(125))],
  },
  {
    id: "2.7",
    title: "unsolicited pong without payload, then a ping",
    writes: [frameOf(OPCODE.pong, ""), frameOf(OPCODE.ping, "after")],
    frames: [pong("after")],
  },
  {
    id: "2.8",
    title: "unsolicited pong with a payload, then a ping",
    writes: [frameOf(OPCODE.pong, "unsolicited pong payload"), frameOf(OPCODE.ping, "after")],
    frames: [pong("after")],
  },
  {
    id: "2.9",
    title: "unsolicited pong, then a ping in the same write",
    writes: [new Uint8Array([...frameOf(OPCODE.pong, "unsolicited"), ...frameOf(OPCODE.ping, "ping payload")])],
    frames: [pong("ping payload")],
  },
  ...[1, 997].map((chop, i) => ({
    id: `2.${10 + i}`,
    title: `10 pings${chop === 1 ? " in chops of 1" : ""}`,
    writes: chopped(
      Array.from({ length: 10 }, (_, n) => frameOf(OPCODE.ping, `payload-${n}`)),
      chop,
    ),
    frames: Array.from({ length: 10 }, (_, n) => pong(`payload-${n}`)),
  })),

  {
    id: "5.1",
    title: "ping in two fragments",
    writes: [frameOf(OPCODE.ping, "fragment1", { fin: false }), frameOf(OPCODE.continuation, "fragment2")],
    close: 1002,
    fails: true,
  },
  {
    id: "5.2",
    title: "pong in two fragments",
    writes: [frameOf(OPCODE.pong, "fragment1", { fin: false }), frameOf(OPCODE.continuation, "fragment2")],
    close: 1002,
    fails: true,
  },
  {
    id: "5.3",
    title: "text in two fragments",
    writes: [frameOf(OPCODE.text, "fragment1", { fin: false }), frameOf(OPCODE.continuation, "fragment2")],
    frames: [echoed("fragment1fragment2")],
  },
  {
    id: "5.4",
    title: "text in two fragments, in chops of 1",
    writes: chopped([frameOf(OPCODE.text, "fragment1", { fin: false }), frameOf(OPCODE.continuation, "fragment2")], 1),
    frames: [echoed("fragment1fragment2")],
  },
  {
    id: "5.5",
    title: "binary in two fragments",
    writes: [clientFrame(OPCODE.binary, bytes(300), { fin: false }), clientFrame(OPCODE.continuation, bytes(200))],
    frames: [echoed(new Uint8Array([...bytes(300), ...bytes(200)]))],
  },
  {
    id: "5.6",
    title: "text in two fragments with a ping between",
    writes: [
      frameOf(OPCODE.text, "fragment1", { fin: false }),
      frameOf(OPCODE.ping, "pongme!"),
      frameOf(OPCODE.continuation, "fragment2"),
    ],
    frames: [pong("pongme!"), echoed("fragment1fragment2")],
  },
  {
    id: "5.7",
    title: "text in two fragments with a ping between, in chops of 1",
    writes: chopped(
      [
        frameOf(OPCODE.text, "fragment1", { fin: false }),
        frameOf(OPCODE.ping, "pongme!"),
        frameOf(OPCODE.continuation, "fragment2"),
      ],
      1,
    ),
    frames: [pong("pongme!"), echoed("fragment1fragment2")],
  },
  {
    id: "5.9",
    title: "continuation with FIN and nothing to continue",
    writes: [frameOf(OPCODE.continuation, "fragment2")],
    close: 1002,
    fails: true,
  },
  {
    id: "5.13",
    title: "continuation without FIN and nothing to continue",
    writes: [frameOf(OPCODE.continuation, "fragment1", { fin: false })],
    close: 1002,
    fails: true,
  },
  {
    id: "5.15",
    title:
      "text in two fragments, then a continuation with nothing to continue, in one write: the connection fails before the hook echoes (Autobahn's non-strict result)",
    writes: [
      new Uint8Array([
        ...frameOf(OPCODE.text, "fragment1", { fin: false }),
        ...frameOf(OPCODE.continuation, "fragment2"),
        ...frameOf(OPCODE.continuation, "fragment3", { fin: false }),
        ...frameOf(OPCODE.text, "fragment4"),
      ]),
    ],
    close: 1002,
    fails: true,
    bun: {
      title:
        "text in two fragments, then a continuation with nothing to continue, in one write: Bun echoes the whole message first",
      frames: [echoed("fragment1fragment2")],
    },
  },
  {
    id: "5.18",
    title: "text without FIN, then a new text frame",
    writes: [frameOf(OPCODE.text, "fragment1", { fin: false }), frameOf(OPCODE.text, "fragment2")],
    close: 1002,
    fails: true,
  },
  {
    id: "5.18b",
    title: "text without FIN, then a binary frame",
    writes: [frameOf(OPCODE.text, "fragment1", { fin: false }), frameOf(OPCODE.binary, "fragment2")],
    close: 1002,
    fails: true,
  },
  {
    id: "5.19",
    title: "text in five fragments with pings after the second and the fourth",
    writes: [
      frameOf(OPCODE.text, "fragment1", { fin: false }),
      frameOf(OPCODE.continuation, "fragment2", { fin: false }),
      frameOf(OPCODE.ping, "pongme 1!"),
      frameOf(OPCODE.continuation, "fragment3", { fin: false }),
      frameOf(OPCODE.continuation, "fragment4", { fin: false }),
      frameOf(OPCODE.ping, "pongme 2!"),
      frameOf(OPCODE.continuation, "fragment5"),
    ],
    frames: [pong("pongme 1!"), pong("pongme 2!"), echoed("fragment1fragment2fragment3fragment4fragment5")],
  },
  {
    id: "5.limit",
    title: "fragments that together pass maxBodySize",
    writes: [
      clientFrame(OPCODE.binary, bytes(40_000), { fin: false }),
      clientFrame(OPCODE.continuation, bytes(40_000)),
    ],
    close: 1009,
    fails: true,
  },

  { id: "6.1.1", title: "empty text message", writes: [frameOf(OPCODE.text, "")], frames: [echoed("")] },
  {
    id: "6.1.2",
    title: "text of three empty fragments",
    writes: [
      frameOf(OPCODE.text, "", { fin: false }),
      frameOf(OPCODE.continuation, "", { fin: false }),
      frameOf(OPCODE.continuation, ""),
    ],
    frames: [echoed("")],
  },
  {
    id: "6.1.3",
    title: "text of an empty, a full and an empty fragment",
    writes: [
      frameOf(OPCODE.text, "", { fin: false }),
      frameOf(OPCODE.continuation, "middle frame payload", { fin: false }),
      frameOf(OPCODE.continuation, ""),
    ],
    frames: [echoed("middle frame payload")],
  },
  {
    id: "6.2.1",
    title: "valid UTF-8 in one frame",
    writes: [frameOf(OPCODE.text, HELLO_UTF8)],
    frames: [echoed(HELLO_UTF8)],
  },
  {
    id: "6.2.2",
    title: "valid UTF-8 in two fragments split between code points",
    writes: [frameOf(OPCODE.text, "Hello-µ@ßö", { fin: false }), frameOf(OPCODE.continuation, "äüàá-UTF-8!!")],
    frames: [echoed(HELLO_UTF8)],
  },
  {
    id: "6.2.3",
    title: "valid UTF-8 with one byte per fragment, so code points split across fragments",
    writes: [...text(HELLO_UTF8)].map((byte, i, all) =>
      frameOf(i ? OPCODE.continuation : OPCODE.text, [byte], { fin: i === all.length - 1 }),
    ),
    frames: [echoed(HELLO_UTF8)],
  },
  {
    id: "6.2.4",
    title: "κόσμε with one byte per fragment",
    writes: KOSME.map((byte, i) =>
      frameOf(i ? OPCODE.continuation : OPCODE.text, [byte], { fin: i === KOSME.length - 1 }),
    ),
    frames: [echoed(new TextDecoder().decode(new Uint8Array(KOSME)))],
  },
  {
    id: "6.3.1",
    title: "invalid UTF-8 in one frame",
    writes: [frameOf(OPCODE.text, [...KOSME, 0xed, 0xa0, 0x80, ...text("edited")])],
    close: 1007,
    fails: true,
  },
  {
    id: "6.3.2",
    title: "invalid UTF-8 with one byte per fragment",
    writes: [...KOSME, 0xed, 0xa0, 0x80, ...text("edited")].map((byte, i, all) =>
      frameOf(i ? OPCODE.continuation : OPCODE.text, [byte], { fin: i === all.length - 1 }),
    ),
    close: 1007,
    fails: true,
  },
  {
    id: "6.4.1",
    title: "fail fast: an invalid first fragment, the rest never sent",
    writes: [frameOf(OPCODE.text, [...KOSME, 0xf4, 0x90, 0x80, 0x80], { fin: false })],
    close: 1007,
    fails: true,
    only: "node",
  },
  {
    id: "6.4.2",
    title: "fail fast: a code point made invalid by the next fragment, the rest never sent",
    writes: [
      frameOf(OPCODE.text, [...KOSME, 0xf4], { fin: false }),
      frameOf(OPCODE.continuation, [0x90], { fin: false }),
    ],
    close: 1007,
    fails: true,
    only: "node",
  },
  {
    id: "6.5.1",
    title: "a 4-byte code point split across two fragments",
    writes: [frameOf(OPCODE.text, [0xf0, 0x90], { fin: false }), frameOf(OPCODE.continuation, [0x80, 0x80])],
    frames: [echoed("\u{10000}")],
  },
  {
    id: "6.6.1",
    title: "a message ending inside a code point",
    writes: [frameOf(OPCODE.text, [0xce])],
    close: 1007,
    fails: true,
  },
  {
    id: "6.6.2",
    title: "fragments ending inside a code point",
    writes: [frameOf(OPCODE.text, [0xce, 0xba, 0xe1], { fin: false }), frameOf(OPCODE.continuation, [0xbd])],
    close: 1007,
    fails: true,
  },
  {
    id: "6.8.1",
    title: "a code point above U+10FFFF",
    writes: [frameOf(OPCODE.text, [0xf4, 0x90, 0x80, 0x80])],
    close: 1007,
    fails: true,
  },
  {
    id: "6.12.1",
    title: "an unexpected continuation byte",
    writes: [frameOf(OPCODE.text, [0x80])],
    close: 1007,
    fails: true,
  },
  {
    id: "6.18.1",
    title: "an overlong encoding of /",
    writes: [frameOf(OPCODE.text, [0xc0, 0xaf])],
    close: 1007,
    fails: true,
  },
  {
    id: "6.19.1",
    title: "a UTF-16 surrogate",
    writes: [frameOf(OPCODE.text, [0xed, 0xa0, 0x80])],
    close: 1007,
    fails: true,
  },

  {
    id: "7.1.1",
    title: "a message, then a clean close",
    writes: [frameOf(OPCODE.text, "Hello World!")],
    frames: [echoed("Hello World!")],
    closed: [1000, ""],
  },
  {
    id: "7.1.2",
    title: "two close frames",
    writes: [new Uint8Array([...frameOf(OPCODE.close, closeBody(1000)), ...frameOf(OPCODE.close, closeBody(1000))])],
    close: 1000,
  },
  {
    id: "7.1.3",
    title: "a ping after the close frame gets no pong",
    writes: [new Uint8Array([...frameOf(OPCODE.close, closeBody(1000)), ...frameOf(OPCODE.ping, "x")])],
    close: 1000,
  },
  {
    id: "7.1.4",
    title: "a text message after the close frame is not read",
    writes: [new Uint8Array([...frameOf(OPCODE.close, closeBody(1000)), ...frameOf(OPCODE.text, "x")])],
    close: 1000,
  },
  {
    id: "7.1.5",
    title: "a close frame inside a fragmented message",
    writes: [
      new Uint8Array([
        ...frameOf(OPCODE.text, "fragment1", { fin: false }),
        ...frameOf(OPCODE.close, closeBody(1000)),
        ...frameOf(OPCODE.continuation, "fragment2"),
      ]),
    ],
    close: 1000,
  },
  { id: "7.3.1", title: "an empty close frame", writes: [frameOf(OPCODE.close, "")], close: 1005, closed: [1005, ""] },
  {
    id: "7.3.2",
    title: "a close frame of one byte",
    writes: [frameOf(OPCODE.close, [0x03])],
    close: 1002,
    fails: true,
  },
  {
    id: "7.3.3",
    title: "close 1000 without a reason",
    writes: [frameOf(OPCODE.close, closeBody(1000))],
    close: 1000,
    closed: [1000, ""],
  },
  {
    id: "7.3.4",
    title: "close 1000 with a reason",
    writes: [frameOf(OPCODE.close, closeBody(1000, "Hello World!"))],
    close: 1000,
    closed: [1000, "Hello World!"],
  },
  {
    id: "7.3.5",
    title: "close 1000 with a reason of 123 bytes",
    writes: [frameOf(OPCODE.close, closeBody(1000, "*".repeat(123)))],
    close: 1000,
    closed: [1000, "*".repeat(123)],
  },
  {
    id: "7.3.6",
    title: "close 1000 with a reason of 124 bytes",
    writes: [frameOf(OPCODE.close, closeBody(1000, "*".repeat(124)))],
    close: 1002,
    fails: true,
  },
  {
    id: "7.5.1",
    title: "a close reason that is not UTF-8",
    writes: [frameOf(OPCODE.close, closeBody(1000, [...KOSME, 0xed, 0xa0, 0x80, ...text("edited")]))],
    close: 1007,
    fails: true,
  },
  ...VALID_CODES.map((code, i) => ({
    id: `7.7.${i + 1}`,
    title: `close code ${code}`,
    writes: [frameOf(OPCODE.close, closeBody(code))],
    close: code,
    closed: [code, ""] as [number, string],
  })),
  ...INVALID_CODES.map((code, i) => ({
    id: `7.9.${i + 1}`,
    title: `close code ${code} on the wire`,
    writes: [frameOf(OPCODE.close, closeBody(code))],
    close: 1002,
    fails: true as const,
  })),

  {
    id: "12.0.1",
    title: "compress and an offer: the 101 accepts with no context takeover",
    compress: true,
    writes: [],
    extensions: ACCEPTED,
    bun: { extensions: null },
  },
  {
    id: "12.0.2",
    title: "compress without an offer: no extension",
    compress: true,
    offer: false,
    writes: [],
    extensions: null,
  },
  {
    id: "12.0.3",
    title: "an offer to a socket without compress: no extension",
    offer: true,
    writes: [],
    extensions: null,
  },
  {
    id: "12.0.4",
    title: "a compressed frame on a socket that did not negotiate it",
    writes: [frameOf(OPCODE.text, "x", { rsv: 4 })],
    close: 1002,
    fails: true,
  },
  ...COMPRESSED_SIZES.map((size, i) => ({
    id: `12.1.${i + 1}`,
    title: `compressed text of ${size} bytes; the echo is compressed from ${COMPRESS_THRESHOLD} bytes`,
    compress: true as const,
    writes: [clientFrame(OPCODE.text, deflated(text(compressible(size))), { rsv: 4 })],
    frames: [echoed(compressible(size), size >= COMPRESS_THRESHOLD)],
    only: "node" as const,
  })),
  ...COMPRESSED_SIZES.map((size, i) => ({
    id: `12.2.${i + 1}`,
    title: `compressed binary of ${size} bytes`,
    compress: true as const,
    writes: [clientFrame(OPCODE.binary, deflated(bytes(size)), { rsv: 4 })],
    frames: [echoed(bytes(size), size >= COMPRESS_THRESHOLD)],
    only: "node" as const,
  })),
  {
    id: "12.3.1",
    title: "a compressed message in three fragments, RSV1 on the first only, a ping between",
    compress: true,
    writes: (() => {
      const payload = deflated(text(compressible(4096)))
      const third = Math.floor(payload.byteLength / 3)
      return [
        clientFrame(OPCODE.text, payload.subarray(0, third), { rsv: 4, fin: false }),
        frameOf(OPCODE.ping, "between"),
        clientFrame(OPCODE.continuation, payload.subarray(third, 2 * third), { fin: false }),
        clientFrame(OPCODE.continuation, payload.subarray(2 * third)),
      ]
    })(),
    frames: [pong("between"), echoed(compressible(4096), true)],
    only: "node",
  },
  {
    id: "12.3.2",
    title: "an uncompressed message on a compressed socket",
    compress: true,
    writes: [frameOf(OPCODE.text, "plain")],
    frames: [echoed("plain")],
    only: "node",
  },
  {
    id: "12.4.1",
    title: "RSV1 on a continuation frame",
    compress: true,
    writes: [
      clientFrame(OPCODE.text, deflated(text("abc")), { rsv: 4, fin: false }),
      clientFrame(OPCODE.continuation, deflated(text("def")), { rsv: 4 }),
    ],
    close: 1002,
    fails: true,
    only: "node",
  },
  {
    id: "12.4.2",
    title: "RSV1 on a ping",
    compress: true,
    writes: [frameOf(OPCODE.ping, "x", { rsv: 4 })],
    close: 1002,
    fails: true,
    only: "node",
  },
  {
    id: "12.5.1",
    title: "a message that inflates above maxBodySize",
    compress: true,
    writes: [clientFrame(OPCODE.binary, deflated(new Uint8Array(1_000_000)), { rsv: 4 })],
    close: 1009,
    fails: true,
    only: "node",
  },
  {
    id: "12.5.2",
    title: "a payload that is not deflate data",
    compress: true,
    writes: [frameOf(OPCODE.binary, [0xff, 0xff, 0xff, 0xff], { rsv: 4 })],
    close: 1007,
    fails: true,
    only: "node",
  },
  {
    id: "12.5.3",
    title: "compressed text that is not UTF-8",
    compress: true,
    writes: [clientFrame(OPCODE.text, deflated(new Uint8Array([...KOSME, 0xed, 0xa0, 0x80])), { rsv: 4 })],
    close: 1007,
    fails: true,
    only: "node",
  },
  {
    id: "12.5.4",
    title: "messages after one that failed to inflate are not read",
    compress: true,
    writes: [
      new Uint8Array([
        ...frameOf(OPCODE.binary, [0xff, 0xff, 0xff, 0xff], { rsv: 4 }),
        ...frameOf(OPCODE.text, "after"),
      ]),
    ],
    close: 1007,
    fails: true,
    only: "node",
  },
]

describe("Autobahn-style cases on node and on the bun preset", () => {
  const closes = new Map<string, Array<[number, string]>>()
  const closeWaiters = new Map<string, () => void>()
  const record = (peer: WebSocketPeer, code: number, reason: string) => {
    const id = String(peer.params.id)
    closes.set(id, [...(closes.get(id) ?? []), [code, reason]])
    closeWaiters.get(id)?.()
  }
  const echo = (peer: WebSocketPeer, message: string | Uint8Array) => peer.send(message as WebSocketData)
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "auto",
        path: "/auto/:id",
        websocket: true,
        handler: async () => ({ default: socket({ message: echo, close: record }) }),
      },
      {
        name: "deflate",
        path: "/deflate/:id",
        websocket: true,
        handler: async () => ({ default: socket({ message: echo, close: record }, { compress: true }) }),
      },
    ]),
  })
  const sockets = nodeWebSockets({ maxPayload: MAX })
  const nodePort = freePort()
  let node: Server
  let bun: Bun.Server<SocketBinding>

  beforeAll(async () => {
    node = listenNode(nodeListener(handler), { PORT: String(nodePort), HOST: "127.0.0.1" })
    node.on("upgrade", nodeUpgradeListener(handler, sockets))
    await new Promise((resolve) => node.once("listening", resolve))
    bun = Bun.serve({ port: 0, hostname: "127.0.0.1", ...bunServe(handler, { maxPayloadLength: MAX }) })
  })
  afterAll(async () => {
    sockets.destroyAll()
    await new Promise((resolve) => node.close(resolve))
    await bun.stop(true)
    await handler.close()
  })

  async function run(target: "node" | "bun", item: AutobahnCase): Promise<void> {
    const id = `${target}-${item.id}`
    const closed = new Promise<void>((resolve) => closeWaiters.set(id, resolve))
    const offer = item.offer ?? item.compress === true
    const port = target === "node" ? nodePort : Number(bun.port)
    const client = await rawSocket(port, `/${item.compress ? "deflate" : "auto"}/${id}`, offer ? OFFER : {})
    expect(client.status).toBe(101)
    if (item.extensions !== undefined)
      expect(client.head.match(/^sec-websocket-extensions: (.*)$/m)?.[1]?.trim() ?? null).toBe(item.extensions)
    for (const write of item.writes) client.socket.write(write)
    for (const want of item.frames ?? []) {
      const got = await client.frame()
      expect([got.opcode, got.compressed]).toEqual([want.opcode, want.compressed ?? false])
      expect(got.compressed ? inflated(got.payload) : got.payload).toEqual(
        typeof want.payload === "string" ? text(want.payload) : want.payload,
      )
    }
    if (item.close === undefined) client.socket.write(frameOf(OPCODE.close, closeBody(1000)))
    const last = await client.frame().catch(() => undefined)
    if (!last) expect(item.fails && target === "bun" ? "dropped" : "no close frame").toBe("dropped")
    else {
      expect(last.opcode).toBe(OPCODE.close)
      expect(last.payload.byteLength ? (last.payload[0]! << 8) | last.payload[1]! : 1005).toBe(item.close ?? 1000)
    }
    client.socket.destroy()
    await client.ended
    await closed
    if (item.closed) expect(closes.get(id)).toEqual([item.closed])
  }

  for (const target of ["node", "bun"] as const) {
    for (const item of AUTOBAHN) {
      if (item.only && item.only !== target) continue
      const resolved = target === "bun" ? { ...item, ...item.bun } : item
      test(`${target} ${item.id}: ${item.title}`, () => run(target, resolved))
    }
  }
})
