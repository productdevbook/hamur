import { afterAll, describe, expect, spyOn, test } from "bun:test"
import { join } from "node:path"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { nameServerFunction, defineHandler } from "../runtime/function.ts"
import { createAppHandler } from "../runtime/handler.ts"
import type { ErrorContext } from "../server/error-context.ts"
import type { HamurServer } from "../server/plugin.ts"
import { after } from "../server/after.ts"
import type { HamurEvent } from "../server/event.ts"
import { holdBody } from "../server/handler.ts"
import { taint } from "../server/taint.ts"
import { getRequestIP, setHeader } from "../server/utils.ts"
import { createEventStream } from "../server/stream.ts"
import {
  publish,
  socketHandlers,
  type PlatformSocket,
  type SocketBinding,
  type WebSocketHooks,
  type WebSocketOptions,
  type WebSocketPeer,
} from "../server/websocket.ts"
import {
  bunRoutes,
  bunServe,
  entryExports,
  eventStreamTimeout,
  platformSteps,
  startCron,
  unpublishServer,
  type CronRuntime,
} from "./bun.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { rawRoutes, rootPlugins, socket } from "../../../../tests/utils/route.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const closed: { code: number; reason: string; id: string }[] = []
const errors: unknown[] = []
const streamClosed: string[] = []

const chat = socket({
  open(peer) {
    peer.send(`hello ${peer.params.room} ${peer.context.user}`)
  },
  message(peer, message) {
    if (message === "boom") throw new Error("boom")
    if (message === "bye") return peer.close(4000, "done")
    peer.send(typeof message === "string" ? `echo ${message}` : new Uint8Array([...message].reverse()))
  },
  close(peer, code, reason) {
    closed.push({ code, reason, id: peer.id })
  },
  error(_peer: WebSocketPeer, error) {
    errors.push(error)
  },
})

const bare = socket({
  message() {
    throw new Error("no error hook")
  },
})

const livePeers = new Set<WebSocketPeer>()
const slowRoom = socket({
  async open(peer) {
    await Bun.sleep(300)
    livePeers.add(peer)
  },
  close(peer) {
    livePeers.delete(peer)
  },
})

const room = socket({
  message(peer, message) {
    if (message === "join") return (peer.subscribe("room"), peer.send("joined"))
    if (message === "ping") return peer.send("pong")
    if (typeof message === "string" && message.startsWith("say "))
      peer.publish("room", `${peer.params.who}: ${message.slice(4)}`)
  },
})

const reported: Array<{ error: unknown; context: ErrorContext }> = []

const handler = createAppHandler({
  routes: [],
  serverRoot: rootPlugins([
    {
      name: "report",
      load: async () =>
        ({
          default: (server: HamurServer) =>
            void server.hooks.hook("error", (error, _event, context) => void reported.push({ error, context })),
        }) as never,
    },
  ]),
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
    { name: "ws-room", path: "/ws/:room", websocket: true, handler: async () => ({ default: chat }) },
    { name: "ws-slow", path: "/slow", websocket: true, handler: async () => ({ default: slowRoom }) },
    { name: "ws-bare", path: "/bare", websocket: true, handler: async () => ({ default: bare }) },
    { name: "ws-topics", path: "/topics/:who", websocket: true, handler: async () => ({ default: room }) },
    {
      name: "announce",
      path: "/announce",
      handler: async () => ({ default: async () => (await publish("room", { news: 1 }), "sent") }),
    },
    {
      name: "events",
      path: "/events",
      handler: async () => ({
        default: (event: Parameters<typeof createEventStream>[0]) => {
          const stream = createEventStream(event)
          let n = 0
          const timer = setInterval(() => stream.push({ n: ++n }), 5)
          event.request.signal.addEventListener("abort", () => {
            clearInterval(timer)
            streamClosed.push("aborted")
          })
          stream.push("first\nline")
          return stream.send()
        },
      }),
    },
  ]),
})

const server = Bun.serve({ port: 0, ...bunServe(handler, { maxPayloadLength: 1024 }) })
const base = `localhost:${server.port}`
afterAll(() => server.stop(true))

