import { socketHandlers } from "./socket-peers.ts"
import { expect, spyOn, test } from "bun:test"
import { createError } from "../app/error.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import type { DiagnosticCode } from "../shared/diagnostics/index.ts"
import { setServerRuntimeConfig } from "./config.ts"
import { createEvent, type HamurEvent } from "./event.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import {
  addPublisher,
  checkSocket,
  deliverLocal,
  hasJsonSubscriber,
  isSocketEvent,
  publish,
  setTopicRelay,
  socketBinding,
  subscribe,
  upgradeSocket,
  type PlatformSocket,
  type SocketBinding,
  type WebSocketData,
  type WebSocketHooks,
  type WebSocketOptions,
  type WebSocketPeer,
} from "./websocket.ts"

test.each([
  [{ origin: ["https://a.example/x"] }, "https://a.example/x"],
  [{ origin: ["https://a.example", "https://b.example/"] }, "https://b.example/"],
  [{ origin: ["a.example"] }, "a.example"],
  [{ origin: [""] }, '""'],
  [{ origin: [3] }, "3"],
])("an origin list entry that is not an origin throws a coded error naming it (%j)", (options, named) => {
  expect(() => checkSocket(options as never)).toThrow(DiagnosticError)
  expect(() => checkSocket(options as never)).toThrow(named)
})

test.each([[3], [true], [null], ["https://a.example"], ["Same"], [{}]])("origin %j throws a coded error", (origin) => {
  expect(() => checkSocket({ origin } as never)).toThrow(DiagnosticError)
})

test("origin rules throw HAMUR_E2367 and HAMUR_E2368 with their text", () => {
  expect(() => checkSocket({ origin: 3 } as never)).toThrow(
    new DiagnosticError(
      "HAMUR_E2367",
      'WebSocket option origin must be "same", "any", a list of origins or a function (got 3)',
    ),
  )
  expect(() => checkSocket({ origin: ["a.example"] } as never)).toThrow(
    new DiagnosticError(
      "HAMUR_E2368",
      'WebSocket origin entry "a.example" must be an origin such as "https://app.example" (scheme, host and port only)',
    ),
  )
})

test("the key must be an object with known keys", () => {
  expect(() => checkSocket("same" as never)).toThrow(
    new DiagnosticError("HAMUR_E2369", "websocket must be an object of hooks"),
  )
  expect(() => checkSocket({ origins: [] } as never)).toThrow(
    'websocket key "origins" is not a key; use origin, upgrade, open, message, close, error, drain, idleTimeout, ping, maxBackpressure, compress, schema, durableName',
  )
})

test.each([
  ["yes", '"yes"'],
  [1, "1"],
  [null, "null"],
])("compress %j throws a coded error", (compress, shown) => {
  expect(() => checkSocket({ compress } as never)).toThrow(
    new DiagnosticError("HAMUR_E2373", `websocket compress must be true or false (got ${shown})`),
  )
})

test.each([
  [{ idleTimeout: -1 }, "websocket idleTimeout must be an integer from 0 to 86400 seconds (got -1)", "HAMUR_E2377"],
  [{ idleTimeout: 1.5 }, "websocket idleTimeout must be an integer from 0 to 86400 seconds (got 1.5)", "HAMUR_E2377"],
  [
    { idleTimeout: 86_401 },
    "websocket idleTimeout must be an integer from 0 to 86400 seconds (got 86401)",
    "HAMUR_E2377",
  ],
  [{ ping: "30" }, 'websocket ping must be an integer from 0 to 86400 seconds (got "30")', "HAMUR_E2377"],
  [{ idleTimeout: 20 }, "websocket ping (30) must be below idleTimeout (20), or 0", "HAMUR_E2371"],
  [{ ping: 5, idleTimeout: 5 }, "websocket ping (5) must be below idleTimeout (5), or 0", "HAMUR_E2371"],
  [{ maxBackpressure: 0 }, "websocket maxBackpressure must be a positive integer of bytes (got 0)", "HAMUR_E2372"],
  [{ maxBackpressure: 1.5 }, "websocket maxBackpressure must be a positive integer of bytes (got 1.5)", "HAMUR_E2372"],
  [{ drain: 1 }, 'WebSocket hook "drain" must be a function', "HAMUR_E2378"],
])("%j throws a coded error with its message", (options, message, code) => {
  expect(() => checkSocket(options as never)).toThrow(new DiagnosticError(code as DiagnosticCode, message))
})

const textSchema: StandardSchemaV1<{ text: string }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: async (value) =>
      typeof (value as { text?: unknown } | null)?.text === "string"
        ? { value: value as { text: string } }
        : { issues: [{ message: "text must be a string", path: ["text"] }] },
  },
}

test.each([
  ["x", "websocket schema must be an object; use message, send", "HAMUR_E2375"],
  [{ msg: textSchema }, 'websocket schema key "msg" is not a key; use message, send', "HAMUR_E2370"],
  [{ message: {} }, "websocket schema.message must be a Standard Schema", "HAMUR_E2090"],
  [{ send: 1 }, "websocket schema.send must be a Standard Schema", "HAMUR_E2090"],
])("schema %j throws a coded error with its message", (schema, message, code) => {
  expect(() => checkSocket({ schema } as never)).toThrow(new DiagnosticError(code as DiagnosticCode, message))
})

