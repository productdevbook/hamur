import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createApp, serveOutput } from "../../../../tests/utils/app.ts"
import { createContext } from "../build/context.ts"
import { build } from "../build/build.ts"
import { join } from "node:path"

const encoder = new TextEncoder()
const decoder = new TextDecoder()
const bulk = (text: string) => `$${encoder.encode(text).length}\r\n${text}\r\n`

/** The whole RESP arrays at the start of `bytes`, and the bytes after them. */
function readCommands(bytes: Uint8Array): { commands: string[][]; rest: Uint8Array } {
  const commands: string[][] = []
  let at = 0
  const line = (from: number) => {
    for (let i = from; i < bytes.length - 1; i++)
      if (bytes[i] === 13 && bytes[i + 1] === 10) return { text: decoder.decode(bytes.subarray(from, i)), next: i + 2 }
    return undefined
  }
  while (at < bytes.length) {
    const head = line(at)
    if (!head) break
    const count = Number(head.text.slice(1))
    let cursor = head.next
    const args: string[] = []
    for (let i = 0; i < count; i++) {
      const size = line(cursor)
      if (!size) break
      const length = Number(size.text.slice(1))
      if (size.next + length + 2 > bytes.length) break
      args.push(decoder.decode(bytes.subarray(size.next, size.next + length)))
      cursor = size.next + length + 2
    }
    if (args.length < count) break
    commands.push(args)
    at = cursor
  }
  return { commands, rest: bytes.slice(at) }
}

type Client = { buffer: Uint8Array; channels: Set<string> }

/** A RESP3 server in the test (no redis binary): HELLO, SUBSCRIBE, UNSUBSCRIBE and PUBLISH. With `refuse`, every HELLO fails and the connection ends. */
function respServer() {
  const sockets = new Map<Bun.Socket<Client>, Client>()
  const waiters: Array<() => void> = []
  const changed = () => {
    for (const wake of waiters.splice(0)) wake()
  }
  const state = { refused: 0, refuse: false }
  const listener = Bun.listen<Client>({
    hostname: "127.0.0.1",
    port: 0,
    socket: {
      open(socket) {
        socket.data = { buffer: new Uint8Array(), channels: new Set() }
        sockets.set(socket, socket.data)
      },
      close(socket) {
        sockets.delete(socket)
        changed()
      },
      data(socket, chunk) {
        const joined = new Uint8Array(socket.data.buffer.length + chunk.length)
        joined.set(socket.data.buffer)
        joined.set(chunk, socket.data.buffer.length)
        const { commands, rest } = readCommands(joined)
        socket.data.buffer = rest
        for (const [name, ...args] of commands) {
          const command = name!.toUpperCase()
          if (command === "HELLO" && state.refuse) {
            state.refused++
            socket.write("-ERR loading\r\n")
            socket.end()
            changed()
            return
          }
          if (command === "HELLO") socket.write("%1\r\n+server\r\n+redis\r\n")
          else if (command === "SUBSCRIBE") {
            for (const channel of args) {
              socket.data.channels.add(channel)
              socket.write(`>3\r\n${bulk("subscribe")}${bulk(channel)}:${socket.data.channels.size}\r\n`)
            }
          } else if (command === "UNSUBSCRIBE") {
            for (const channel of args) {
              socket.data.channels.delete(channel)
              socket.write(`>3\r\n${bulk("unsubscribe")}${bulk(channel)}:${socket.data.channels.size}\r\n`)
            }
          } else if (command === "PUBLISH") {
            const [channel, message] = args as [string, string]
            const targets = [...sockets].filter(([, client]) => client.channels.has(channel))
            socket.write(`:${targets.length}\r\n`)
            for (const [target] of targets) target.write(`>3\r\n${bulk("message")}${bulk(channel)}${bulk(message)}`)
          } else socket.write("+OK\r\n")
        }
        changed()
      },
    },
  })
  return {
    url: `redis://127.0.0.1:${listener.port}`,
    state,
    subscribers: (channel: string) => [...sockets.values()].filter((client) => client.channels.has(channel)).length,
    /** Resolves once `check` holds, checked after every command and close. */
    async until(check: () => boolean): Promise<void> {
      while (!check()) await new Promise<void>((resolve) => waiters.push(resolve))
    },
    dropAll(): void {
      for (const socket of sockets.keys()) socket.end()
    },
    stop: () => listener.stop(true),
  }
}

