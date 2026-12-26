import { socketHandlers } from "./socket-peers.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostic-link.ts"
import { afterEach, describe, expect, spyOn, test } from "bun:test"
import { runHandler } from "./handler.ts"
import {
  applyCacheInvalidation,
  cachedHandler,
  defineCachedFunction,
  expireTags,
  revalidateTag,
  sha256,
} from "./cache.ts"
import { createEvent } from "./event.ts"
import { MAX_MESSAGE, MAX_PAYLOAD, pubsubUrl, shownUrl, startPubsub, type Pubsub, type PubsubClient } from "./pubsub.ts"
import { presence, presenceMembers } from "./presence.ts"
import { memoryDriver } from "./storage/drivers/memory.ts"
import { nullDriver } from "./storage/drivers/null.ts"
import { encryptedDriver } from "./storage/encrypt.ts"
import { mountStorage, namedDriver, useStorage } from "./storage/index.ts"
import {
  addPublisher,
  publish,
  subscribe,
  type PlatformSocket,
  type WebSocketData,
  type WebSocketPeer,
} from "./websocket.ts"

/** A Redis server in memory: a message published by one client reaches every client that listens on the channel. */
class Hub {
  down = false
  publishGate: Promise<void> | undefined
  pingGate: Promise<void> | undefined
  /** While set, a SUBSCRIBE is acknowledged only once it resolves. */
  gate: Promise<void> | undefined
  readonly clients = new Set<FakeRedis>()
  readonly published: Array<[channel: string, message: string]> = []

  /** Returns how many clients it reached, as PUBLISH does. */
  send(channel: string, message: string): number {
    const reached = [...this.clients].filter((client) => client.listeners.has(channel))
    for (const client of reached) client.listeners.get(channel)!(message, channel)
    return reached.length
  }

  /** Ends every open connection, as a Redis restart does. */
  drop(): void {
    for (const client of [...this.clients]) client.lose()
  }
}

class FakeRedis implements PubsubClient {
  connected = false
  readonly listeners = new Map<string, (message: string, channel: string) => void>()
  readonly commands: string[] = []

  constructor(
    private readonly hub: Hub,
    private readonly closed: (error?: Error) => void,
  ) {}

  async connect(): Promise<void> {
    if (this.hub.down) throw new Error("connect ECONNREFUSED")
    this.connected = true
    this.hub.clients.add(this)
  }

  async ping(): Promise<void> {
    this.commands.push("ping")
    await this.hub.pingGate
  }

  async publish(channel: string, message: string): Promise<number> {
    this.hub.published.push([channel, message])
    const reached = this.hub.send(channel, message)
    if (this.hub.publishGate) await this.hub.publishGate
    return reached
  }

  async subscribe(channel: string, listener: (message: string, channel: string) => void): Promise<number> {
    this.commands.push(`subscribe ${channel}`)
    this.listeners.set(channel, listener)
    await this.hub.gate
    return 1
  }

  async unsubscribe(channel: string): Promise<void> {
    this.commands.push(`unsubscribe ${channel}`)
    this.listeners.delete(channel)
  }

  close(): void {
    this.connected = false
    this.hub.clients.delete(this)
  }

  lose(): void {
    this.close()
    this.closed(new Error("connection lost"))
  }
}

const started: Pubsub[] = []
const removers: Array<() => void> = []
afterEach(() => {
  for (const pubsub of started.splice(0)) pubsub.close()
  for (const remove of removers.splice(0)) remove()
})

function start(hub: Hub, retries?: Array<() => void>, delays?: number[]): Pubsub {
  const pubsub = startPubsub({
    url: "redis://:secret@cache:6379/2",
    channelPrefix: "hamur:",
    connect: (_url, closed) => new FakeRedis(hub, closed),
    ...(retries ? { delay: (ms: number, retry: () => void) => (delays?.push(ms), retries.push(retry), () => {}) } : {}),
  })
  started.push(pubsub)
  return pubsub
}

/** The local deliveries of `publish`, through a publisher as a preset registers one; `next()` resolves with the next one. */
function localPeers() {
  const got: Array<[string, WebSocketData]> = []
  const waiting: Array<(value: [string, WebSocketData]) => void> = []
  removers.push(
    addPublisher((topic, data) => {
      const resolve = waiting.shift()
      if (resolve) resolve([topic, data])
      else got.push([topic, data])
    }),
  )
  return {
    next: () =>
      got.length
        ? Promise.resolve(got.shift()!)
        : new Promise<[string, WebSocketData]>((resolve) => waiting.push(resolve)),
  }
}

/** A local peer subscribed to `topics`, so the instance subscribes to their channels: a message from another instance reaches an instance only on a topic one of its peers holds. */
async function hold(...topics: string[]): Promise<void> {
  const socket: PlatformSocket = {
    data: { event: createEvent(new Request("http://localhost/ws")), hooks: {} },
    send() {},
    close() {},
  }
  const events = socketHandlers()
  await events.open(socket)
  for (const topic of topics) socket.data.peer!.subscribe(topic)
  removers.push(() => void events.close(socket, 1000, ""))
}