function connect(
  path: string,
  host = base,
): Promise<{ ws: WebSocket; messages: unknown[]; next(): Promise<unknown>; closed: Promise<CloseEvent> }> {
  const ws = new WebSocket(`ws://${host}${path}`)
  ws.binaryType = "arraybuffer"
  const messages: unknown[] = []
  const waiting: ((value: unknown) => void)[] = []
  ws.onmessage = (event) => {
    const resolve = waiting.shift()
    if (resolve) resolve(event.data)
    else messages.push(event.data)
  }
  const closedPromise = new Promise<CloseEvent>((resolve) => (ws.onclose = resolve))
  return new Promise((resolve, reject) => {
    ws.onopen = () =>
      resolve({
        ws,
        messages,
        next: () => (messages.length ? Promise.resolve(messages.shift()) : new Promise((r) => waiting.push(r))),
        closed: closedPromise,
      })
    ws.onerror = () => reject(new Error(`could not connect to ${path}`))
  })
}

function fakeSocket(hooks: WebSocketHooks): PlatformSocket {
  const data = {
    hooks,
    event: { request: new Request("http://localhost/"), params: {}, context: {} },
  } as unknown as SocketBinding
  return { data, send: () => 0, close: () => {} }
}

describe("WebSocket hook queue", () => {
  test("message and close wait for an async open, in the order they arrived", async () => {
    const log: string[] = []
    const socket = fakeSocket({
      async open() {
        log.push("open:start")
        await Bun.sleep(50)
        log.push("open")
      },
      message: () => void log.push("message"),
      close: () => void log.push("close"),
    })
    const events = socketHandlers()
    await Promise.all([events.open(socket), events.message(socket, "hi"), events.close(socket, 1000, "")])
    expect(log).toEqual(["open:start", "open", "message", "close"])
  })

  test("an open that rejects reaches error, then message and close still run", async () => {
    const log: string[] = []
    const socket = fakeSocket({
      async open() {
        await Bun.sleep(10)
        throw new Error("no")
      },
      message: () => void log.push("message"),
      close: () => void log.push("close"),
      error: (_peer, error) => void log.push(`error:${(error as Error).message}`),
    })
    const events = socketHandlers()
    await Promise.all([events.open(socket), events.message(socket, "hi"), events.close(socket, 1000, "")])
    expect(log).toEqual(["error:no", "message", "close"])
  })

  test("a slow open on one socket does not delay another socket", async () => {
    const log: string[] = []
    const slow = fakeSocket({
      async open() {
        await Bun.sleep(100)
        log.push("slow")
      },
    })
    const fast = fakeSocket({ open: () => void log.push("fast") })
    const events = socketHandlers()
    await Promise.all([events.open(slow), events.open(fast)])
    expect(log).toEqual(["fast", "slow"])
  })

  test("clients closing before a 300 ms open finishes leave no peer in the app's set", async () => {
    const clients = await Promise.all(Array.from({ length: 20 }, () => connect("/slow")))
    for (const client of clients) client.ws.close()
    await Promise.all(clients.map((client) => client.closed))
    await Bun.sleep(400)
    expect(livePeers.size).toBe(0)
  })
})

describe("WebSockets on Bun.serve", () => {
  test("open, message and close run with the route params and the middleware context", async () => {
    const client = await connect("/ws/lobby")
    expect(await client.next()).toBe("hello lobby ada")
    client.ws.send("hi")
    expect(await client.next()).toBe("echo hi")
    client.ws.send(new Uint8Array([1, 2, 3]))
    expect(new Uint8Array((await client.next()) as ArrayBuffer)).toEqual(new Uint8Array([3, 2, 1]))
    client.ws.send("bye")
    const event = await client.closed
    expect(event.code).toBe(4000)
    expect(event.reason).toBe("done")
    await Bun.sleep(10)
    expect(closed.at(-1)).toMatchObject({ code: 4000, reason: "done" })
  })

  test("a hook that throws reaches error and the socket stays open", async () => {
    const client = await connect("/ws/x")
    await client.next()
    client.ws.send("boom")
    client.ws.send("after")
    expect(await client.next()).toBe("echo after")
    expect(errors).toHaveLength(1)
    expect((errors[0] as Error).message).toBe("boom")
    client.ws.close()
    await client.closed
  })

  test("a hook error on a route without an error hook reaches the server error hook with phase websocket and handled false", async () => {
    reported.length = 0
    const client = await connect("/bare")
    client.ws.send("anything")
    while (!reported.length) await Bun.sleep(5)
    expect(reported).toHaveLength(1)
    expect((reported[0]!.error as Error).message).toBe("no error hook")
    expect(reported[0]!.context).toMatchObject({
      phase: "websocket",
      handled: false,
      route: "/bare",
      masked: { status: 500 },
    })
    expect(reported[0]!.context.requestId).toMatch(/^[0-9a-f-]{36}$/)
    client.ws.close()
    await client.closed
  })

  test("headers set by middleware go out with the upgrade response", async () => {
    const response = await fetch(`http://${base}/ws/x`, {
      headers: {
        upgrade: "websocket",
        connection: "Upgrade",
        "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
        "sec-websocket-version": "13",
      },
    })
    expect(response.status).toBe(101)
    expect(response.headers.get("x-from-middleware")).toBe("1")
  })

  test("a message above maxPayloadLength closes the socket", async () => {
    const client = await connect("/ws/x")
    await client.next()
    client.ws.send("x".repeat(2048))
    expect([1006, 1009]).toContain((await client.closed).code)
  })

  test("a plain GET gets 426, an in-process call 501", async () => {
    const plain = await fetch(`http://${base}/ws/x`)
    expect(plain.status).toBe(426)
    expect(plain.headers.get("upgrade")).toBe("websocket")
    const inProcess = await handler.fetch(new Request("http://localhost/ws/x", { headers: { upgrade: "websocket" } }))
    expect(inProcess.status).toBe(501)
  })
})