const SRC = join(import.meta.dir, "..")
const script = `
import { createAppHandler } from ${JSON.stringify(join(SRC, "runtime/handler.ts"))};
import { bunRedis } from ${JSON.stringify(join(SRC, "presets/bun-pubsub.ts"))};
import { bunServe } from ${JSON.stringify(join(SRC, "presets/bun-sockets.ts"))};
import { startPubsub } from ${JSON.stringify(join(SRC, "server/pubsub.ts"))};
import { defineCachedFunction, revalidateTag } from ${JSON.stringify(join(SRC, "server/cache.ts"))};
import { publish } from ${JSON.stringify(join(SRC, "server/websocket.ts"))};
import { rawRoutes, socket } from ${JSON.stringify(join(SRC, "../../../tests/utils/route.ts"))};
let runs = 0;
const value = defineCachedFunction(async function value() { return process.env.INSTANCE + ++runs; }, { maxAge: 3600, swr: false, tags: ["t"] });
const topic = (event) => event.url.searchParams.get("t");
const room = socket({ open(peer) { peer.subscribe(new URL(peer.request.url).searchParams.get("t")); peer.send("joined"); } });
const handler = createAppHandler({
  routes: [],
  adapter: { render: async () => ({ body: "" }) },
  rootId: "r",
  serverRoutes: rawRoutes([
    { name: "room", path: "/room", websocket: true, handler: async () => ({ default: room }) },
    { name: "say", path: "/say", handler: async () => ({ default: async (event) => (await publish(topic(event), event.url.searchParams.get("m")), "sent") }) },
    { name: "value", path: "/value", handler: async () => ({ default: () => value() }) },
    { name: "revalidate", path: "/revalidate", handler: async () => ({ default: async (event) => (await revalidateTag("t"), await publish(topic(event), "revalidated"), "ok") }) },
    { name: "expire", path: "/expire", handler: async () => ({ default: async (event) => (await value.expire(), await publish(topic(event), "expired"), "ok") }) },
    { name: "ready", path: "/ready", handler: async () => ({ default: async () => (await pubsub.ready(), "ready") }) },
  ]),
});
const pubsub = startPubsub({ url: process.env.REDIS_URL, channelPrefix: "test:", connect: bunRedis });
await pubsub.ready();
const server = Bun.serve({ port: 0, hostname: "127.0.0.1", ...bunServe(handler, { maxPayloadLength: 1024 }) });
console.log("PORT " + server.port);
`