const other = (body: Record<string, unknown>) => JSON.stringify({ i: "another-instance", ...body })

test("url falls back to REDIS_URL, neither fails the start, and the logged URL has no password", () => {
  expect(pubsubUrl({ url: "redis://a:6379" }, { REDIS_URL: "redis://b:6379" })).toBe("redis://a:6379")
  expect(pubsubUrl({}, { REDIS_URL: "redis://b:6379" })).toBe("redis://b:6379")
  expect(() => pubsubUrl({}, {})).toThrow(diagnostic("HAMUR_E2441", "server.pubsub needs url or REDIS_URL"))
  expect(() => pubsubUrl({}, { REDIS_URL: "http://b" })).toThrow(
    diagnostic("HAMUR_E2442", "REDIS_URL must be a redis:// or rediss:// URL"),
  )
  expect(shownUrl("redis://:secret@cache:6379/2")).toBe("redis://cache:6379/2")
  expect(shownUrl("rediss://user:secret@cache")).toBe("rediss://user@cache")
})

test("publish sends { i, t } for text, { i, b } for bytes and { i, t, j: true } for a value on <prefix>ws:<topic>, and still reaches the local peers", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  const local = localPeers()
  await publish("room", "hi")
  expect(await local.next()).toEqual(["room", "hi"])
  await publish("room", new Uint8Array([0, 1, 255]))
  await publish("room", { n: 1 })
  expect(hub.published).toEqual([
    ["hamur:ws:room", JSON.stringify({ i: pubsub.id, t: "hi" })],
    ["hamur:ws:room", JSON.stringify({ i: pubsub.id, b: "AAH/" })],
    ["hamur:ws:room", JSON.stringify({ i: pubsub.id, t: '{"n":1}', j: true })],
  ])
})

test("a message from another instance reaches the local peers once, text or bytes; one with this instance's id is skipped", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  const events = socketHandlers()
  removers.push(addPublisher((topic, data) => events.topics.publish(topic, data)))
  const sent: WebSocketData[] = []
  const socket: PlatformSocket = {
    data: { event: createEvent(new Request("http://localhost/ws")), hooks: {} },
    send: (data) => void sent.push(data),
    close() {},
  }
  await events.open(socket)
  const peer = socket.data.peer as WebSocketPeer
  peer.subscribe("room")
  removers.push(() => void events.close(socket, 1000, ""))
  const local = localPeers()
  hub.send("hamur:ws:room", JSON.stringify({ i: pubsub.id, t: "mine" }))
  hub.send("hamur:ws:room", other({ t: "theirs" }))
  hub.send("hamur:ws:room", other({ b: "AAH/" }))
  expect(await local.next()).toEqual(["room", "theirs"])
  expect(await local.next()).toEqual(["room", new Uint8Array([0, 1, 255])])
  expect(sent).toEqual(["theirs", new Uint8Array([0, 1, 255])])
})

test("the instance subscribes to a topic's channel while a local peer holds the topic, and leaves it with the last one", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  const events = socketHandlers()
  const open = async () => {
    const socket: PlatformSocket = {
      data: { event: createEvent(new Request("http://localhost/ws")), hooks: {} },
      send() {},
      close() {},
    }
    await events.open(socket)
    return socket
  }
  const [a, b] = await Promise.all([open(), open()])
  a.data.peer!.subscribe("room")
  b.data.peer!.subscribe("room")
  a.data.peer!.unsubscribe("room")
  const subscriber = [...hub.clients].find((client) => client.commands.length)!
  expect(subscriber.commands).toEqual(["subscribe hamur:cache:invalidate", "subscribe hamur:ws:room"])
  await events.close(b, 1000, "")
  expect(subscriber.commands).toEqual([
    "subscribe hamur:cache:invalidate",
    "subscribe hamur:ws:room",
    "unsubscribe hamur:ws:room",
  ])
})

test("revalidateTag on a memory tag index sends { i, call, args }; the same call from another instance moves the local counter and sends nothing back", async () => {
  mountStorage("cache", memoryDriver())
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  await revalidateTag("posts")
  expect(hub.published).toEqual([
    ["hamur:cache:invalidate", JSON.stringify({ i: pubsub.id, call: "revalidateTag", args: [["posts"], "expire"] })],
  ])
  const counter = async () => (await useStorage("cache").getItem(`tags:${await sha256("news")}`)) ?? null
  expect(await counter()).toBeNull()
  await hold("done")
  const local = localPeers()
  hub.send("hamur:cache:invalidate", other({ call: "revalidateTag", args: [["news"], "expire"] }))
  hub.send("hamur:ws:done", other({ t: "after" }))
  await local.next()
  expect(typeof (await counter())).toBe("number")
  expect(hub.published).toHaveLength(1)
})