test("with schema a text frame is parsed and validated before message; a bad frame reaches error as a 400 and the socket stays open", async () => {
  const log: unknown[] = []
  const closes: unknown[] = []
  const hooks: WebSocketHooks & WebSocketOptions = {
    schema: { message: textSchema as never },
    message: (_peer, message) => void log.push(message),
    error: (_peer, error) =>
      void log.push([
        (error as { status?: number }).status,
        (error as Error).message,
        (error as { data?: unknown }).data,
      ]),
  }
  const socket: PlatformSocket = {
    data: { hooks, event: createEvent(new Request("http://localhost/ws")) },
    send() {},
    close: (...args) => void closes.push(args),
  }
  const events = socketHandlers()
  await events.open(socket)
  await events.message(socket, '{"text":"a"}')
  await events.message(socket, "not json")
  await events.message(socket, '{"txt":1}')
  await events.message(socket, new Uint8Array([123, 125]))
  await events.message(socket, '{"text":"b"}')
  expect(log).toEqual([
    { text: "a" },
    [400, "WebSocket message is not JSON", undefined],
    [400, "Invalid WebSocket message", { issues: [{ message: "text must be a string", path: ["text"] }] }],
    [400, "WebSocket message must be a JSON text frame", undefined],
    { text: "b" },
  ])
  expect([closes, socket.data.readyState]).toEqual([[], 1])
})

test("schema without message hands message the parsed JSON", async () => {
  const log: unknown[] = []
  const socket = topicSocket({ schema: {}, message: (_peer, message) => void log.push(message) } as WebSocketHooks &
    WebSocketOptions)
  await socketHandlers().message(socket, "[1,null]")
  expect(log).toEqual([[1, null]])
})

test("with schema peer.send and peer.publish send every value as JSON text, a string too", async () => {
  const events = socketHandlers()
  const hooks: WebSocketHooks & WebSocketOptions = { schema: { send: textSchema as never } }
  const [a, b] = [topicSocket(hooks), topicSocket(hooks)]
  const [peerA, peerB] = [await openPeer(events, a), await openPeer(events, b)]
  peerB.subscribe("room")
  peerA.send({ text: "x" } as never)
  peerA.send("x")
  peerA.publish("room", { text: "all" } as never)
  expect([a.sent, b.sent]).toEqual([['{"text":"x"}', '"x"'], ['{"text":"all"}']])
  await Promise.all([events.close(a, 1000, ""), events.close(b, 1000, "")])
})

test("without schema peer.send takes a string, ArrayBuffer or Uint8Array and throws for any other value", async () => {
  const socket = topicSocket()
  const peer = await openPeer(socketHandlers(), socket)
  const bytes = new Uint8Array([1])
  const buffer = new ArrayBuffer(1)
  peer.send("x")
  peer.send(bytes)
  peer.send(buffer)
  expect(socket.sent).toEqual(["x", bytes, buffer])
  expect(() => peer.send({ text: "x" } as never)).toThrow(
    new DiagnosticError(
      "HAMUR_E2376",
      "peer.send takes a string, ArrayBuffer or Uint8Array; set websocket.schema to send JSON values",
    ),
  )
})

test("schema: undefined is a plain socket: frames reach message as they are and send takes frames only", async () => {
  const log: unknown[] = []
  const socket = topicSocket({
    schema: undefined,
    message: (_peer, message) => void log.push(message),
  } as WebSocketHooks & WebSocketOptions)
  const events = socketHandlers()
  const peer = await openPeer(events, socket)
  await events.message(socket, '{"text":"a"}')
  peer.send("x")
  expect([log, socket.sent]).toEqual([['{"text":"a"}'], ["x"]])
  expect(() => peer.send({ text: "x" } as never)).toThrow(DiagnosticError)
})

test("a topic delivery reaches a schema route's peers as JSON and a plain route's peers as the frame", async () => {
  const events = socketHandlers()
  const json: WebSocketHooks & WebSocketOptions = { schema: {} }
  const [sender, typed, plain] = [topicSocket(), topicSocket(json), topicSocket()]
  const peers = [await openPeer(events, sender), await openPeer(events, typed), await openPeer(events, plain)]
  for (const peer of peers) peer.subscribe("room")
  peers[0]!.publish("room", "hi")
  const remove = addPublisher((topic, data, text) => events.topics.publish(topic, data, undefined, text))
  await publish("room", "news")
  await publish("room", { n: 1 })
  await deliverLocal("room", "plain text")
  await deliverLocal("room", '{"from":"relay"}', true)
  await deliverLocal("room", '{"from":"relay"}', false)
  remove()
  expect(typed.sent).toEqual([
    '"hi"',
    '"news"',
    '{"n":1}',
    '"plain text"',
    '{"from":"relay"}',
    JSON.stringify('{"from":"relay"}'),
  ])
  expect(plain.sent).toEqual(["hi", "news", '{"n":1}', "plain text", '{"from":"relay"}', '{"from":"relay"}'])
  await Promise.all([sender, typed, plain].map((socket) => events.close(socket, 1000, "")))
  expect(hasJsonSubscriber("room")).toBe(false)
})