/** One instance: its own process, server and pub/sub id. */
async function instance(name: string, url: string) {
  const child = Bun.spawn([process.execPath, "-e", script], {
    env: { ...process.env, REDIS_URL: url, INSTANCE: name },
    stdout: "pipe",
    stderr: "pipe",
  })
  const lines: string[] = []
  const waiters: Array<() => void> = []
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const text = new TextDecoder()
    let pending = ""
    for await (const chunk of stream) {
      pending += text.decode(chunk, { stream: true })
      const parts = pending.split("\n")
      pending = parts.pop()!
      lines.push(...parts)
      for (const wake of waiters.splice(0)) wake()
    }
  }
  void read(child.stdout)
  void read(child.stderr)
  const until = async (check: () => boolean) => {
    while (!check()) await new Promise<void>((resolve) => waiters.push(resolve))
  }
  await until(() => lines.some((line) => line.startsWith("PORT ")) || child.exitCode !== null)
  const port = lines.find((line) => line.startsWith("PORT "))?.slice(5)
  if (!port) throw new Error(`instance ${name} did not start:\n${lines.join("\n")}`)
  const origin = `http://127.0.0.1:${port}`
  const sockets: WebSocket[] = []
  return {
    child,
    lines,
    sockets,
    get: async (path: string) => (await fetch(`${origin}${path}`)).text(),
    /** A socket subscribed to `topic`, once it said it joined. */
    async join(topic: string): Promise<{ ws: WebSocket; next(): Promise<unknown> }> {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/room?t=${topic}`)
      const messages: unknown[] = []
      const waiting: Array<(value: unknown) => void> = []
      ws.onmessage = (event) => {
        const resolve = waiting.shift()
        if (resolve) resolve(event.data)
        else messages.push(event.data)
      }
      const next = () =>
        messages.length ? Promise.resolve(messages.shift()) : new Promise<unknown>((r) => waiting.push(r))
      await new Promise<void>((resolve, reject) => {
        ws.onopen = () => resolve()
        ws.onerror = () => reject(new Error(`could not connect to instance ${name}`))
      })
      sockets.push(ws)
      expect(await next()).toBe("joined")
      return { ws, next }
    },
  }
}

describe("server.pubsub between two Bun.serve instances through Bun.redis", () => {
  const resp = respServer()
  let a: Awaited<ReturnType<typeof instance>>
  let b: Awaited<ReturnType<typeof instance>>

  /** A socket on A and one on B, both subscribed to `topic`, which no other test uses; resolves once Redis has both subscriptions. */
  async function sockets(topic: string) {
    const [socketA, socketB] = await Promise.all([a.join(topic), b.join(topic)])
    await resp.until(() => resp.subscribers(`test:ws:${topic}`) === 2)
    return { socketA, socketB }
  }

  beforeAll(async () => {
    ;[a, b] = await Promise.all([instance("A", resp.url), instance("B", resp.url)])
  })

  afterAll(async () => {
    for (const one of [a, b]) for (const ws of one?.sockets ?? []) ws.close()
    for (const one of [a, b]) {
      if (!one) continue
      one.child.kill()
      await one.child.exited
    }
    resp.stop()
  })

  test("a socket on B receives a publish made on A exactly once, and A's own socket too", async () => {
    const { socketA, socketB } = await sockets("once")
    expect(await a.get("/say?t=once&m=one")).toBe("sent")
    expect(await a.get("/say?t=once&m=two")).toBe("sent")
    expect([await socketA.next(), await socketA.next()]).toEqual(["one", "two"])
    expect([await socketB.next(), await socketB.next()]).toEqual(["one", "two"])
  })

  test("a revalidateTag and an expire on A clear B's memory entry", async () => {
    const { socketA, socketB } = await sockets("cache")
    expect(await b.get("/value")).toBe("B1")
    expect(await b.get("/value")).toBe("B1")
    expect(await a.get("/revalidate?t=cache")).toBe("ok")
    expect(await socketB.next()).toBe("revalidated")
    expect(await b.get("/value")).toBe("B2")
    expect(await b.get("/value")).toBe("B2")
    expect(await a.get("/expire?t=cache")).toBe("ok")
    expect(await socketB.next()).toBe("expired")
    expect(await b.get("/value")).toBe("B3")
    expect([await socketA.next(), await socketA.next()]).toEqual(["revalidated", "expired"])
  })

  test("a lost connection is retried until Redis is back, with one warning per instance for the outage", async () => {
    const { socketA, socketB } = await sockets("outage")
    resp.state.refuse = true
    resp.dropAll()
    await resp.until(() => resp.state.refused >= 8)
    resp.state.refuse = false
    expect(await Promise.all([a.get("/ready"), b.get("/ready")])).toEqual(["ready", "ready"])
    expect(resp.subscribers("test:ws:outage")).toBe(2)
    expect(await a.get("/say?t=outage&m=three")).toBe("sent")
    expect(await socketB.next()).toBe("three")
    expect(await socketA.next()).toBe("three")
    for (const one of [a, b]) {
      const warned = one.lines.filter((line) => line.includes("server.pubsub lost"))
      expect(warned).toHaveLength(1)
      expect(warned[0]).toContain(`server.pubsub lost ${resp.url}; retrying`)
    }
  })
})

test("the Bun entry starts the remote relay even without socket routes", async () => {
  const resp = respServer()
  const app = await createApp({ "GET /": 'export default () => "ok";' })
  try {
    const hamur = await createContext({
      rootDir: app.root,
      overrides: { server: { pubsub: { driver: "redis", channelPrefix: "relay:" } } },
    })
    expect(await hamur.vfs.source("#hamur/server-entry", "server")).toContain("startRelay(")
    await build(hamur)
    const served = await serveOutput(app.root, "bun", { REDIS_URL: resp.url })
    try {
      await resp.until(() => resp.subscribers("relay:cache:invalidate") === 1)
    } finally {
      await served.stop()
    }
  } finally {
    resp.stop()
    await app.cleanup()
  }
}, 30000)