describe("WebSocket topics on Bun.serve", () => {
  test("of three clients, two in room: a peer's publish reaches the other subscriber only, and a route's publish reaches both", async () => {
    const [a, b, c] = await Promise.all([connect("/topics/a"), connect("/topics/b"), connect("/topics/c")])
    for (const client of [a, b]) {
      client.ws.send("join")
      expect(await client.next()).toBe("joined")
    }
    a.ws.send("say hi")
    expect(await b.next()).toBe("a: hi")
    const announced = await fetch(`http://${base}/announce`)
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
})

test("publish reaches a live embedded server without keeping it alive after stop", async () => {
  const { fetch } = entryExports(handler, { maxBodySize: 1024 })
  const { websocket } = bunServe(handler, { maxPayloadLength: 1024 })
  const start = () => {
    const host = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch, websocket })
    return { ref: new WeakRef(host), address: host.url.host }
  }
  const { ref, address } = start()
  try {
    const client = await connect("/topics/ada", address)
    client.ws.send("join")
    expect(await client.next()).toBe("joined")
    Bun.gc(true)
    expect(ref.deref()).toBeDefined()
    await publish("room", "hello")
    expect(await client.next()).toBe("hello")
    client.ws.close()
    await client.closed
  } finally {
    await ref.deref()?.stop(true)
  }
  for (let i = 0; i < 5 && ref.deref(); i++) {
    await Bun.sleep(0)
    Bun.gc(true)
  }
  expect(ref.deref()).toBeUndefined()
})

test("publish reaches the server a bunServe fetch saw until unpublishServer, which the preset's stop calls", async () => {
  const published: string[] = []
  const stub = {
    upgrade: () => false,
    requestIP: () => null,
    timeout: () => {},
    publish: (topic: string, data: string) => void published.push(`${topic} ${data}`),
  } as unknown as Bun.Server<SocketBinding>
  await bunServe({ fetch: async () => new Response("x") }, { maxPayloadLength: 1024 }).fetch(
    new Request("http://localhost/"),
    stub,
  )
  await publish("room", "before")
  unpublishServer(stub)
  await publish("room", "after")
  expect(published).toEqual(["room before"])
})