test("expireTags tells whether the other instances were told: not while Redis is away, and always where the tag index is shared", async () => {
  mountStorage("cache", memoryDriver())
  expect(await expireTags(["posts"])).toBe(true)
  const hub = new Hub()
  const retries: Array<() => void> = []
  const pubsub = start(hub, retries)
  await pubsub.ready()
  expect(await expireTags(["posts", "posts"])).toBe(true)
  expect(hub.published.map(([, message]) => (JSON.parse(message) as { args: unknown }).args)).toEqual([
    [["posts"], "expire"],
  ])
  hub.down = true
  hub.drop()
  expect(await expireTags(["posts"])).toBe(false)
  mountStorage("cache", namedDriver("redis", memoryDriver()))
  expect(await expireTags(["posts"])).toBe(true)
  mountStorage("cache", memoryDriver())
})

test("an expire from another instance marks this instance's memory entry expired, without sending it again", async () => {
  mountStorage("cache-pubsub", memoryDriver())
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  let runs = 0
  const cached = defineCachedFunction(
    async function pubsubRemoteExpire() {
      return ++runs
    },
    { maxAge: 3600, swr: false, base: "cache-pubsub" },
  )
  await hold("done")
  expect(await cached()).toBe(1)
  await cached.expire()
  const [channel, message] = hub.published.at(-1)!
  expect(channel).toBe("hamur:cache:invalidate")
  const { call, args } = JSON.parse(message) as { call: string; args: unknown[] }
  expect(call).toBe("expire")
  expect(await cached()).toBe(2)
  expect(await cached()).toBe(2)
  const sent = hub.published.length
  const local = localPeers()
  hub.send("hamur:cache:invalidate", other({ call, args }))
  hub.send("hamur:ws:done", other({ t: "after" }))
  await local.next()
  expect(await cached()).toBe(3)
  expect(hub.published).toHaveLength(sent)
})

test("text at the byte limit stays text across instances even when JSON escaping doubles its length", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  const local = localPeers()
  await hold("room")
  const text = "\uFEFF" + '"'.repeat(MAX_PAYLOAD - 3)
  await publish("room", text)
  await local.next()
  expect(hub.published).toHaveLength(1)
  const [channel, message] = hub.published[0]!
  expect(message.length).toBeLessThanOrEqual(MAX_MESSAGE)
  hub.send(channel, message.replace(pubsub.id, "another-instance"))
  expect((await local.next())[1]).toBe(text)
})

test("a 13 MiB binary publish reaches another instance, whose envelope is larger than the payload; one over 16 MiB stays local", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  const local = localPeers()
  await hold("room")
  const large = new Uint8Array(13 * 1024 * 1024).fill(7)
  await publish("room", large)
  await local.next()
  expect(hub.published).toHaveLength(1)
  const [channel, message] = hub.published[0]!
  expect(message.length).toBeGreaterThan(MAX_PAYLOAD)
  expect(message.length).toBeLessThanOrEqual(MAX_MESSAGE)
  const remote = message.replace(pubsub.id, "another-instance")
  hub.send(channel, remote)
  const [topic, data] = await local.next()
  expect(topic).toBe("room")
  expect((data as Uint8Array).byteLength).toBe(large.byteLength)
  await publish("room", new Uint8Array(MAX_PAYLOAD + 1))
  await local.next()
  expect(hub.published).toHaveLength(1)
})

test("a message it cannot read is dropped with one warning: bad JSON, no id, an unknown call, bad arguments, bad base64", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  await hold("room")
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const local = localPeers()
    hub.send("hamur:ws:room", "{not json")
    hub.send("hamur:ws:room", JSON.stringify({ t: "no id" }))
    hub.send("hamur:cache:invalidate", other({ call: "process.exit", args: [] }))
    hub.send("hamur:cache:invalidate", other({ call: "revalidateTag", args: ["posts", "expire"] }))
    hub.send("hamur:ws:room", other({ b: "not base64!" }))
    hub.send("hamur:ws:room", other({ t: "x".repeat(MAX_PAYLOAD + 1) }))
    hub.send("hamur:ws:room", "x".repeat(MAX_MESSAGE + 1))
    hub.send("hamur:ws:room", other({ t: "fine" }))
    expect(await local.next()).toEqual(["room", "fine"])
    expect(
      warn.mock.calls
        .map((call) => String(call[0]))
        .filter((line) => line.includes("server.pubsub dropped a message it cannot read")),
    ).toHaveLength(1)
  } finally {
    warn.mockRestore()
  }
})