test("schema sockets on two instances agree on text frames and values from both publishers", async () => {
  const local = socketHandlers()
  const remote = socketHandlers()
  const hooks: WebSocketHooks & WebSocketOptions = { schema: {} }
  const sender = topicSocket(hooks)
  const here = topicSocket(hooks)
  const there = topicSocket(hooks)
  const peer = await openPeer(local, sender)
  const localPeer = await openPeer(local, here)
  const remotePeer = await openPeer(remote, there)
  localPeer.subscribe("codes")
  remotePeer.subscribe("codes")
  const messages: [string, WebSocketData, boolean][] = []
  setTopicRelay({
    use() {},
    async send(topic, frame, value) {
      messages.push([topic, frame, value])
    },
  })
  const listen = (events: typeof local) =>
    addPublisher((topic, frame, json, value) => events.topics.publish(topic, frame, undefined, json, value))
  let remove = listen(local)
  try {
    for (const data of ["123", "true", "null", { a: 1 }]) {
      await publish("codes", data)
      peer.publish("codes", data as never)
    }
    remove()
    remove = listen(remote)
    for (const message of messages) await deliverLocal(...message)
    expect(here.sent).toEqual(['"123"', '"123"', '"true"', '"true"', '"null"', '"null"', '{"a":1}', '{"a":1}'])
    expect(there.sent).toEqual(here.sent)
    remote.topics.publish("codes", "123")
    expect(there.sent.at(-1)).toBe('"123"')
  } finally {
    remove()
    setTopicRelay(undefined)
    await Promise.all([local.close(sender, 1000, ""), local.close(here, 1000, ""), remote.close(there, 1000, "")])
  }
})

test("a platform publish (Bun's) sends the JSON text while a schema route's peer holds the topic", async () => {
  const events = socketHandlers()
  const published: unknown[] = []
  const platform = (hooks: WebSocketHooks & WebSocketOptions = {}): PlatformSocket => ({
    ...topicSocket(hooks),
    subscribe() {},
    unsubscribe() {},
    publish: (_topic, data) => void published.push(data),
  })
  const [sender, typed] = [platform(), platform({ schema: {} })]
  const [peer, typedPeer] = [await openPeer(events, sender), await openPeer(events, typed)]
  peer.subscribe("hall")
  peer.publish("hall", "before")
  typedPeer.subscribe("hall")
  expect(hasJsonSubscriber("hall")).toBe(true)
  peer.publish("hall", "during")
  await events.close(typed, 1000, "")
  expect(hasJsonSubscriber("hall")).toBe(false)
  peer.publish("hall", "after")
  peer.unsubscribe("hall")
  expect(published).toEqual(["before", '"during"', "after"])
})

test("a large binary delivery reaches schema and plain peers as the same bytes, never JSON-encoded", async () => {
  const events = socketHandlers()
  const [sender, typed, plain] = [
    topicSocket(),
    topicSocket({ schema: {} } as WebSocketHooks & WebSocketOptions),
    topicSocket(),
  ]
  const peers = [await openPeer(events, sender), await openPeer(events, typed), await openPeer(events, plain)]
  for (const peer of peers) peer.subscribe("bytes")
  const large = new Uint8Array(13 * 1024 * 1024).fill(7)
  const remove = addPublisher((topic, data, json) => events.topics.publish(topic, data, undefined, json))
  const stringify = spyOn(JSON, "stringify")
  try {
    peers[0]!.publish("bytes", large)
    await publish("bytes", large)
    await deliverLocal("bytes", large)
    peers[1]!.send(large as never)
    expect(stringify.mock.calls.some(([value]) => value === large)).toBe(false)
  } finally {
    stringify.mockRestore()
    remove()
  }
  expect(typed.sent).toHaveLength(4)
  expect(plain.sent).toHaveLength(3)
  for (const frame of [...typed.sent, ...plain.sent]) expect(frame).toBe(large)
  await Promise.all([sender, typed, plain].map((socket) => events.close(socket, 1000, "")))
})

test("a hook may return what peer.send returns, and the queue ignores it", async () => {
  const sent: WebSocketData[] = []
  const hooks: WebSocketHooks = {
    open: (peer) => peer.send("hi"),
    message: (peer, message) => peer.send(message),
    drain: (peer) => peer.send("more"),
    close: async (peer) => peer.send("bye"),
  }
  const events = socketHandlers()
  const socket: PlatformSocket = {
    data: { hooks, event: createEvent(new Request("http://localhost/ws")) },
    send: (data) => void sent.push(data),
    close() {},
  }
  await events.open(socket)
  await events.message(socket, "echo")
  expect(sent).toEqual(["hi", "echo"])
})

test("the documented forms are accepted", () => {
  const forms: Array<WebSocketHooks<any, any> & WebSocketOptions<any, any>> = [
    {},
    { origin: "same" },
    { origin: "any" },
    { origin: [] },
    { origin: ["https://a.example", "http://localhost:3000"] },
    { origin: () => true },
    { compress: true },
    { compress: false },
    { durableName: () => "room" },
    { upgrade: () => ({ protocol: "a" }) },
    { idleTimeout: 0, ping: 0 },
    { idleTimeout: 0 },
    { idleTimeout: 2, ping: 1 },
    { idleTimeout: 20, ping: 0 },
    { maxBackpressure: 1 },
    { drain: () => {} },
    { schema: {} },
    { schema: { message: textSchema, send: textSchema } },
  ]
  for (const options of forms) {
    expect(() => checkSocket(options)).not.toThrow()
  }
})