describe("WebSocket origin check", () => {
  const opened: string[] = []
  const seen: Array<[string | null, string]> = []
  const guarded = (options?: WebSocketOptions) =>
    socket({ open: (peer) => void opened.push(peer.request.url) }, options)
  const route = (path: string, handler: unknown) => ({
    name: path,
    path,
    websocket: true as const,
    handler: async () => ({ default: handler }),
  })
  const routes = rawRoutes([
    route("/default", guarded()),
    route("/list", guarded({ origin: ["https://a.example"] })),
    route("/any", guarded({ origin: "any" })),
    route(
      "/fn",
      guarded({
        origin: (origin, event) => {
          seen.push([origin, event.url.pathname])
          return origin === "https://fn.example" || origin === null
        },
      }),
    ),
  ])
  const adapter = { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry
  const serve = (server?: Parameters<typeof createAppHandler>[0]["server"], origin?: string) =>
    Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      ...bunServe(createAppHandler({ routes: [], adapter, rootId: "r", serverRoutes: routes, server, origin }), {
        maxPayloadLength: 1024,
      }),
    })
  const plain = serve()
  const allowing = serve({ originCheck: { allow: ["https://admin.example"] } })
  const proxied = serve({ trustProxy: true })
  const pinned = serve({ trustProxy: true }, "https://example.com")
  afterAll(() => {
    plain.stop(true)
    allowing.stop(true)
    proxied.stop(true)
    pinned.stop(true)
  })

  async function upgrade(
    server: ReturnType<typeof serve>,
    path: string,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const response = await fetch(`http://127.0.0.1:${server.port}${path}`, {
      headers: {
        upgrade: "websocket",
        connection: "Upgrade",
        "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
        "sec-websocket-version": "13",
        ...headers,
      },
    })
    await response.body?.cancel()
    return response
  }
  const status = async (
    server: ReturnType<typeof serve>,
    path: string,
    origin?: string,
    extra: Record<string, string> = {},
  ) => (await upgrade(server, path, { ...(origin === undefined ? {} : { origin }), ...extra })).status
  const settle = () => Bun.sleep(30)

  test("by default another origin gets 403 JSON before open; no Origin and the same origin upgrade", async () => {
    const before = opened.length
    const refused = await upgrade(plain, "/default", { origin: "https://evil.example" })
    expect(refused.status).toBe(403)
    expect(refused.headers.get("content-type")).toContain("application/json")
    const body = await (
      await fetch(`http://127.0.0.1:${plain.port}/default`, {
        headers: { upgrade: "websocket", origin: "https://evil.example" },
      })
    ).json()
    expect(body).toMatchObject({ status: 403, message: "WebSocket origin not allowed" })
    await settle()
    expect(opened.length).toBe(before)

    expect(await status(plain, "/default")).toBe(101)
    expect(await status(plain, "/default", `http://127.0.0.1:${plain.port}`)).toBe(101)
    expect(await status(plain, "/default", `https://127.0.0.1:${plain.port}`)).toBe(101)
    expect(await status(plain, "/default", "null")).toBe(403)
    expect(await status(plain, "/default", `http://127.0.0.1:${plain.port! + 1}`)).toBe(403)
    await settle()
    expect(opened.length).toBe(before + 3)
  })

  test("server.originCheck.allow adds origins to the default", async () => {
    expect(await status(allowing, "/default", "https://admin.example")).toBe(101)
    expect(await status(allowing, "/default", "https://other.example")).toBe(403)
    expect(await status(plain, "/default", "https://admin.example")).toBe(403)
  })

  test("an origin list passes exactly those origins and an absent Origin", async () => {
    expect(await status(plain, "/list", "https://a.example")).toBe(101)
    expect(await status(plain, "/list", "https://b.example")).toBe(403)
    expect(await status(plain, "/list", `http://127.0.0.1:${plain.port}`)).toBe(403)
    expect(await status(plain, "/list")).toBe(101)
  })

  test('"any" passes every origin', async () => {
    expect(await status(plain, "/any", "https://evil.example")).toBe(101)
    expect(await status(plain, "/any", "null")).toBe(101)
  })

  test("a function receives (origin, event) and decides", async () => {
    seen.length = 0
    expect(await status(plain, "/fn", "https://fn.example")).toBe(101)
    expect(await status(plain, "/fn", "https://evil.example")).toBe(403)
    expect(await status(plain, "/fn")).toBe(101)
    expect(seen).toEqual([
      ["https://fn.example", "/fn"],
      ["https://evil.example", "/fn"],
      [null, "/fn"],
    ])
  })

  test("with server.trustProxy the forwarded host is the host of the page", async () => {
    expect(await status(proxied, "/default", "https://app.test", { "x-forwarded-host": "app.test" })).toBe(101)
    expect(await status(proxied, "/default", "https://other.test", { "x-forwarded-host": "app.test" })).toBe(403)
    expect(await status(plain, "/default", "https://app.test", { "x-forwarded-host": "app.test" })).toBe(403)
  })

  test("with a public origin only that exact origin upgrades; another scheme, port or the request's own host gets 403", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      expect(await status(pinned, "/default", "https://example.com")).toBe(101)
      expect(await status(pinned, "/default", "http://example.com")).toBe(403)
      expect(await status(pinned, "/default", "https://example.com:8443")).toBe(403)
      expect(await status(pinned, "/default", "http://127.0.0.1:" + pinned.port)).toBe(403)
      expect(
        await status(pinned, "/default", "https://evil.test", {
          "x-forwarded-host": "evil.test",
          "x-forwarded-proto": "https",
        }),
      ).toBe(403)
    } finally {
      warn.mockRestore()
    }
  })

  test("a refused origin is logged once per process", async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      for (let i = 0; i < 3; i++) expect(await status(plain, "/default", "https://log-once.example")).toBe(403)
      expect(await status(plain, "/default", "https://log-twice.example")).toBe(403)
      const lines = warn.mock.calls.map((call) => String(call[0]))
      expect(lines.filter((line) => line.includes("https://log-once.example"))).toHaveLength(1)
      expect(lines.filter((line) => line.includes("https://log-twice.example"))).toHaveLength(1)
    } finally {
      warn.mockRestore()
    }
  })
})