test("a lost connection retries from 100 ms doubling to 5 s with one warning per outage, and publish meanwhile reaches local peers only", async () => {
  const hub = new Hub()
  const retries: Array<() => void> = []
  const delays: number[] = []
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const pubsub = start(hub, retries, delays)
    await pubsub.ready()
    hub.down = true
    hub.drop()
    const local = localPeers()
    await publish("room", "while down")
    expect(await local.next()).toEqual(["room", "while down"])
    expect(hub.published).toEqual([])
    for (let i = 0; i < 8; i++) {
      retries.shift()!()
      while (!retries.length) await Promise.resolve()
    }
    expect(delays).toEqual([100, 200, 400, 800, 1600, 3200, 5000, 5000, 5000])
    hub.down = false
    const ready = pubsub.ready()
    retries.shift()!()
    await ready
    await publish("room", "back")
    expect(hub.published.map(([channel]) => channel)).toEqual(["hamur:ws:room"])
    hub.drop()
    while (!retries.length) await Promise.resolve()
    expect(delays.at(-1)).toBe(100)
    const lines = warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("server.pubsub lost"))
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain("server.pubsub lost redis://cache:6379/2; retrying")
    expect(lines[0]).not.toContain("secret")
  } finally {
    warn.mockRestore()
  }
})

test("a subscribe reader holds the topic's channel while it reads and gets each kind from another instance; a value that is not JSON is dropped", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  const stop = new AbortController()
  const messages = subscribe("doc:7", { signal: stop.signal })[Symbol.asyncIterator]()
  const subscriber = [...hub.clients].find((client) => client.commands.length)!
  expect(subscriber.commands).toEqual(["subscribe hamur:cache:invalidate", "subscribe hamur:ws:doc:7"])
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    hub.send("hamur:ws:doc:7", other({ t: "{not json", j: true }))
    hub.send("hamur:ws:doc:7", other({ t: '{"n":1}', j: true }))
    hub.send("hamur:ws:doc:7", other({ t: '{"n":1}' }))
    hub.send("hamur:ws:doc:7", other({ b: "AAH/" }))
    expect((await messages.next()).value).toEqual({ n: 1 })
    expect((await messages.next()).value).toBe('{"n":1}')
    expect((await messages.next()).value).toEqual(new Uint8Array([0, 1, 255]))
  } finally {
    warn.mockRestore()
  }
  stop.abort()
  expect(subscriber.commands.at(-1)).toBe("unsubscribe hamur:ws:doc:7")
})

test("a reader and a peer that hold their topics before pub/sub starts, as a plugin's do, hear the other instances", async () => {
  const stop = new AbortController()
  const messages = subscribe("early", { signal: stop.signal })[Symbol.asyncIterator]()
  await hold("early-room")
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  const subscriber = [...hub.clients].find((client) => client.commands.length)!
  expect(subscriber.commands).toEqual([
    "subscribe hamur:cache:invalidate",
    "subscribe hamur:ws:early",
    "subscribe hamur:ws:early-room",
  ])
  hub.send("hamur:ws:early", other({ t: "theirs" }))
  expect((await messages.next()).value).toBe("theirs")
  stop.abort()
  expect(subscriber.commands.at(-1)).toBe("unsubscribe hamur:ws:early")
})

test("presence sends this instance's members on <prefix>presence:<topic>, asking at the first join; another instance's members merge and an empty list drops them", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  const stop = new AbortController()
  const lists = presence("room:9", { id: "ada" }, { signal: stop.signal })[Symbol.asyncIterator]()
  expect((await lists.next()).value).toEqual([{ id: "ada" }])
  await Bun.sleep(1)
  const subscriber = [...hub.clients].find((client) => client.commands.length)!
  expect(subscriber.commands).toEqual(["subscribe hamur:cache:invalidate", "subscribe hamur:presence:room:9"])
  expect(hub.published).toEqual([
    ["hamur:presence:room:9", JSON.stringify({ i: pubsub.id, m: [{ id: "ada" }], s: true })],
  ])
  hub.send("hamur:presence:room:9", other({ m: [{ id: "bob", data: 1 }], s: true }))
  expect((await lists.next()).value).toEqual([{ id: "ada" }, { id: "bob", data: 1 }])
  expect(hub.published.at(-1)).toEqual(["hamur:presence:room:9", JSON.stringify({ i: pubsub.id, m: [{ id: "ada" }] })])
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    hub.send("hamur:presence:room:9", other({ m: [{ name: "eve" }] }))
    hub.send("hamur:presence:room:9", other({ m: "eve" }))
    hub.send("hamur:presence:room:9", other({ m: Array.from({ length: 1001 }, (_, i) => ({ id: `m${i}` })) }))
    hub.send("hamur:presence:room:9", other({ m: [] }))
    expect((await lists.next()).value).toEqual([{ id: "ada" }])
  } finally {
    warn.mockRestore()
  }
  stop.abort()
  expect(hub.published.at(-1)).toEqual(["hamur:presence:room:9", JSON.stringify({ i: pubsub.id, m: [] })])
  expect(subscriber.commands.at(-1)).toBe("unsubscribe hamur:presence:room:9")
})

