import { afterEach, expect, test } from "bun:test"
import { type LoaderContext } from "../../app/loader.ts"
import type { LazyRoute } from "../../app/routes.ts"
import { bunServe } from "../../presets/bun.ts"
import { createAppHandler, type AppHandlerOptions } from "../../runtime/handler.ts"
import type { HamurEvent } from "../event.ts"
import { eventHandler } from "../handler.ts"
import { getRequestId } from "./request-id.ts"
import { rawRoutes, socket } from "../../../../../tests/utils/route.ts"

const stops: Array<() => void> = []
afterEach(() => {
  for (const stop of stops.splice(0)) stop()
})

const serverRoute = (name: string, path: string, run: (event: HamurEvent) => unknown) => ({
  name,
  path,
  handler: async () => ({ default: eventHandler(run) }),
})
const idRoute = serverRoute("id", "/api/id", (event) => ({ id: getRequestId(event) }))

function make(options: Partial<AppHandlerOptions> = {}) {
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverRoutes: rawRoutes([idRoute]),
    ...options,
  })
  return async (headers: Record<string, string> = {}, path = "/api/id") => {
    const response = await handler.fetch(new Request(`http://localhost${path}`, { headers }))
    return {
      header: response.headers.get(options.server?.requestIdHeader ?? "x-request-id"),
      body: (await response.json()) as { id: string },
    }
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

test("x-request-id is taken only with trustProxy, and only when it is 1 to 200 safe characters", async () => {
  const trusted = make({ server: { trustProxy: true } })
  expect(await trusted({ "x-request-id": "abc-1" })).toEqual({ header: "abc-1", body: { id: "abc-1" } })
  const long = "a".repeat(201)
  for (const value of ["a b", long]) {
    const { header, body } = await trusted({ "x-request-id": value })
    expect([value === long ? "201 chars" : value, UUID.test(body.id), header === body.id]).toEqual([
      value === long ? "201 chars" : value,
      true,
      true,
    ])
  }
  expect((await trusted({ "x-request-id": "a".repeat(200) })).body.id).toBe("a".repeat(200))
  const untrusted = await make()({ "x-request-id": "abc-1" })
  expect(UUID.test(untrusted.body.id)).toBe(true)
  expect(untrusted.header).toBe(untrusted.body.id)
})

test("the platform's own header is taken without trustProxy on its preset and not on bun", async () => {
  for (const [name, header, value] of [
    ["cloudflare", "cf-ray", "8c1b2f3a4d5e6f70-IAD"],
    ["vercel", "x-vercel-id", "fra1::iad1::abcde-1730000000000-0123456789ab"],
    ["netlify", "x-nf-request-id", "01JB2Z3Y4X5W6V7U8T9S0R1Q2P"],
  ] as const) {
    expect([name, (await make({ runtime: { name } })({ [header]: value })).body.id]).toEqual([name, value])
    const bun = (await make({ runtime: { name: "bun" } })({ [header]: value })).body.id
    expect([name, UUID.test(bun)]).toEqual([name, true])
  }
})

test("server.requestIdHeader names the header read behind a trusted proxy and answered", async () => {
  const get = make({ server: { trustProxy: true, requestIdHeader: "x-correlation-id" } })
  expect(await get({ "x-correlation-id": "corr-7", "x-request-id": "other" })).toEqual({
    header: "corr-7",
    body: { id: "corr-7" },
  })
  const plain = await make({ server: { requestIdHeader: "x-correlation-id" } })()
  expect(plain.header).toBe(plain.body.id)
})

const shared = (load: (ctx: LoaderContext) => unknown) => ({
  loader: async () => ({ load }),
  sharedLoader: async () => ({ load }),
})

test("an in-process $fetch from a page gives the inner route the same id; a network $fetch does not send it", async () => {
  const seen: Record<string, string | null> = {}
  const stub = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    fetch: (request) => ((seen.network = request.headers.get("x-request-id")), Response.json({ ok: true })),
  })
  stops.push(() => stub.stop(true))
  const page: LazyRoute = {
    name: "index",
    path: "/",
    children: [],
    component: async () => ({ default: "index" }),
    ...shared(async (ctx: LoaderContext) => {
      const inner = (await ctx.fetch("/api/id")) as { id: string }
      seen.inner = inner.id
      seen.page = getRequestId(ctx.event)
      await ctx.fetch(`http://127.0.0.1:${stub.port}/`)
      return {}
    }),
  }
  const handler = createAppHandler({
    routes: [page],
    adapter: { render: async () => ({ body: "page" }) },
    rootId: "r",
    serverRoutes: rawRoutes([idRoute]),
  })
  const response = await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
  expect(response.status).toBe(200)
  expect(UUID.test(seen.page!)).toBe(true)
  expect(seen.inner).toBe(seen.page!)
  expect(response.headers.get("x-request-id")).toBe(seen.page!)
  expect(seen.network).toBeNull()
})

test("the header is not added over one the route set, nor to a 101", async () => {
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    serverMiddleware: [
      { name: "id", handler: async () => ({ default: eventHandler((event) => void getRequestId(event)) }) },
    ] as never,
    serverRoutes: rawRoutes([
      serverRoute("own", "/api/own", (event) => (event.response.headers.set("x-request-id", "mine"), "ok")),
      { name: "ws", path: "/api/ws", websocket: true, handler: async () => ({ default: socket() }) } as never,
    ]),
  })
  expect((await handler.fetch(new Request("http://localhost/api/own"))).headers.get("x-request-id")).toBe("mine")
  const { fetch, websocket } = bunServe(handler, { maxPayloadLength: 1024 })
  const server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch, websocket } as never) as Bun.Server<unknown>
  stops.push(() => server.stop(true))
  const head = await new Promise<string>((resolve, reject) => {
    let text = ""
    Bun.connect({
      hostname: "127.0.0.1",
      port: server.port!,
      socket: {
        open(socket) {
          socket.write(
            "GET /api/ws HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n",
          )
        },
        data(socket, chunk) {
          text += new TextDecoder().decode(chunk)
          if (text.includes("\r\n\r\n")) {
            socket.end()
            resolve(text.slice(0, text.indexOf("\r\n\r\n")))
          }
        },
        error: (_socket, error) => reject(error),
      },
    }).catch(reject)
  })
  expect(head.split("\r\n")[0]).toBe("HTTP/1.1 101 Switching Protocols")
  expect(head.toLowerCase()).not.toContain("x-request-id")
})