test("isSocketEvent is false before the upgrade and after a refused one, true once the platform took the socket", async () => {
  const request = () => new Request("http://localhost/ws", { headers: { upgrade: "websocket", connection: "Upgrade" } })
  const taken = createEvent(request(), { upgrade: () => true })
  expect(isSocketEvent(taken)).toBe(false)
  expect((await upgradeSocket(taken, {}, "same")).status).toBe(204)
  expect(isSocketEvent(taken)).toBe(true)
  const refused = createEvent(request(), { upgrade: () => false })
  await expect(upgradeSocket(refused, {}, "same")).rejects.toThrow("WebSocket upgrade failed")
  expect(isSocketEvent(refused)).toBe(false)
  expect(isSocketEvent(createEvent(request()))).toBe(false)
})

test.each([
  ["room", '"room"'],
  [1, "1"],
])("durableName %j throws a coded error", (durableName, shown) => {
  expect(() => checkSocket({ durableName } as never)).toThrow(
    new DiagnosticError("HAMUR_E2374", `websocket durableName must be a function (got ${shown})`),
  )
})

test("the socket object's binding is a socket event, and the peer takes the id it was given", async () => {
  const event = createEvent(new Request("http://localhost/ws/lobby"), { params: { room: "lobby" } })
  const seen: string[] = []
  const binding = socketBinding(
    { open: (peer) => void seen.push(`${peer.id} ${peer.params.room}`) },
    event,
    "/ws/:room",
  )
  binding.id = "p1"
  expect([isSocketEvent(event), binding.route]).toEqual([true, "/ws/:room"])
  await socketHandlers().open({ data: binding, send() {}, close() {} })
  expect(seen).toEqual(["p1 lobby"])
})

test("a platform socket error reaches error in its place on the hook queue; an ArrayBuffer message arrives as Uint8Array", async () => {
  const log: string[] = []
  const socket: PlatformSocket = {
    data: {
      event: createEvent(new Request("http://localhost/ws")),
      hooks: {
        async open() {
          await Bun.sleep(10)
          log.push("open")
        },
        message: (_peer, message) =>
          void log.push(
            typeof message === "string" ? message : `bytes ${message instanceof Uint8Array} ${message.byteLength}`,
          ),
        close: (_peer, code) => void log.push(`close ${code}`),
        error: (_peer, error) => void log.push(`error ${(error as Error).message}`),
      },
    },
    send() {},
    close() {},
  }
  const events = socketHandlers()
  await Promise.all([
    events.open(socket),
    events.message(socket, new Uint8Array([1, 2]).buffer),
    events.error(socket, new Error("reset")),
    events.close(socket, 1006, ""),
  ])
  expect(log).toEqual(["open", "bytes true 2", "error reset", "close 1006"])
})

const TOPIC_ERROR = new DiagnosticError(
  "HAMUR_E2365",
  "WebSocket topic must be a non-empty string of at most 256 characters",
)

function topicSocket(hooks: WebSocketHooks = {}): PlatformSocket & { sent: WebSocketData[] } {
  const sent: WebSocketData[] = []
  return {
    data: { event: createEvent(new Request("http://localhost/ws")), hooks },
    sent,
    send: (data) => void sent.push(data),
    close() {},
  }
}

async function openPeer(events: ReturnType<typeof socketHandlers>, socket: PlatformSocket): Promise<WebSocketPeer> {
  await events.open(socket)
  return socket.data.peer!
}

test("a peer's publish reaches the other subscribers of the topic, not the sender and not a peer of another topic", async () => {
  const events = socketHandlers()
  const [a, b, c] = [topicSocket(), topicSocket(), topicSocket()]
  const [peerA, peerB, peerC] = await Promise.all([openPeer(events, a), openPeer(events, b), openPeer(events, c)])
  peerA.subscribe("room")
  peerB.subscribe("room")
  peerC.subscribe("hall")
  peerA.publish("room", "hi")
  expect([a.sent, b.sent, c.sent]).toEqual([[], ["hi"], []])
  events.topics.publish("room", "news")
  expect([a.sent, b.sent, c.sent]).toEqual([["news"], ["hi", "news"], []])
})

test("subscribing twice is one subscription, unsubscribing a topic not held does nothing, and topics lists what is held", async () => {
  const events = socketHandlers()
  const [a, b] = [topicSocket(), topicSocket()]
  const [peerA, peerB] = await Promise.all([openPeer(events, a), openPeer(events, b)])
  peerB.subscribe("room")
  peerB.subscribe("room")
  peerB.unsubscribe("hall")
  expect([...peerB.topics]).toEqual(["room"])
  peerA.publish("room", "once")
  expect(b.sent).toEqual(["once"])
  peerB.unsubscribe("room")
  expect(peerB.topics.size).toBe(0)
  expect(events.topics.size).toBe(0)
  peerA.publish("room", "gone")
  expect(b.sent).toEqual(["once"])
})

test.each([[""], ["x".repeat(257)], [1], [undefined]])(
  "topic %j throws from subscribe, unsubscribe, peer.publish and publish",
  async (topic) => {
    const events = socketHandlers()
    const peer = await openPeer(events, topicSocket())
    expect(() => peer.subscribe(topic as string)).toThrow(TOPIC_ERROR)
    expect(() => peer.unsubscribe(topic as string)).toThrow(TOPIC_ERROR)
    expect(() => peer.publish(topic as string, "x")).toThrow(TOPIC_ERROR)
    expect(() => publish(topic as string, "x")).toThrow(TOPIC_ERROR)
    expect(() => peer.subscribe("x".repeat(256))).not.toThrow()
  },
)