describe("server-sent events on Bun.serve", () => {
  test("events stream to the client and a disconnect aborts the request", async () => {
    const controller = new AbortController()
    const response = await fetch(`http://${base}/events`, { signal: controller.signal })
    expect(response.headers.get("content-type")).toBe("text/event-stream; charset=utf-8")
    const reader = response.body!.getReader()
    const decoder = new TextDecoder()
    let text = ""
    while (!text.includes('data: {"n":2}')) text += decoder.decode((await reader.read()).value)
    expect(text.startsWith("data: first\ndata: line\n\n")).toBe(true)
    expect(text).toContain('data: {"n":1}\n\n')
    controller.abort()
    for (let i = 0; i < 50 && streamClosed.length === 0; i++) await Bun.sleep(10)
    expect(streamClosed).toEqual(["aborted"])
  })
})

describe("idle timeout", () => {
  test("an event stream turns the request's idle timeout off; other responses keep it", async () => {
    const calls: [Request, number][] = []
    const stub = {
      upgrade: () => false,
      requestIP: () => null,
      publish: () => 0,
      timeout: (request: Request, seconds: number) => void calls.push([request, seconds]),
    } as unknown as Bun.Server<SocketBinding>
    const reply = (type: string) => {
      const { answer } = createAppHandler({
        routes: [],
        adapter: { render: async () => ({ body: "" }) },
        rootId: "r",
        serverRoutes: rawRoutes([
          {
            name: "typed",
            path: "/typed",
            handler: async () => ({
              default: () => new Response("x", { headers: { "content-type": type } }),
            }),
          },
        ]),
        platformSteps: platformSteps({ compress: { threshold: 0, encodings: ["gzip"] } }),
      })
      return bunServe({ fetch: answer }, { maxPayloadLength: 1024 })
    }
    const asked = (headers: Record<string, string>) => new Request("http://localhost/typed", { headers })
    const sse = asked({ "accept-encoding": "gzip", "if-none-match": '"a-gzip"' })
    const stream = await reply("text/event-stream; charset=utf-8").fetch(sse, stub)
    expect(stream!.headers.get("content-encoding")).toBeNull()
    expect(calls).toHaveLength(1)
    expect(calls[0]![0]).toBe(sse)
    expect(calls[0]![1]).toBe(0)
    const page = await reply("text/html; charset=utf-8").fetch(asked({ "accept-encoding": "gzip" }), stub)
    expect(page!.headers.get("content-encoding")).toBe("gzip")
    expect(calls).toHaveLength(1)
    unpublishServer(stub)
  })

  test("an answer built from memory is sent whole, so its headers are not looked at", () => {
    const asked = new Request("http://localhost/")
    const quiet: Request[] = []
    const context = {
      request: asked,
      input: asked,
      native: asked,
      platform: { disableTimeout: (request: Request) => void quiet.push(request) },
    }
    const stream = () => new Response("data: x\n\n", { headers: { "content-type": "text/event-stream" } })
    const held = holdBody(stream(), "data: x\n\n")
    Object.defineProperty(held, "headers", { get: () => expect.unreachable("read headers") })
    expect(eventStreamTimeout.run(context, held)).toBe(held)
    expect(quiet).toEqual([])
    void eventStreamTimeout.run(context, stream())
    expect(quiet).toEqual([asked])
  })
})

