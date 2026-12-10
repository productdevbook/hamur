import { afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test"
import { connectWebSocket as connect, reconnectDelay, setSocketRoutes, type WebSocketClient } from "./websocket.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const made: WebSocketClient[] = []
const connectWebSocket = ((...args: Parameters<typeof connect>) => {
  const client = connect(...args)
  made.push(client)
  return client
}) as typeof connect

type Listener = (event?: unknown) => void
const KEYS = ["WebSocket", "location", "addEventListener", "removeEventListener"] as const
const saved = new Map<string, PropertyDescriptor | undefined>()
let windowListeners: Map<string, Set<Listener>>
let sockets: FakeSocket[]

class FakeSocket {
  binaryType = "blob"
  sent: unknown[] = []
  closedWith: [number | undefined, string | undefined] | undefined
  onopen: (() => void) | null = null
  onmessage: ((event: { data: unknown }) => void) | null = null
  onclose: ((event: { code: number; reason: string }) => void) | null = null

  constructor(
    readonly url: string,
    readonly protocols?: string | string[],
  ) {
    sockets.push(this)
  }

  send(data: unknown) {
    this.sent.push(data)
  }

  close(code?: number, reason?: string) {
    if (code !== undefined && code !== 1000 && !(code >= 3000 && code <= 4999))
      throw new DOMException(
        `Failed to execute 'close' on 'WebSocket': The close code must be either 1000, or between 3000 and 4999. ${code} is neither.`,
        "InvalidAccessError",
      )
    this.closedWith = [code, reason]
    this.onclose?.({ code: code ?? 1005, reason: reason ?? "" })
  }

  open() {
    this.onopen?.()
  }

  receive(data: unknown) {
    this.onmessage?.({ data })
  }

  drop(code = 1006, reason = "") {
    this.onclose?.({ code, reason })
  }
}

const listenerCount = (type: string) => windowListeners.get(type)?.size ?? 0
const fire = (type: string, event: object = {}) => {
  for (const fn of [...(windowListeners.get(type) ?? [])]) fn(event)
}
const last = () => sockets.at(-1)!

beforeEach(() => {
  windowListeners = new Map()
  sockets = []
  const fakes: Record<string, unknown> = {
    WebSocket: FakeSocket,
    location: { protocol: "http:", host: "app.test:3000" },
    addEventListener: (type: string, fn: Listener) =>
      void (windowListeners.get(type) ?? windowListeners.set(type, new Set()).get(type)!).add(fn),
    removeEventListener: (type: string, fn: Listener) => void windowListeners.get(type)?.delete(fn),
  }
  for (const key of KEYS) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
    Object.defineProperty(globalThis, key, { value: fakes[key], configurable: true, writable: true })
  }
  setSocketRoutes("/")
})

afterEach(() => {
  for (const client of made.splice(0)) client.close()
  jest.useRealTimers()
  for (const key of KEYS) {
    const descriptor = saved.get(key)
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete (globalThis as Record<string, unknown>)[key]
  }
})

test("the URL is app.baseURL joined with the path on the page's host, wss: on an https: page", () => {
  setSocketRoutes("/base/")
  connectWebSocket("/api/chat", { protocols: ["a", "b"] })
  expect([last().url, last().protocols, last().binaryType]).toEqual([
    "ws://app.test:3000/base/api/chat",
    ["a", "b"],
    "arraybuffer",
  ])
  ;(globalThis as { location: unknown }).location = { protocol: "https:", host: "app.test" }
  setSocketRoutes("/")
  connectWebSocket("api/chat?room=1")
  expect(last().url).toBe("wss://app.test/api/chat?room=1")
})

test("without a browser it throws", () => {
  delete (globalThis as Record<string, unknown>).location
  expect(() => connectWebSocket("/api/chat")).toThrow(
    diagnostic("HAMUR_E3054", "connectWebSocket runs in the browser only"),
  )
})