test("a closed peer leaves its topics before close runs, so a publish from close does not reach it, and it subscribes to nothing after", async () => {
  const events = socketHandlers()
  let topicsInClose = -1
  const leaving = topicSocket({
    close(peer) {
      topicsInClose = peer.topics.size
      peer.publish("room", "bye")
      peer.subscribe("hall")
    },
  })
  const staying = topicSocket()
  const [peer, other] = await Promise.all([openPeer(events, leaving), openPeer(events, staying)])
  peer.subscribe("room")
  other.subscribe("room")
  await events.close(leaving, 1000, "")
  expect(topicsInClose).toBe(0)
  expect(leaving.sent).toEqual([])
  expect(staying.sent).toEqual(["bye"])
  expect(peer.topics.size).toBe(0)
  events.topics.publish("hall", "late")
  expect(leaving.sent).toEqual([])
  other.unsubscribe("room")
  expect(events.topics.size).toBe(0)
})

test("a socket with platform topics (Bun's) subscribes, unsubscribes and publishes through them", async () => {
  const calls: string[] = []
  const socket: PlatformSocket = {
    ...topicSocket(),
    subscribe: (topic) => calls.push(`subscribe ${topic}`),
    unsubscribe: (topic) => calls.push(`unsubscribe ${topic}`),
    publish: (topic, data) => calls.push(`publish ${topic} ${data}`),
  }
  const events = socketHandlers()
  const peer = await openPeer(events, socket)
  peer.subscribe("room")
  peer.publish("room", "hi")
  peer.unsubscribe("room")
  expect(calls).toEqual(["subscribe room", "publish room hi", "unsubscribe room"])
  expect(events.topics.size).toBe(0)
})

test("publish on a preset without sockets rejects naming it; with a publisher it sends JSON text for any other value", async () => {
  setServerRuntimeConfig(undefined, "netlify")
  await expect(publish("room", "x")).rejects.toThrow(
    new Error('publish needs a preset that runs WebSockets (bun, node, cloudflare); this server runs on "netlify"'),
  )
  const sent: Array<[string, WebSocketData]> = []
  const remove = addPublisher((topic, data) => void sent.push([topic, data]))
  const bytes = new Uint8Array([1, 2])
  await publish("room", "text")
  await publish("room", bytes)
  await publish("room", { n: 1 })
  remove()
  expect(sent).toEqual([
    ["room", "text"],
    ["room", bytes],
    ["room", '{"n":1}'],
  ])
  setServerRuntimeConfig(undefined, "bun")
  await expect(publish("room", "x")).resolves.toBeUndefined()
  setServerRuntimeConfig(undefined, undefined)
})

test("a platform socket error leaves the peer's topics without a close, and a close after it leaves nothing twice", async () => {
  const events = socketHandlers()
  const [failing, staying] = [topicSocket({ error() {} }), topicSocket()]
  const [peer, other] = await Promise.all([openPeer(events, failing), openPeer(events, staying)])
  peer.subscribe("room")
  other.subscribe("room")
  await events.error(failing, new Error("reset"))
  expect(peer.topics.size).toBe(0)
  other.publish("room", "after")
  expect(failing.sent).toEqual([])
  peer.subscribe("room")
  expect(peer.topics.size).toBe(0)
  await events.close(failing, 1006, "")
  other.unsubscribe("room")
  expect(events.topics.size).toBe(0)
})

test("a publisher that throws does not keep publish from the others, and publish rejects with its error; a removed publisher gets nothing", async () => {
  const sent: string[] = []
  const removers = [
    addPublisher(() => {
      throw new Error("stopped server")
    }),
    addPublisher((_topic, data) => void sent.push(String(data))),
  ]
  await expect(publish("room", "first")).rejects.toThrow("stopped server")
  expect(sent).toEqual(["first"])
  removers[0]!()
  await publish("room", "second")
  removers[1]!()
  await publish("room", "third")
  expect(sent).toEqual(["first", "second"])
})

/** A relay that only records when the process starts and stops holding a topic, without those it held before the call. */
function useLog(): string[] {
  const log: string[] = []
  setTopicRelay({ send: async () => {}, use: (topic, used) => void log.push(`${used ? "use" : "drop"} ${topic}`) })
  log.length = 0
  return log
}

const BEHIND = 'subscribe("doc:42") fell 256 messages behind; the stream ends'

test("subscribe yields what publish sends after the call: a string, a Uint8Array and the value parsed back, a peer's publish too", async () => {
  await publish("doc:1", "before")
  const stop = new AbortController()
  const messages = subscribe("doc:1", { signal: stop.signal })[Symbol.asyncIterator]()
  const bytes = new Uint8Array([1, 2])
  const value = { n: 1, list: [true] }
  await publish("doc:1", "text")
  await publish("doc:1", bytes)
  await publish("doc:1", new Uint8Array([3]).buffer)
  await publish("doc:1", value)
  await publish("doc:1", undefined)
  const peer = await openPeer(socketHandlers(), topicSocket())
  peer.publish("doc:1", "from a peer")
  const read = async () => (await messages.next()).value
  expect(await read()).toBe("text")
  expect(await read()).toBe(bytes)
  expect(await read()).toEqual(new Uint8Array([3]))
  const parsed = await read()
  expect(parsed).toEqual(value)
  expect(parsed).not.toBe(value)
  expect(await read()).toBeNull()
  expect(await read()).toBe("from a peer")
  stop.abort()
  expect(await messages.next()).toEqual({ done: true, value: undefined })
})