test("the join request goes out only once the presence channel is subscribed, and again with the members after a reconnect", async () => {
  const hub = new Hub()
  const retries: Array<() => void> = []
  const pubsub = start(hub, retries)
  await pubsub.ready()
  let acknowledge!: () => void
  hub.gate = new Promise<void>((resolve) => (acknowledge = resolve))
  const stop = new AbortController()
  const lists = presence("room:10", { id: "ada" }, { signal: stop.signal })[Symbol.asyncIterator]()
  expect((await lists.next()).value).toEqual([{ id: "ada" }])
  await Bun.sleep(1)
  expect(hub.published).toEqual([])
  hub.gate = undefined
  acknowledge()
  await Bun.sleep(1)
  const request: [string, string] = [
    "hamur:presence:room:10",
    JSON.stringify({ i: pubsub.id, m: [{ id: "ada" }], s: true }),
  ]
  expect(hub.published).toEqual([request])

  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    hub.drop()
    expect(retries.length).toBe(1)
    retries[0]!()
    await pubsub.ready()
    await Bun.sleep(1)
  } finally {
    warn.mockRestore()
  }
  expect(hub.published).toEqual([request, request])
  const subscriber = [...hub.clients].find((client) => client.commands.length)!
  expect(subscriber.commands).toContain("subscribe hamur:presence:room:10")
  stop.abort()
})

test("presenceMembers of a topic no one here joined waits for the answer of every instance PUBLISH reached, then unsubscribes", async () => {
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  expect(await presenceMembers("room:11")).toEqual([])
  const channel = "hamur:presence:room:11"
  const peer = new FakeRedis(hub, () => {})
  await peer.connect()
  await peer.subscribe(channel, (message) => {
    if (JSON.parse(message).s) setTimeout(() => hub.send(channel, other({ m: [{ id: "bob" }] })), 5)
  })
  expect(await presenceMembers("room:11")).toEqual([{ id: "bob" }])
  const subscriber = [...hub.clients].find((client) => client.commands.length)!
  expect(subscriber.commands.slice(-2)).toEqual([`subscribe ${channel}`, `unsubscribe ${channel}`])
  expect(hub.published.at(-1)).toEqual([channel, JSON.stringify({ i: pubsub.id, m: [], s: true })])
  peer.close()
})

test("a coded failure of the storage driver while applying another instance's call is reported, not dropped", async () => {
  const memory = memoryDriver()
  const failure = new DiagnosticError("HAMUR_E2171", "driver down")
  let calls = 0
  const down = async (): Promise<never> => {
    calls++
    throw failure
  }
  Object.assign(memory, { setItem: down, increment: down })
  mountStorage("cache", memory)
  const hub = new Hub()
  const pubsub = start(hub)
  await pubsub.ready()
  await hold("done")
  const out: string[] = []
  const write = spyOn(process.stdout, "write").mockImplementation((chunk) => (out.push(String(chunk)), true))
  const log = spyOn(console, "error").mockImplementation((line) => void out.push(String(line)))
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const local = localPeers()
    hub.send("hamur:cache:invalidate", other({ call: "revalidateTag", args: [["news"], "expire"] }))
    hub.send("hamur:ws:done", other({ t: "after" }))
    await local.next()
    await Bun.sleep(20)
    expect(calls).toBeGreaterThan(0)
    expect(out.some((line) => line.includes('"phase":"cache"') && line.includes("HAMUR_E2171 driver down"))).toBe(true)
    expect(warn.mock.calls.map((call) => String(call[0])).filter((line) => line.includes("dropped"))).toHaveLength(0)
  } finally {
    log.mockRestore()
    write.mockRestore()
    warn.mockRestore()
  }
})

test("a silent publisher releases the whole batch and reconnects once without replaying it", async () => {
  const hub = new Hub()
  const retries: Array<() => void> = []
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  const late = Promise.withResolvers<void>()
  try {
    const pubsub = start(hub, retries)
    await pubsub.ready()
    hub.publishGate = late.promise
    const local = localPeers()
    await Promise.all(Array.from({ length: 3 }, (_, i) => publish("room", String(i))))
    expect(hub.published).toHaveLength(3)
    for (let i = 0; i < 3; i++) expect(await local.next()).toEqual(["room", String(i)])
    expect(retries).toHaveLength(1)
    expect(hub.clients.size).toBe(0)
    retries.shift()!()
    await pubsub.ready()
    late.resolve()
    await publish("room", "after")
    expect(hub.published).toHaveLength(4)
    expect(JSON.parse(hub.published.at(-1)![1]).t).toBe("after")
    expect(warn.mock.calls.filter((call) => String(call[0]).includes("server.pubsub lost"))).toHaveLength(1)
    expect(warn.mock.calls).toHaveLength(1)
  } finally {
    warn.mockRestore()
  }
})

