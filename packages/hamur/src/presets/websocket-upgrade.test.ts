import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import type { Server } from "node:http"
import { freePort } from "../../../../tests/utils/app.ts"
import { rawRoutes, socket } from "../../../../tests/utils/route.ts"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { createError } from "../app/error.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { setCookie } from "../server/cookie.ts"
import { bunServe } from "./bun-sockets.ts"
import { listenNode, nodeListener, nodeUpgradeListener } from "./node.ts"
import { nodeWebSockets } from "./node-ws.ts"

interface ServerClose {
  code: number
  readyState: number
}

/** The routes with their own close waiters, keyed by the id each test picks. */
function upgradeApp() {
  const closes = new Map<string, (close: ServerClose) => void>()
  const closeOf = (id: string) => new Promise<ServerClose>((resolve) => closes.set(id, resolve))
  const opened: string[] = []
  const onClose = (peer: { params: Record<string, string | string[]>; readyState: number }, code: number) =>
    closes.get(String(peer.params.id))?.({ code, readyState: peer.readyState })
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "ws-proto",
        path: "/proto/:id",
        websocket: true,
        handler: async () => ({
          default: socket({
            upgrade: (event) => {
              setCookie(event, "seen", "1")
              return { protocol: "graphql-transport-ws", headers: { "x-upgraded": "1" }, context: { via: "upgrade" } }
            },
            open: (peer) => peer.send(`${peer.context.via} ${peer.readyState} ${peer.remoteAddress}`),
          }),
        }),
      },
      {
        name: "ws-plain",
        path: "/plain/:id",
        websocket: true,
        handler: async () => ({ default: socket({ upgrade: () => {} }) }),
      },
      {
        name: "ws-deny",
        path: "/deny/:id",
        websocket: true,
        handler: async () => ({
          default: socket({
            upgrade: () => {
              throw createError({ status: 401 })
            },
            open: (peer) => void opened.push(String(peer.params.id)),
          }),
        }),
      },
      {
        name: "ws-peers",
        path: "/peers/:id",
        websocket: true,
        handler: async () => ({
          default: socket({
            message: (peer, message) => (message === "count" ? peer.send(String(peer.peers.size)) : peer.terminate()),
            close: (peer, code) => onClose(peer, code),
          }),
        }),
      },
    ]),
  })
  return { handler, closeOf, opened }
}

function connect(url: string, protocols?: string[]) {
  const ws = new WebSocket(url, protocols)
  const messages: string[] = []
  const waiting: Array<(message: string) => void> = []
  ws.onmessage = ({ data }) => {
    const waiter = waiting.shift()
    if (waiter) waiter(String(data))
    else messages.push(String(data))
  }
  const closed = new Promise<CloseEvent>((resolve) => (ws.onclose = resolve))
  const opened = new Promise<void>((resolve, reject) => {
    ws.onopen = () => resolve()
    ws.onerror = () => reject(new Error(`no socket on ${url}`))
  })
  const next = () =>
    messages.length ? Promise.resolve(messages.shift()!) : new Promise<string>((resolve) => waiting.push(resolve))
  return { ws, opened, closed, next }
}

const HANDSHAKE = {
  connection: "Upgrade",
  upgrade: "websocket",
  "sec-websocket-version": "13",
  "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
}

interface Served {
  origin: string
  app: ReturnType<typeof upgradeApp>
}