test("abort ends a waiting read, releases the topic once, and a publish after it reaches nothing", async () => {
  const log = useLog()
  const stop = new AbortController()
  const removed = spyOn(stop.signal, "removeEventListener")
  const messages = subscribe("doc:2", { signal: stop.signal })[Symbol.asyncIterator]()
  expect(log).toEqual(["use doc:2"])
  const waiting = messages.next()
  stop.abort()
  expect(await waiting).toEqual({ done: true, value: undefined })
  await publish("doc:2", "late")
  expect(await messages.next()).toEqual({ done: true, value: undefined })
  await messages.return!()
  expect(log).toEqual(["use doc:2", "drop doc:2"])
  expect(removed).toHaveBeenCalledTimes(1)
  setTopicRelay(undefined)
})

test("a publish racing an abort is dropped with the unread messages; a signal aborted before the call holds nothing", async () => {
  const log = useLog()
  const stop = new AbortController()
  const messages = subscribe("doc:3", { signal: stop.signal })[Symbol.asyncIterator]()
  const sent = publish("doc:3", "one")
  stop.abort()
  await sent
  await publish("doc:3", "two")
  expect(await messages.next()).toEqual({ done: true, value: undefined })
  const gone = subscribe("doc:3", { signal: AbortSignal.abort() })[Symbol.asyncIterator]()
  await publish("doc:3", "three")
  expect(await gone.next()).toEqual({ done: true, value: undefined })
  expect(log).toEqual(["use doc:3", "drop doc:3"])
  setTopicRelay(undefined)
})

test("for await stops on break and releases the topic; two readers of one topic each get every message", async () => {
  const log = useLog()
  const stop = new AbortController()
  const first = subscribe("doc:4", { signal: stop.signal })
  const second = subscribe("doc:4", { signal: stop.signal })
  await publish("doc:4", "a")
  await publish("doc:4", "b")
  const got: unknown[] = []
  for await (const message of first) {
    got.push(message)
    if (got.length === 2) break
  }
  expect(log).toEqual(["use doc:4"])
  for await (const message of second) {
    got.push(message)
    if (got.length === 4) break
  }
  expect(got).toEqual(["a", "b", "a", "b"])
  expect(log).toEqual(["use doc:4", "drop doc:4"])
  setTopicRelay(undefined)
})

test("a reader 256 messages behind still reads them all; one more ends it with the message and releases the topic", async () => {
  const log = useLog()
  const stop = new AbortController()
  const keeping = subscribe("doc:42", { signal: stop.signal })[Symbol.asyncIterator]()
  const slow = subscribe("doc:42", { signal: stop.signal })[Symbol.asyncIterator]()
  for (let i = 0; i < 256; i++) await publish("doc:42", String(i))
  for (let i = 0; i < 256; i++) expect((await keeping.next()).value).toBe(String(i))
  await publish("doc:42", "256")
  expect((await keeping.next()).value).toBe("256")
  await expect(slow.next()).rejects.toThrow(new Error(BEHIND))
  expect(await slow.next()).toEqual({ done: true, value: undefined })
  await publish("doc:42", "after")
  expect((await keeping.next()).value).toBe("after")
  stop.abort()
  expect(log).toEqual(["use doc:42", "drop doc:42"])
  setTopicRelay(undefined)
})

test("a reader waiting on next() is never behind, and a message from another instance reaches it with its kind", async () => {
  const stop = new AbortController()
  const messages = subscribe("doc:5", { signal: stop.signal })[Symbol.asyncIterator]()
  for (let i = 0; i < 300; i++) {
    const next = messages.next()
    await publish("doc:5", i)
    expect((await next).value).toBe(i)
  }
  await deliverLocal("doc:5", '{"remote":true}', true)
  await deliverLocal("doc:5", '{"remote":true}')
  expect((await messages.next()).value).toEqual({ remote: true })
  expect((await messages.next()).value).toBe('{"remote":true}')
  stop.abort()
})

test('publish refuses topics starting "hamur:"; subscribe takes them, and the topic rule and the preset refusal throw at the call', async () => {
  expect(() => publish("hamur:notify", "x")).toThrow(
    new DiagnosticError("HAMUR_E2366", 'topics starting "hamur:" are Hamur\'s own'),
  )
  const stop = new AbortController()
  const own = subscribe("hamur:notify", { signal: stop.signal })[Symbol.asyncIterator]()
  await deliverLocal("hamur:notify", "inside")
  expect((await own.next()).value).toBe("inside")
  stop.abort()
  expect(() => subscribe("", { signal: stop.signal })).toThrow(TOPIC_ERROR)
  setServerRuntimeConfig(undefined, "netlify")
  expect(() => subscribe("room", { signal: new AbortController().signal })).toThrow(
    new Error('publish needs a preset that runs WebSockets (bun, node, cloudflare); this server runs on "netlify"'),
  )
  setServerRuntimeConfig(undefined, undefined)
})