test("a silent subscriber is replaced and resumes its topics, even when nothing is published locally", async () => {
  const hub = new Hub()
  const late = Promise.withResolvers<void>()
  hub.pingGate = late.promise
  const lost = Promise.withResolvers<() => void>()
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const pubsub = startPubsub({
      url: "redis://cache:6379",
      channelPrefix: "hamur:",
      heartbeat: 10,
      connect: (_url, closed) => new FakeRedis(hub, closed),
      delay: (_, retry) => {
        lost.resolve(retry)
        return () => {}
      },
    })
    started.push(pubsub)
    await pubsub.ready()
    const old = [...hub.clients].find((c) => c.listeners.size)!
    await hold("room")
    const retry = await lost.promise
    expect(old.commands).toContain("ping")
    expect(hub.clients.size).toBe(0)
    hub.pingGate = undefined
    retry()
    await pubsub.ready()
    late.resolve()
    const local = localPeers()
    expect(hub.send("hamur:ws:room", other({ t: "back" }))).toBe(1)
    expect(await local.next()).toEqual(["room", "back"])
    expect(hub.published).toHaveLength(0)
    expect(warn.mock.calls.filter((call) => String(call[0]).includes("server.pubsub lost"))).toHaveLength(1)
  } finally {
    warn.mockRestore()
  }
})

test("a healthy Redis receives 10,000 topics in one turn and four largest binary frames in another", async () => {
  const hub = new Hub()
  await start(hub).ready()
  await Promise.all(Array.from({ length: 10_000 }, (_, i) => publish("room:" + i, "hello")))
  expect(new Set(hub.published.map(([channel]) => channel)).size).toBe(10_000)
  hub.published.length = 0
  const frame = new Uint8Array(MAX_PAYLOAD)
  await Promise.all(Array.from({ length: 4 }, (_, i) => publish("room:" + i, frame)))
  expect(hub.published).toHaveLength(4)
  for (const [, body] of hub.published) expect(body.length).toBeGreaterThan(MAX_PAYLOAD)
})

test("the pending byte limit counts UTF-8 and releases capacity when a publish finishes", async () => {
  const hub = new Hub()
  const gate = Promise.withResolvers<void>()
  hub.publishGate = gate.promise
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    await start(hub).ready()
    const frame = "é".repeat(MAX_PAYLOAD / 2)
    const batch = Array.from({ length: 9 }, () => publish("room", frame))
    expect(hub.published).toHaveLength(7)
    gate.resolve()
    await Promise.all(batch)
    await publish("room", "after")
    expect(hub.published).toHaveLength(8)
    expect(warn.mock.calls).toHaveLength(1)
  } finally {
    warn.mockRestore()
  }
})

test("the first subscription after a failed start expires a fill that missed a peer's invalidation", async () => {
  mountStorage("cache", memoryDriver())
  const hub = new Hub()
  hub.down = true
  const retries: Array<() => void> = []
  const pubsub = start(hub, retries)
  let value = 1
  const get = defineCachedFunction(async () => value, { maxAge: 3600, swr: false, tags: ["posts"] })
  expect(await get()).toBe(1)
  expect(retries).toHaveLength(1)
  value = 2
  expect(hub.send("hamur:cache:invalidate", other({ call: "revalidateTag", args: [["posts"], "expire"] }))).toBe(0)
  expect(await get()).toBe(1)
  hub.down = false
  retries.shift()!()
  await pubsub.ready()
  expect(await get()).toBe(2)
  expect(hub.published).toHaveLength(0)
})

test("recovery but not a clean start expires memory entries, without scanning, broadcasting or touching shared storage", async () => {
  mountStorage("cache", memoryDriver())
  const local = memoryDriver()
  mountStorage("gap-local", local)
  const shared = memoryDriver()
  mountStorage("gap-shared", namedDriver("redis", shared))
  const list = spyOn(local, "getKeys")
  const write = spyOn(local, "setItem")
  let value = 1
  const get = defineCachedFunction(async () => value, { base: "gap-local", maxAge: 3600, swr: false })
  const other = defineCachedFunction(async () => value, { base: "gap-shared", maxAge: 3600, swr: false })
  expect(await get()).toBe(1)
  expect(await other()).toBe(1)
  const hub = new Hub()
  const retries: Array<() => void> = []
  const pubsub = start(hub, retries)
  await pubsub.ready()
  value = 2
  expect(await get()).toBe(1)
  hub.drop()
  retries.shift()!()
  await pubsub.ready()
  expect(write).toHaveBeenCalledTimes(1)
  expect(await get()).toBe(2)
  value = 3
  expect(await get()).toBe(2)
  expect(await other()).toBe(1)
  expect(list).not.toHaveBeenCalled()
  expect(hub.published).toHaveLength(0)
})

test("after a gap SWR serves the old value during one refresh and a blocking read leaves the old fill behind", async () => {
  mountStorage("gap-swr", memoryDriver())
  const hub = new Hub()
  const retries: Array<() => void> = []
  const pubsub = start(hub, retries)
  await pubsub.ready()
  const gate = Promise.withResolvers<number>()
  const started = Promise.withResolvers<void>()
  let runs = 0
  const cached = defineCachedFunction(async () => (++runs === 1 ? 1 : gate.promise), {
    base: "gap-swr",
    maxAge: 3600,
    swr: true,
  })
  const old = Promise.withResolvers<number>()
  let value = 0
  const blocking = defineCachedFunction(
    async () => {
      if (++value === 1) {
        started.resolve()
        return old.promise
      }
      return value
    },
    { base: "gap-swr", maxAge: 3600, swr: false },
  )
  expect(await cached()).toBe(1)
  const first = blocking()
  await started.promise
  hub.drop()
  retries.shift()!()
  await pubsub.ready()
  expect(await cached()).toBe(1)
  expect(await blocking()).toBe(2)
  expect(runs).toBe(2)
  old.resolve(1)
  expect(await first).toBe(1)
  gate.resolve(2)
  await Bun.sleep(0)
  expect(await cached()).toBe(2)
  expect(await blocking()).toBe(2)
  expect(runs).toBe(2)
  expect(hub.published).toHaveLength(0)
})