const presets: Array<[string, () => Promise<Served & { stop(): Promise<void> }>]> = [
  [
    "bun",
    async () => {
      const app = upgradeApp()
      const server = Bun.serve({ port: 0, hostname: "127.0.0.1", ...bunServe(app.handler, { maxPayloadLength: 1024 }) })
      return {
        origin: `127.0.0.1:${server.port}`,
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
      const app = upgradeApp()
      const sockets = nodeWebSockets({ maxPayload: 1024 })
      const port = freePort()
      const server: Server = listenNode(nodeListener(app.handler), { PORT: String(port), HOST: "127.0.0.1" })
      server.on("upgrade", nodeUpgradeListener(app.handler, sockets))
      await new Promise((resolve) => server.once("listening", resolve))
      return {
        origin: `127.0.0.1:${port}`,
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
  describe(`the upgrade hook and the peer fields on the ${preset} preset`, () => {
    let served: Served & { stop(): Promise<void> }
    beforeAll(async () => {
      served = await start()
    })
    afterAll(() => served.stop())

    const url = (path: string) => `ws://${served.origin}${path}`

    test('protocol: "graphql-transport-ws" is echoed in the 101, with the hook\'s headers; context, readyState and remoteAddress reach the peer', async () => {
      const client = connect(url("/proto/a"), ["chat.v1", "graphql-transport-ws"])
      await client.opened
      expect(client.ws.protocol).toBe("graphql-transport-ws")
      expect(await client.next()).toMatch(/^upgrade 1 (::ffff:)?127\.0\.0\.1$/)
      client.ws.close(1000)
      await client.closed
      const answer = await fetch(`http://${served.origin}/proto/b`, {
        headers: { ...HANDSHAKE, "sec-websocket-protocol": "graphql-transport-ws" },
      })
      expect([answer.status, answer.headers.get("x-upgraded"), answer.headers.get("sec-websocket-protocol")]).toEqual([
        101,
        "1",
        "graphql-transport-ws",
      ])
      expect(answer.headers.getSetCookie().some((cookie) => cookie.startsWith("seen=1"))).toBe(true)
    })

    test(
      preset === "bun"
        ? "offered a, b and none chosen: Bun answers with the client's offer"
        : "offered a, b and none chosen: the 101 has no Sec-WebSocket-Protocol",
      async () => {
        const answer = await fetch(`http://${served.origin}/plain/a`, {
          headers: { ...HANDSHAKE, "sec-websocket-protocol": "a, b" },
        })
        expect(answer.status).toBe(101)
        // Bun (uWS) sets the header itself when the hook chose none.
        if (preset === "bun") expect(["a", "a, b"]).toContain(answer.headers.get("sec-websocket-protocol")!)
        else expect(answer.headers.has("sec-websocket-protocol")).toBe(false)
      },
    )

    test("a protocol the client did not offer answers 500 and logs the protocol", async () => {
      const error = spyOn(console, "error").mockImplementation(() => {})
      try {
        const answer = await fetch(`http://${served.origin}/proto/c`, { headers: HANDSHAKE })
        expect(answer.status).toBe(500)
        expect(error.mock.calls.flat().map(String).join("\n")).toContain(
          'upgrade() chose protocol \\"graphql-transport-ws\\" the client did not offer',
        )
      } finally {
        error.mockRestore()
      }
    })

    test("a thrown createError({ status: 401 }) answers 401 and open never runs", async () => {
      const answer = await fetch(`http://${served.origin}/deny/a`, { headers: HANDSHAKE })
      expect(answer.status).toBe(401)
      expect(served.app.opened).toEqual([])
    })

    test("peer.peers.size is 2 with two open clients and 1 after one closes", async () => {
      const [a, b] = [connect(url("/peers/a")), connect(url("/peers/b"))]
      await Promise.all([a.opened, b.opened])
      a.ws.send("count")
      expect(await a.next()).toBe("2")
      const closed = served.app.closeOf("b")
      b.ws.close(1000)
      expect(await closed).toEqual({ code: 1000, readyState: 3 })
      a.ws.send("count")
      expect(await a.next()).toBe("1")
      a.ws.close(1000)
      await a.closed
    })

    test("terminate ends the connection without a close frame, and close runs with 1006", async () => {
      const client = connect(url("/peers/t"))
      await client.opened
      const closed = served.app.closeOf("t")
      client.ws.send("terminate")
      expect((await client.closed).code).toBe(1006)
      expect((await closed).code).toBe(1006)
    })
  })
}