test('peer.publish refuses topics starting "hamur:", so a client naming the topic reaches no reader; peer.subscribe takes them', async () => {
  const peer = await openPeer(socketHandlers(), topicSocket())
  const stop = new AbortController()
  const own = subscribe("hamur:notifications:User:7", { signal: stop.signal })[Symbol.asyncIterator]()
  expect(() => peer.publish("hamur:notifications:User:7", "forged")).toThrow(
    new DiagnosticError("HAMUR_E2366", 'topics starting "hamur:" are Hamur\'s own'),
  )
  await deliverLocal("hamur:notifications:User:7", "real")
  expect((await own.next()).value).toBe("real")
  stop.abort()
  peer.subscribe("hamur:notifications:User:7")
  expect([...peer.topics]).toEqual(["hamur:notifications:User:7"])
  peer.unsubscribe("hamur:notifications:User:7")
})

const upgradeRequest = (headers: Record<string, string> = {}) =>
  new Request("http://localhost/ws", { headers: { upgrade: "websocket", connection: "Upgrade", ...headers } })

function upgradeEvent(headers: Record<string, string> = {}, address?: string) {
  const taken: Array<{ binding: SocketBinding; headers: Headers }> = []
  const event = createEvent(upgradeRequest(headers), {
    address,
    upgrade: (binding, sent) => (taken.push({ binding: binding as SocketBinding, headers: sent }), true),
  })
  return { event, taken }
}

test("upgrade must be a function", () => {
  expect(() => checkSocket({ upgrade: "yes" } as never)).toThrow(
    new DiagnosticError("HAMUR_E2378", 'WebSocket hook "upgrade" must be a function'),
  )
})

test("an UpgradeAnswer adds its headers and protocol to the 101 and its context to the event; a void upgrade upgrades as before", async () => {
  const { event, taken } = upgradeEvent({ "sec-websocket-protocol": "chat.v1, graphql-transport-ws" })
  event.response.headers.set("x-from-middleware", "1")
  const hooks: WebSocketHooks = {
    upgrade: (seen) => {
      expect(seen).toBe(event)
      return {
        headers: { "x-room": "lobby", "set-cookie": "a=1" },
        protocol: "graphql-transport-ws",
        context: { user: "ada" },
      }
    },
  }
  expect((await upgradeSocket(event, hooks, "same")).status).toBe(204)
  expect(isSocketEvent(event)).toBe(true)
  const sent = taken[0]!.headers
  expect([
    sent.get("x-from-middleware"),
    sent.get("x-room"),
    sent.get("set-cookie"),
    sent.get("sec-websocket-protocol"),
  ]).toEqual(["1", "lobby", "a=1", "graphql-transport-ws"])
  expect(event.context.user).toBe("ada")
  const plain = upgradeEvent()
  expect((await upgradeSocket(plain.event, { upgrade: () => {} }, "same")).status).toBe(204)
  expect(plain.taken).toHaveLength(1)
})

test("a header or cookie the upgrade hook sets on event.response goes out with the 101", async () => {
  const { event, taken } = upgradeEvent()
  await upgradeSocket(event, { upgrade: (seen) => void seen.response.headers.append("set-cookie", "seen=1") }, "same")
  expect(taken[0]!.headers.getSetCookie()).toEqual(["seen=1"])
})

test("a returned or thrown Response refuses with that answer, and nothing upgrades", async () => {
  for (const upgrade of [
    () => new Response("no", { status: 403 }),
    () => Promise.reject(new Response("no", { status: 403 })),
  ]) {
    const { event, taken } = upgradeEvent()
    const answer = await upgradeSocket(event, { upgrade }, "same")
    expect([answer.status, await answer.text(), taken.length, isSocketEvent(event)]).toEqual([403, "no", 0, false])
  }
})

test("a thrown HamurError or any other error rejects as a handler's throw, and nothing upgrades", async () => {
  const { event, taken } = upgradeEvent()
  const unauthorized = createError({ status: 401 })
  await expect(
    upgradeSocket(
      event,
      {
        upgrade: () => {
          throw unauthorized
        },
      },
      "same",
    ),
  ).rejects.toBe(unauthorized)
  await expect(
    upgradeSocket(
      event,
      {
        upgrade: async () => {
          throw new Error("db down")
        },
      },
      "same",
    ),
  ).rejects.toThrow("db down")
  expect(taken).toHaveLength(0)
})

test("a protocol the client did not offer answers 500 and logs it; nothing upgrades", async () => {
  const error = spyOn(console, "error").mockImplementation(() => {})
  try {
    const offers: Record<string, string>[] = [{ "sec-websocket-protocol": "chat.v1" }, {}]
    for (const offered of offers) {
      const { event, taken } = upgradeEvent(offered)
      const answer = await upgradeSocket(event, { upgrade: () => ({ protocol: "graphql-ws" }) }, "same")
      expect([answer.status, taken.length]).toEqual([500, 0])
    }
    expect(error.mock.calls.flat().map(String).join("\n")).toContain(
      'upgrade() chose protocol \\"graphql-ws\\" the client did not offer',
    )
  } finally {
    error.mockRestore()
  }
})

test("a header with a line break is refused before the upgrade, and a header cannot name the subprotocol", async () => {
  const injected = upgradeEvent()
  await expect(
    upgradeSocket(injected.event, { upgrade: () => ({ headers: { "x-a": "1\r\nset-cookie: s=evil" } }) }, "same"),
  ).rejects.toThrow(TypeError)
  expect(injected.taken).toHaveLength(0)
  const named = upgradeEvent({ "sec-websocket-protocol": "a" })
  named.event.response.headers.set("sec-websocket-protocol", "b")
  await upgradeSocket(named.event, { upgrade: () => ({ headers: { "sec-websocket-protocol": "c" } }) }, "same")
  expect(named.taken[0]!.headers.has("sec-websocket-protocol")).toBe(false)
})