test("a shared hit backfills the new memory generation without rewriting the shared tier", async () => {
  const local = mountStorage("gap-first", memoryDriver())
  const remote = namedDriver("redis", memoryDriver())
  const shared = mountStorage("gap-last", remote)
  const cached = defineCachedFunction(async () => ++runs, { base: ["gap-first", "gap-last"], maxAge: 3600, swr: false })
  let runs = 0
  const hub = new Hub()
  const retries: Array<() => void> = []
  const pubsub = start(hub, retries)
  await pubsub.ready()
  expect(await cached()).toBe(1)
  await local.clear()
  const [key] = await shared.getKeys()
  const raw = await shared.getItem(key!)
  hub.drop()
  retries.shift()!()
  await pubsub.ready()
  expect(await cached()).toBe(1)
  expect(await shared.getItem(key!)).toEqual(raw)
  await shared.clear()
  expect(await cached()).toBe(1)
  hub.drop()
  retries.shift()!()
  await pubsub.ready()
  expect(await cached()).toBe(2)
  expect(hub.published).toHaveLength(0)
})

test("promoting a memory entry back into a shared tier leaves its local generation behind", async () => {
  const shared = mountStorage("gap-shared-first", namedDriver("redis", memoryDriver()))
  mountStorage("gap-memory-last", memoryDriver())
  const cached = defineCachedFunction(async () => 1, {
    base: ["gap-shared-first", "gap-memory-last"],
    maxAge: 3600,
    swr: false,
  })
  const hub = new Hub()
  const retries: Array<() => void> = []
  const pubsub = start(hub, retries)
  await pubsub.ready()
  hub.drop()
  retries.shift()!()
  await pubsub.ready()
  expect(await cached()).toBe(1)
  const [key] = await shared.getKeys()
  const raw = await shared.getItem(key!)
  await shared.clear()
  expect(await cached()).toBe(1)
  expect(await shared.getItem(key!)).toEqual(raw)
})

test("a peer expires a stored custom key once across definitions, mounts and collection", async () => {
  mountStorage("cache", memoryDriver())
  const local = memoryDriver()
  const write = spyOn(local, "setItem")
  const list = spyOn(local, "getKeys")
  mountStorage("registry", local)
  mountStorage("registry-other", memoryDriver())
  mountStorage("registry-shared", namedDriver("redis", memoryDriver()))
  let value = 1
  const make = (base: string) =>
    defineCachedFunction(
      async function registry(_key: string) {
        return value
      },
      {
        base,
        integrity: "registry",
        maxAge: 3600,
        swr: false,
        tags: ["posts"],
        getKey: (key) => key.toLowerCase(),
        shouldBypassCache: (key) => key === "skip",
      },
    )
  for (let i = 0; i < 50; i++) expect(await make("registry")("A")).toBe(1)
  expect(await make("registry")("b")).toBe(1)
  expect(await make("registry-other")("a")).toBe(1)
  expect(await make("registry-shared")("a")).toBe(1)
  await Bun.sleep(0)
  Bun.gc(true)
  value = 2
  write.mockClear()
  const pubsub = start(new Hub())
  await pubsub.ready()
  const id = "functions:registry:" + (await sha256("registry")).slice(0, 16)
  await applyCacheInvalidation("expire", [id, ["a"], false])
  pubsub.close()
  expect(write).not.toHaveBeenCalled()
  expect(await make("registry")("a")).toBe(2)
  expect(await make("registry")("A")).toBe(2)
  expect(write).toHaveBeenCalledTimes(1)
  expect(await make("registry-other")("a")).toBe(2)
  expect(await make("registry-shared")("a")).toBe(1)
  expect(await make("registry")("b")).toBe(1)
  expect(list).not.toHaveBeenCalled()
  value = 3
  expect(await make("registry")("skip")).toBe(3)
  expect(write).toHaveBeenCalledTimes(1)
  await revalidateTag("posts")
  expect(await make("registry")("A")).toBe(3)
})