describe("the platform object of a server", () => {
  const stubServer = (over: Record<string, unknown> = {}) =>
    ({
      upgrade: () => false,
      requestIP: () => null,
      timeout: () => {},
      publish: () => 0,
      ...over,
    }) as unknown as Bun.Server<SocketBinding>

  test("a literal skips address lookup only on the exact GET and while no hook needs the event", async () => {
    let calls = 0
    const server = stubServer({
      requestIP: () => {
        calls++
        return null
      },
    })
    const app = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      platformSteps: platformSteps({ compress: { threshold: 1024, encodings: ["gzip"] } }),
      serverRoutes: [
        {
          name: "value",
          path: "/value",
          method: "GET",
          fn: {
            id: "0123456789abcdef",
            name: "value",
            file: "server/value.ts",
            export: "value",
            raw: false,
            literal: true,
          },
          handler: async () => {
            const fn = defineHandler({ method: "GET", route: "/value", handler: () => ({ item: 1 }) })
            nameServerFunction(fn, { id: "0123456789abcdef", label: "value", url: "/value", literal: true })
            return { default: fn }
          },
        },
      ],
    })
    const fallback = bunServe({ fetch: app.answer }, { maxPayloadLength: 1024 }).fetch
    const fetch = bunRoutes(app, { maxBodySize: 1024 }, fallback)["/value"]
    if (typeof fetch !== "function") throw new Error("Missing native route")
    const ask = async (method = "GET", query = "") =>
      (await fetch(new Request("http://localhost/value" + query, { method }), server))!
    try {
      expect(await (await ask()).text()).toBe('{"item":1}')
      expect(await (await ask()).text()).toBe('{"item":1}')
      expect(calls).toBe(1)
      expect(await (await ask("HEAD")).text()).toBe("")
      expect(await (await ask("GET", "?q=1")).text()).toBe('{"item":1}')
      expect(calls).toBe(3)
      app.hooks.hook("request", (event) => {
        setHeader(event, "x-test", "hook")
      })
      expect((await ask()).headers.get("x-test")).toBe("hook")
      expect(calls).toBe(4)
    } finally {
      unpublishServer(server)
      await app.close()
    }
  })
  test("a warmed JSON literal still negotiates compression and checks newly private strings", async () => {
    const server = stubServer()
    const app = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      platformSteps: platformSteps({ compress: { threshold: 24, encodings: ["gzip"] } }),
      serverRoutes: [
        {
          name: "value",
          path: "/value",
          method: "GET",
          fn: {
            id: "0123456789abcdef",
            name: "value",
            file: "server/value.ts",
            export: "value",
            raw: false,
            literal: true,
          },
          handler: async () => {
            const fn = defineHandler({ method: "GET", route: "/value", handler: () => ({ key: "şşşşşşşşş" }) })
            nameServerFunction(fn, { id: "0123456789abcdef", label: "value", url: "/value", literal: true })
            return { default: fn }
          },
        },
      ],
      writeLine: () => {},
    })
    const fallback = bunServe({ fetch: app.answer }, { maxPayloadLength: 1024 }).fetch
    const fetch = bunRoutes(app, { maxBodySize: 1024 }, fallback)["/value"]
    if (typeof fetch !== "function") throw new Error("Missing native route")
    const ask = async (encoding: string) =>
      (await fetch(new Request("http://localhost/value", { headers: { "accept-encoding": encoding } }), server))!
    try {
      expect(await (await ask("identity")).text()).toBe('{"key":"şşşşşşşşş"}')
      const compressed = await ask("gzip")
      expect(compressed.headers.get("content-encoding")).toBe("gzip")
      expect(new TextDecoder().decode(Bun.gunzipSync(new Uint8Array(await compressed.arrayBuffer())))).toBe(
        '{"key":"şşşşşşşşş"}',
      )
      taint("şşşşşşşşş", "private literal")
      const refused = await ask("identity")
      expect(refused.status).toBe(500)
      expect(await refused.text()).not.toContain("şşşşşşşşş")
    } finally {
      unpublishServer(server)
      await app.close()
    }
  })

  test("every request of a server gets the same methods, and an answer that is ready comes back without a promise", () => {
    const seen: unknown[] = []
    const answer = new Response("ready")
    const { fetch } = bunServe(
      { fetch: (_request, platform) => (seen.push(platform!.upgrade), answer) },
      { maxPayloadLength: 1024 },
    )
    const [first, second] = [stubServer(), stubServer()]
    for (const server of [first, first, second]) expect(fetch(new Request("http://localhost/"), server)).toBe(answer)
    expect(seen[0]).toBe(seen[1])
    expect(seen[0]).not.toBe(seen[2])
    unpublishServer(first)
    unpublishServer(second)
  })

  test("a request that became a socket has no answer, whatever its status; one whose upgrade failed has", async () => {
    const take = async (upgraded: boolean) => {
      const server = stubServer({ upgrade: () => upgraded })
      const answer = await bunServe(
        {
          fetch: async (request, platform) => (
            platform!.upgrade!({}, new Headers(), request),
            new Response("x", { status: 200 })
          ),
        },
        { maxPayloadLength: 1024 },
      ).fetch(new Request("http://localhost/"), server)
      unpublishServer(server)
      return answer?.status
    }
    expect([await take(true), await take(false)]).toEqual([undefined, 200])
  })

  test("a header nobody read before the answer was sent is there for after(), with server.compress on or off", async () => {
    for (const compress of [undefined, { threshold: 1024, encodings: ["gzip" as const] }]) {
      const read: (string | null)[] = []
      const { answer } = createAppHandler({
        routes: [],
        adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
        rootId: "r",
        platformSteps: platformSteps({ compress }),
        serverRoutes: [
          {
            name: "late",
            path: "/late",
            method: "GET",
            fn: { id: "0123456789abcdef", name: "late", file: "server/late.ts", export: "late", raw: false },
            handler: async () => ({
              default: defineHandler({
                method: "GET",
                route: "/late",
                handler: (_input: unknown, { event }) => {
                  after(event, () => void read.push(event.request.headers.get("x-late")))
                  return { ok: true }
                },
              }),
            }),
          },
        ],
      })
      const late = Bun.serve({ port: 0, ...bunServe({ fetch: answer }, { maxPayloadLength: 1024 }) })
      try {
        for (const value of ["a", "b"]) {
          expect(await (await fetch(new URL("/late", late.url), { headers: { "x-late": value } })).json()).toEqual({
            ok: true,
          })
          for (let i = 0; i < 100 && read.at(-1) !== value; i++) await Bun.sleep(5)
        }
        expect(read).toEqual(["a", "b"])
      } finally {
        await late.stop(true)
      }
    }
  })

  test("a client gone while the request hook awaits keeps its address, for the rate limit and for after()", async () => {
    let gone = false
    const server = stubServer({ requestIP: () => (gone ? null : { address: "203.0.113.7" }) })
    const read: Array<string | undefined> = []
    let done!: () => void
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) },
      rootId: "r",
      routeRules: { "/later": { rateLimit: { limit: 1, window: 3600 } } },
      serverRoutes: rawRoutes([
        {
          name: "later",
          path: "/later",
          handler: async () => ({
            default: (event: HamurEvent) => (after(event, () => (read.push(getRequestIP(event)), done())), "ok"),
          }),
        },
      ]),
    })
    handler.hooks.hook("request", async () => {
      await Bun.sleep(1)
      gone = true
    })
    const { fetch } = bunServe({ fetch: handler.answer }, { maxPayloadLength: 1024 })
    const status = async () => (await fetch(new Request("http://localhost/later"), server))!.status
    const ran = new Promise<void>((resolve) => (done = resolve))
    expect(await status()).toBe(200)
    await ran
    expect(read).toEqual(["203.0.113.7"])
    gone = false
    expect(await status()).toBe(429)
    unpublishServer(server)
    await handler.close()
  })
})