test("status follows the socket; a send before open waits for it; on returns the remover", () => {
  const client = connectWebSocket("/ws")
  const heard: unknown[] = []
  const off = client.on("message", (data) => void heard.push(data))
  client.on("open", () => void heard.push("open"))
  expect(client.status).toBe("connecting")
  client.send("early")
  expect(last().sent).toEqual([])
  last().open()
  expect([client.status, last().sent, heard]).toEqual(["open", ["early"], ["open"]])
  const bytes = new ArrayBuffer(2)
  last().receive("text")
  last().receive(bytes)
  off()
  last().receive("unheard")
  expect(heard).toEqual(["open", "text", bytes])
})

test("on a route with schema it sends JSON and hands message the parsed value; another route stays raw", () => {
  setSocketRoutes("/", [
    ["/api/chat", true],
    ["/ws/:room", false],
  ])
  const chat = connectWebSocket("/api/chat?x=1")
  const heard: unknown[] = []
  chat.on("message", (data) => void heard.push(data))
  last().open()
  chat.send({ text: "x" } as never)
  chat.send("plain" as never)
  last().receive('{"text":"echo x"}')
  expect([last().sent, heard]).toEqual([['{"text":"x"}', '"plain"'], [{ text: "echo x" }]])
  const room = connectWebSocket("/ws/lobby")
  room.on("message", (data) => void heard.push(data))
  last().open()
  room.send('{"a":1}')
  last().receive('{"a":1}')
  expect([last().sent, heard.at(-1)]).toEqual([['{"a":1}'], '{"a":1}'])
})

test("on a JSON route a text frame that is not JSON is dropped with one warning naming the path, bytes pass as they are, and the next frame still arrives", () => {
  setSocketRoutes("/", [["/api/chat", true]])
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const chat = connectWebSocket("/api/chat")
    const heard: unknown[] = []
    chat.on("message", (data) => void heard.push(data))
    last().open()
    expect(() => last().receive("not json")).not.toThrow()
    const bytes = new ArrayBuffer(1)
    expect(() => last().receive(bytes)).not.toThrow()
    last().receive("[1]")
    expect(heard).toEqual([bytes, [1]])
    expect(warn.mock.calls).toEqual([['[hamur] connectWebSocket("/api/chat") dropped a frame that is not JSON']])
  } finally {
    warn.mockRestore()
  }
})

test("a close the page did not ask for reconnects after 500 ms doubling to 30 s; an open resets the wait", () => {
  jest.useFakeTimers()
  const random = spyOn(Math, "random").mockReturnValue(0.5)
  const client = connectWebSocket("/ws")
  const closes: Array<[number, string]> = []
  client.on("close", (code, reason) => void closes.push([code, reason]))
  const waits: number[] = []
  for (let attempt = 0; attempt < 8; attempt++) {
    const count = sockets.length
    last().drop()
    expect(client.status).toBe("closed")
    let waited = 0
    while (sockets.length === count) {
      jest.advanceTimersByTime(100)
      waited += 100
    }
    waits.push(waited)
  }
  expect(waits).toEqual([500, 1000, 2000, 4000, 8000, 16_000, 30_000, 30_000])
  expect(closes[0]).toEqual([1006, ""])
  last().open()
  last().drop()
  jest.advanceTimersByTime(499)
  const count = sockets.length
  jest.advanceTimersByTime(1)
  expect(sockets.length).toBe(count + 1)
  random.mockRestore()
})

test("the wait has ±20 % jitter", () => {
  expect([
    reconnectDelay(0, () => 0),
    reconnectDelay(0, () => 1),
    reconnectDelay(10, () => 0),
    reconnectDelay(10, () => 1),
    reconnectDelay(2, () => 0.5),
  ]).toEqual([400, 600, 24_000, 36_000, 2000])
})

test("online reconnects at once while a reconnect waits", () => {
  jest.useFakeTimers()
  connectWebSocket("/ws")
  last().drop()
  const count = sockets.length
  fire("online")
  expect(sockets.length).toBe(count + 1)
  fire("online")
  expect(sockets.length).toBe(count + 1)
  jest.advanceTimersByTime(60_000)
  expect(sockets.length).toBe(count + 1)
})