test("a peer expires all variants of just one handler key without listing storage", async () => {
  const local = memoryDriver()
  mountStorage("registry-handler", local)
  const list = spyOn(local, "getKeys")
  let value = 1
  const handler = cachedHandler(
    function cards() {
      return String(value)
    },
    {
      base: "registry-handler",
      varies: ["x-team"],
      maxAge: 3600,
      swr: false,
      integrity: "cards",
      getKey: (event) => event.url.pathname,
    },
  )
  const get = async (path: string, team: string) =>
    (
      await runHandler(handler, createEvent(new Request("http://localhost" + path, { headers: { "x-team": team } })))
    ).text()
  expect(await get("/one", "a")).toBe("1")
  expect(await get("/one", "b")).toBe("1")
  expect(await get("/two", "a")).toBe("1")
  value = 2
  const id = "handlers:cards:" + (await sha256("cards")).slice(0, 16)
  await applyCacheInvalidation("expire", [id, ["/one"], true])
  expect(await get("/one", "a")).toBe("2")
  expect(await get("/one", "b")).toBe("2")
  expect(await get("/two", "a")).toBe("1")
  expect(list).not.toHaveBeenCalled()
})

test("an older definition's in-flight fill cannot overwrite a peer refresh, including on a shared tier", async () => {
  mountStorage("registry-fast", memoryDriver())
  const shared = mountStorage("registry-slow", namedDriver("redis", memoryDriver()))
  const gate = Promise.withResolvers<number>()
  const started = Promise.withResolvers<void>()
  const make = (work: () => Promise<number>) =>
    defineCachedFunction(
      async function flight() {
        return work()
      },
      {
        base: ["registry-fast", "registry-slow"],
        maxAge: 3600,
        swr: false,
        integrity: "flight",
      },
    )
  const old = make(() => {
    started.resolve()
    return gate.promise
  })()
  await started.promise
  const id = "functions:flight:" + (await sha256("flight")).slice(0, 16)
  await applyCacheInvalidation("expire", [id, ["[]"], false])
  const fresh = make(async () => 2)
  expect(await fresh()).toBe(2)
  gate.resolve(1)
  expect(await old).toBe(1)
  const [key] = await fresh.resolveKeys()
  expect(await shared.getItem(key!)).toMatchObject({ value: 2 })
  expect(await shared.getItem(key!)).not.toHaveProperty("memoryGeneration")
  expect(await fresh()).toBe(2)
})

describe("remote expire during a cache operation", () => {
  const options = { maxAge: 60, swr: false, getKey: () => "k" }
  const expire = (key: string) => applyCacheInvalidation("expire", [key.slice(0, key.lastIndexOf(":")), ["k"], false])

  test("a shared read paused before backfill cannot populate an empty memory tier", async () => {
    const local = mountStorage("race-fast", memoryDriver())
    const values = new Map<string, Uint8Array>()
    const read = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    const shared = mountStorage(
      "race-slow",
      namedDriver("redis", {
        ...nullDriver(),
        async getItem(key) {
          const value = values.get(key)
          if (value) {
            read.resolve()
            await release.promise
          }
          return value
        },
        async setItem(key, value) {
          values.set(key, value)
        },
      }),
    )
    const get = defineCachedFunction(async (_event: ReturnType<typeof createEvent>) => 2, {
      ...options,
      base: ["race-fast", "race-slow"],
    })
    const waits: Promise<unknown>[] = []
    const event = createEvent(new Request("http://localhost/"), { waitUntil: (promise) => void waits.push(promise) })
    const [key] = await get.resolveKeys(event)
    const entry = { value: 1, mtime: Date.now() }
    await shared.setItem(key!, entry)
    const reading = get(event)
    await read.promise
    await shared.setItem(key!, { ...entry, expired: true })
    await expire(key!)
    release.resolve()
    expect(await reading).toBe(1)
    await Promise.all(waits)
    expect(await local.hasItem(key!)).toBe(false)
    expect(await get(event)).toBe(2)
  })

  test("a cold encrypted write keeps the expiration received before the sealed bytes land", async () => {
    const driver = memoryDriver()
    const write = driver.setItem.bind(driver)
    const writing = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    driver.setItem = async (...args) => {
      writing.resolve()
      await release.promise
      await write(...args)
    }
    const base = "race-encrypted"
    mountStorage(
      base,
      namedDriver(
        "memory",
        encryptedDriver(base, driver, ["x".repeat(32)], () => {}),
      ),
    )
    let calls = 0
    const get = defineCachedFunction(async () => ++calls, { ...options, base })
    const [key] = await get.resolveKeys()
    const first = get()
    await writing.promise
    await expire(key!)
    release.resolve()
    expect(await first).toBe(1)
    expect(await get()).toBe(2)
    expect(await get()).toBe(2)
  })

  test("a failed fill cannot rescue the value with staleIfError after expiration", async () => {
    const base = "race-rescue"
    const local = mountStorage(base, memoryDriver())
    const entered = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    const get = defineCachedFunction(
      async () => {
        entered.resolve()
        await release.promise
        throw new Error("refresh failed")
      },
      { ...options, base, staleIfError: 600 },
    )
    const [key] = await get.resolveKeys()
    await local.setItem(key!, { value: 1, mtime: Date.now() - 90_000 })
    const reading = get()
    await entered.promise
    await expire(key!)
    release.resolve()
    await expect(reading).rejects.toThrow("refresh failed")
  })
})