test("startCron gives each schedule one Bun.cron in UTC, unref'd; scheduledTime is the minute it fires in, also when the last run settled a hair before a boundary, else the planned time", async () => {
  const at = (h: number, m: number, s = 0, ms = 0) => Date.UTC(2026, 10, 2, h, m, s, ms)
  const iso = (time: number) => new Date(time).toISOString()
  let now = at(10, 0, 30)
  const jobs: Array<{ schedule: string; fire: () => unknown; tz: string; unref: boolean; stopped: boolean }> = []
  const runs: Array<[string, string[], string]> = []
  let settle = () => {}
  const runtime: CronRuntime = {
    cron(schedule, fire, { tz }) {
      const job = { schedule, fire, tz, unref: false, stopped: false }
      jobs.push(job)
      return { stop: () => void (job.stopped = true), unref: () => void (job.unref = true) }
    },
    now: () => now,
    run: (cron, tasks, time) => (
      runs.push([cron, [...tasks], iso(time)]),
      new Promise<void>((resolve) => (settle = resolve))
    ),
  }
  const stop = startCron(
    [
      { cron: "@hourly", schedule: "0 * * * *", tasks: ["a", "b"] },
      { cron: "*/15 * * * *", schedule: "*/15 * * * *", tasks: ["c"] },
    ],
    runtime,
  )
  expect(jobs.map(({ schedule, tz, unref }) => [schedule, tz, unref])).toEqual([
    ["0 * * * *", "UTC", true],
    ["*/15 * * * *", "UTC", true],
  ])
  const quarter = jobs[1]!
  now = at(10, 15, 0, 4)
  let done = quarter.fire() as Promise<void>
  expect(runs.at(-1)).toEqual(["*/15 * * * *", ["c"], iso(at(10, 15))])
  now = at(10, 29, 59, 999)
  settle()
  await done
  now = at(10, 45, 0, 5)
  done = quarter.fire() as Promise<void>
  expect(runs.at(-1)![2]).toBe(iso(at(10, 45)))
  now = at(10, 59, 10)
  settle()
  await done
  now = at(11, 1, 30)
  done = quarter.fire() as Promise<void>
  expect(runs.at(-1)![2]).toBe(iso(at(11, 0)))
  settle()
  await done
  stop()
  expect(jobs.map(({ stopped }) => stopped)).toEqual([true, true])
})