test("remoteAddress is getRequestIP at the upgrade, under server.requestIP", async () => {
  const direct = upgradeEvent({ "x-forwarded-for": "198.51.100.1" }, "203.0.113.9")
  await upgradeSocket(direct.event, {}, "same")
  expect(direct.taken[0]!.binding.remoteAddress).toBe("203.0.113.9")
  const bindings: SocketBinding[] = []
  const capture = createEvent(upgradeRequest({ "x-forwarded-for": "198.51.100.1" }), {
    address: "10.0.0.1",
    requestIP: { xForwardedFor: true },
    upgrade: (binding) => (bindings.push(binding as SocketBinding), true),
  })
  await upgradeSocket(capture, {}, "same")
  expect(bindings[0]!.remoteAddress).toBe("198.51.100.1")
  const unknown = upgradeEvent()
  await upgradeSocket(unknown.event, {}, "same")
  expect(unknown.taken[0]!.binding.remoteAddress).toBeUndefined()
})

function peerSocket(
  route: string | undefined,
  hooks: WebSocketHooks = {},
  terminate?: () => void,
): PlatformSocket & { closes: Array<[number | undefined, string | undefined]> } {
  const closes: Array<[number | undefined, string | undefined]> = []
  const event: HamurEvent = createEvent(new Request("http://localhost/ws"))
  return {
    data: { event, hooks, route, remoteAddress: "203.0.113.9" },
    closes,
    send() {},
    close: (code, reason) => void closes.push([code, reason]),
    ...(terminate ? { terminate } : {}),
  }
}

test("peers holds the open peers of the same route, the peer itself included; a close or an error removes it", async () => {
  const events = socketHandlers()
  const [a, b, c, other] = [
    peerSocket("/chat"),
    peerSocket("/chat"),
    peerSocket("/chat", { error() {} }),
    peerSocket("/feed"),
  ]
  const [pa, pb, pc, po] = await Promise.all([
    openPeer(events, a),
    openPeer(events, b),
    openPeer(events, c),
    openPeer(events, other),
  ])
  expect(pa.peers.size).toBe(3)
  expect([...pa.peers]).toEqual([pa, pb, pc])
  expect(po.peers.size).toBe(1)
  await events.close(b, 1000, "")
  expect([pa.peers.size, pa.peers.has(pb)]).toEqual([2, false])
  await events.error(c, new Error("reset"))
  expect([...pa.peers]).toEqual([pa])
  await events.close(a, 1000, "")
  await events.close(other, 1000, "")
  expect([pa.peers.size, po.peers.size]).toEqual([0, 0])
  expect(pa.remoteAddress).toBe("203.0.113.9")
})

test("the peer of a closing socket has left peers when close runs", async () => {
  const events = socketHandlers()
  const seen: number[] = []
  const hooks: WebSocketHooks = { close: (peer) => void seen.push(peer.peers.size, peer.readyState) }
  const [a, b] = [peerSocket("/chat", hooks), peerSocket("/chat", hooks)]
  await Promise.all([openPeer(events, a), openPeer(events, b)])
  await events.close(a, 1000, "")
  expect(seen).toEqual([1, 3])
})

test("readyState is 0 before open, 1 from open, 2 after close() or a close frame, 3 when close runs", async () => {
  const events = socketHandlers()
  const states: number[] = []
  const socket = peerSocket("/chat", {
    open: (peer) => void states.push(peer.readyState),
    close: (peer) => void states.push(peer.readyState),
  })
  expect(socket.data.readyState ?? 0).toBe(0)
  const peer = await openPeer(events, socket)
  peer.close(4000, "bye")
  states.push(peer.readyState)
  await events.close(socket, 4000, "bye")
  states.push(peer.readyState)
  expect(states).toEqual([1, 2, 3, 3])
  expect(socket.closes).toEqual([[4000, "bye"]])
  const framed = peerSocket("/chat")
  const other = await openPeer(events, framed)
  let release!: () => void
  framed.data.queue = new Promise<void>((resolve) => (release = resolve))
  const closed = events.close(framed, 1000, "")
  expect(other.readyState).toBe(2)
  release()
  await closed
  expect(other.readyState).toBe(3)
})

test("terminate calls the platform's terminate, else closes with 1011 terminated", async () => {
  const events = socketHandlers()
  let terminated = 0
  const abrupt = peerSocket("/chat", {}, () => void terminated++)
  const peer = await openPeer(events, abrupt)
  peer.terminate()
  expect([terminated, abrupt.closes.length, peer.readyState]).toEqual([1, 0, 2])
  const worker = peerSocket("/chat")
  ;(await openPeer(events, worker)).terminate()
  expect(worker.closes).toEqual([[1011, "terminated"]])
})

test("a socket the cloudflare object rebuilt is open and among its route's peers without open running", async () => {
  const events = socketHandlers()
  const opened: string[] = []
  const first = peerSocket("/chat", { open: () => void opened.push("open") })
  const woken = peerSocket("/chat", { open: () => void opened.push("open") })
  const peer = await openPeer(events, first)
  events.restore(woken)
  expect([peer.peers.size, woken.data.peer!.readyState, opened]).toEqual([2, 1, ["open"]])
})