test("close() never reconnects and removes its timer and online listener", () => {
  jest.useFakeTimers()
  const client = connectWebSocket("/ws")
  const closes: number[] = []
  client.on("close", (code) => void closes.push(code))
  last().open()
  expect(listenerCount("online")).toBe(1)
  client.close(1000, "bye")
  expect([last().closedWith, client.status, closes, listenerCount("online")]).toEqual([
    [1000, "bye"],
    "closed",
    [1000],
    0,
  ])
  fire("online")
  jest.advanceTimersByTime(60_000)
  client.send("late")
  expect([sockets.length, last().sent]).toEqual([1, []])
})

test("close() while a reconnect waits cancels it", () => {
  jest.useFakeTimers()
  const client = connectWebSocket("/ws")
  last().drop()
  client.close()
  jest.advanceTimersByTime(60_000)
  fire("online")
  expect([sockets.length, client.status, listenerCount("online")]).toEqual([1, "closed", 0])
})

test("reconnect: false stays closed and listens for nothing", () => {
  jest.useFakeTimers()
  const client = connectWebSocket("/ws", { reconnect: false })
  expect(listenerCount("online")).toBe(0)
  last().open()
  last().drop(1001, "going away")
  jest.advanceTimersByTime(60_000)
  client.send("late")
  expect([sockets.length, client.status, last().sent]).toEqual([1, "closed", []])
})

test("pagehide closes an open or connecting client with 1000 and tells its listeners 1001, with no backoff; pageshow persisted reopens at once and flushes the queue", () => {
  jest.useFakeTimers()
  const client = connectWebSocket("/ws")
  const closes: [number, string][] = []
  client.on("close", (code, reason) => void closes.push([code, reason]))
  const connecting = connectWebSocket("/other")
  sockets[0]!.open()
  expect(listenerCount("pagehide")).toBe(1)
  fire("pagehide")
  expect([sockets[0]!.closedWith, sockets[1]!.closedWith]).toEqual([
    [1000, "pagehide"],
    [1000, "pagehide"],
  ])
  expect([client.status, connecting.status, closes]).toEqual(["closed", "closed", [[1001, "pagehide"]]])
  client.send("while hidden")
  jest.advanceTimersByTime(60_000)
  fire("online")
  expect(sockets).toHaveLength(2)
  fire("pageshow", { persisted: true })
  expect(sockets).toHaveLength(4)
  expect(client.status).toBe("connecting")
  sockets[2]!.open()
  expect(sockets[2]!.sent).toEqual(["while hidden"])
  fire("pageshow", { persisted: true })
  expect(sockets).toHaveLength(4)
  sockets[2]!.drop()
  jest.advanceTimersByTime(500 * 1.2)
  expect(sockets).toHaveLength(5)
})

test("pageshow without persisted, or without a hide, does nothing; a client the app closed is left alone", () => {
  const client = connectWebSocket("/ws", { reconnect: false })
  const closed = connectWebSocket("/gone")
  closed.close()
  sockets[0]!.open()
  fire("pageshow", { persisted: true })
  expect(sockets).toHaveLength(2)
  fire("pagehide")
  fire("pageshow", { persisted: false })
  expect([sockets, client.status]).toEqual([sockets, "closed"])
  expect(sockets).toHaveLength(2)
  expect(closed.status).toBe("closed")
  fire("pageshow", { persisted: true })
  expect(sockets).toHaveLength(3)
})

test("the pagehide and pageshow listeners are removed after the last client closes", () => {
  const a = connectWebSocket("/a")
  const b = connectWebSocket("/b")
  expect([listenerCount("pagehide"), listenerCount("pageshow")]).toEqual([1, 1])
  a.close()
  expect(listenerCount("pagehide")).toBe(1)
  b.close()
  expect([listenerCount("pagehide"), listenerCount("pageshow")]).toEqual([0, 0])
})