describe("early hints on the bun preset", () => {
  const page = (server?: { earlyHints?: boolean }) =>
    Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      ...bunServe(
        createAppHandler({
          routes: [{ name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }],
          adapter: { render: async () => ({ body: "page" }) } as unknown as AdapterServerEntry,
          rootId: "r",
          server,
          manifest: { entry: "/_hamur/entry.js", css: ["/_hamur/app.css"], routes: { index: { js: [], css: [] } } },
        }),
        { maxPayloadLength: 1024 },
      ),
    })

  test("the answer carries the Link header and no 103 is possible", async () => {
    const server = page({ earlyHints: true })
    try {
      const response = await fetch(`http://127.0.0.1:${server.port}/`, { headers: { accept: "text/html" } })
      expect(response.headers.get("link")).toBe("</_hamur/app.css>; rel=preload; as=style")
    } finally {
      server.stop(true)
    }
  })

  test("with the default the answer has no Link header", async () => {
    const server = page()
    try {
      const response = await fetch(`http://127.0.0.1:${server.port}/`, { headers: { accept: "text/html" } })
      expect(response.headers.get("link")).toBeNull()
    } finally {
      server.stop(true)
    }
  })
})

/** The `__hamurServeOptions` line of the server entry, which a debug build writes under `.hamur/virtual`. */
async function serveOptions(root: string): Promise<string> {
  const dir = join(root, ".hamur/virtual")
  for await (const name of new Bun.Glob("**/*").scan({ cwd: dir })) {
    const text = await Bun.file(join(dir, name)).text()
    const line = text.split("\n").find((candidate) => candidate.includes("const __hamurServeOptions"))
    if (line) return line
  }
  throw new Error("no server entry under .hamur/virtual")
}

describe("the entry options of server.http2 and server.http3", () => {
  const made: FakeApp[] = []
  afterAll(async () => void (await Promise.all(made.map((app) => app.cleanup()))))

  async function options(preset: string, server: string): Promise<string> {
    const app = await createApp(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", server: ${server} }));`,
    )
    made.push(app)
    await build(await createContext({ rootDir: app.root, debug: true }))
    return serveOptions(app.root)
  }

  test("the bun entry carries each flag that is true and nothing that is false or unset", async () => {
    const both = await options("bun", "{ http2: true, http3: true, https: { key: 'k', cert: 'c' } }")
    expect(both).toContain("http2: true")
    expect(both).toContain("http3: true")
    const one = await options("bun", "{ http2: true }")
    expect(one).toContain("http2: true")
    expect(one).not.toContain("http3")
    const off = await options("bun", "{ http2: false, http3: false }")
    expect(off).not.toContain("http2")
    expect(off).not.toContain("http3")
  }, 60_000)

  test("the node entry never carries them", async () => {
    const line = await options("node", "{ http2: true, http3: true }")
    expect(line).not.toContain("http2")
    expect(line).not.toContain("http3")
  }, 60_000)
})
