import { join } from "node:path"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { expect, test } from "bun:test"
import { EventEmitter } from "node:events"
import { connect, type AddressInfo } from "node:net"
import { createServer, request as send, type ServerResponse } from "node:http"
import { createApp, serveOutput, freePort } from "../../../../tests/utils/app.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { eventHandler, holdBody, markBufferedBody, markReadyBody } from "../server/handler.ts"
import type { HamurServer } from "../server/plugin.ts"
import type { ReadonlySpan } from "../server/telemetry/trace.ts"
import { listenNode, nodeListener, nodeUpgradeListener, sendResponse } from "./node.ts"
import { nodeWebSockets } from "./node-ws.ts"
import { rawRoutes, rootPlugins } from "../../../../tests/utils/route.ts"

test("listenNode keeps connections alive past common load balancer idle timeouts", async () => {
  const server = listenNode((_req, res) => res.end("ok"), { PORT: String(freePort()), HOST: "127.0.0.1" })
  try {
    expect([server.keepAliveTimeout, server.headersTimeout]).toEqual([65_000, 66_000])
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test("listenNode applies the node config limits and keeps Node's requestTimeout by default", async () => {
  const env = { PORT: String(freePort()), HOST: "127.0.0.1" }
  const plain = listenNode((_req, res) => res.end("ok"), env)
  const tuned = listenNode(
    (_req, res) => res.end("ok"),
    { ...env, PORT: String(freePort()) },
    { requestTimeout: 30_000, headersTimeout: 10_000, maxConnections: 100 },
  )
  const short = listenNode(
    (_req, res) => res.end("ok"),
    { ...env, PORT: String(freePort()) },
    { requestTimeout: 20_000 },
  )
  const none = listenNode((_req, res) => res.end("ok"), { ...env, PORT: String(freePort()) }, { requestTimeout: 0 })
  try {
    expect([plain.requestTimeout, plain.headersTimeout, plain.keepAliveTimeout]).toEqual([300_000, 66_000, 65_000])
    expect(plain.maxConnections).toBeUndefined()
    expect([tuned.requestTimeout, tuned.headersTimeout, tuned.maxConnections, tuned.keepAliveTimeout]).toEqual([
      30_000, 10_000, 100, 65_000,
    ])
    expect([short.requestTimeout, short.headersTimeout]).toEqual([20_000, 20_000])
    expect([none.requestTimeout, none.headersTimeout]).toEqual([0, 66_000])
  } finally {
    await Promise.all([plain, tuned, short, none].map((server) => new Promise((resolve) => server.close(resolve))))
  }
})

class FakeResponse extends EventEmitter {
  req: { method: string } = { method: "GET" }
  ended = 0
  destroyed = false
  writableFinished = false
  statusCode = 200
  statusMessage = ""
  written: Uint8Array[] = []
  setHeader() {}
  write(chunk: Uint8Array) {
    this.written.push(chunk)
    return true
  }
  end() {
    this.ended++
  }
  destroy() {
    if (this.destroyed) return
    this.destroyed = true
    this.emit("close")
  }
}

function countedBody(chunks: string[]) {
  const counts = { pull: 0, cancel: 0 }
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        counts.pull++
        const next = chunks.shift()
        if (next === undefined) return new Promise<void>(() => {})
        controller.enqueue(encoder.encode(next))
      },
      cancel() {
        counts.cancel++
      },
    },
    { highWaterMark: 0 },
  )
  return { body, counts }
}

test("sendResponse to a destroyed res cancels the body once without reading or writing it", async () => {
  const res = new FakeResponse()
  res.destroy()
  const { body, counts } = countedBody(["a"])
  await sendResponse(res as unknown as ServerResponse, new Response(body))
  await Bun.sleep(0)
  expect(counts).toEqual({ pull: 0, cancel: 1 })
  expect(res.written).toEqual([])
})

test("a res destroyed after the first chunk cancels the reader once", async () => {
  const res = new FakeResponse()
  const { body, counts } = countedBody(["a"])
  const sent = sendResponse(res as unknown as ServerResponse, new Response(body))
  while (res.written.length === 0) await Bun.sleep(1)
  res.destroy()
  await sent
  await Bun.sleep(0)
  expect(counts.cancel).toBe(1)
  expect(res.written.length).toBe(1)
})

test("a res destroyed while waiting for drain cancels the reader once", async () => {
  const res = new FakeResponse()
  res.write = (chunk: Uint8Array) => (res.written.push(chunk), false)
  const { body, counts } = countedBody(["a", "b"])
  const sent = sendResponse(res as unknown as ServerResponse, new Response(body))
  while (res.written.length === 0) await Bun.sleep(1)
  res.destroy()
  await sent
  await Bun.sleep(0)
  expect(counts.cancel).toBe(1)
  expect(res.written.length).toBe(1)
})

test("sendResponse writes a ready body whole with its content-length, and streams a buffered or unmarked one without", async () => {
  const sent = async (response: Response) => {
    const res = new FakeResponse()
    const headers: Record<string, unknown> = {}
    const ended: unknown[] = []
    res.setHeader = ((name: string, value: unknown) => void (headers[name] = value)) as typeof res.setHeader
    res.end = ((chunk?: unknown) => void (res.ended++, chunk !== undefined && ended.push(chunk))) as typeof res.end
    await sendResponse(res as unknown as ServerResponse, response)
    return { headers, written: res.written, ended }
  }
  const html = "<p>é</p>"
  const length = new TextEncoder().encode(html).byteLength
  const whole = await sent(markReadyBody(new Response(html, { headers: { "content-type": "text/html" } })))
  expect(whole.headers["content-length"]).toBe(length)
  expect(whole.written).toEqual([])
  expect(new TextDecoder().decode(whole.ended[0] as Uint8Array)).toBe(html)
  for (const response of [
    markBufferedBody(new Response(new Blob([html]), { headers: { "content-type": "text/html" } })),
    new Response(html, { headers: { "content-type": "text/html" } }),
  ]) {
    const streamed = await sent(response)
    expect(streamed.headers["content-length"]).toBeUndefined()
    expect(streamed.written.length).toBeGreaterThan(0)
    expect(Buffer.concat(streamed.written).toString()).toBe(html)
  }
})

test("sendResponse frames a held body as it frames the same body read from its stream", async () => {
  const html = "<p>é</p>"
  const framed = async (response: Response) => {
    const server = createServer((_, res) => void sendResponse(res, response))
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    try {
      const answer = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`)
      const { headers } = answer
      return [headers.get("content-length"), headers.get("transfer-encoding"), await answer.text()]
    } finally {
      server.close()
    }
  }
  const length = String(new TextEncoder().encode(html).byteLength)
  const sized = { headers: { "content-length": length } }
  const cases: Array<[(body: string) => Response, Array<string | null>]> = [
    [(body) => markBufferedBody(new Response(body)), [null, "chunked", html]],
    [(body) => markReadyBody(new Response(body)), [length, null, html]],
    [(body) => markBufferedBody(new Response(body, sized)), [length, null, html]],
  ]
  for (const [make, expected] of cases) {
    expect(await framed(make(html))).toEqual(expected)
    expect(await framed(holdBody(make(html), html))).toEqual(expected)
    expect(await framed(holdBody(make(html), new TextEncoder().encode(html)))).toEqual(expected)
  }
  expect(await framed(holdBody(markBufferedBody(new Response("")), ""))).toEqual(
    await framed(markBufferedBody(new Response(""))),
  )
})

test("sendResponse destroys the socket when a ready body fails to read, and never ends it", async () => {
  const res = new FakeResponse()
  const failing = new ReadableStream<Uint8Array>({
    pull(controller) {
      controller.error(new Error("gone"))
    },
  })
  await sendResponse(res as unknown as ServerResponse, markReadyBody(new Response(failing)))
  expect(res.destroyed).toBe(true)
  expect(res.ended).toBe(0)
})

test("sendResponse for HEAD ends at once with the headers, cancels the body and never reads it", async () => {
  const res = new FakeResponse()
  res.req.method = "HEAD"
  const headers: Record<string, string> = {}
  res.setHeader = ((name: string, value: string) => void (headers[name] = value)) as typeof res.setHeader
  const { body, counts } = countedBody(["a"])
  await sendResponse(
    res as unknown as ServerResponse,
    new Response(body, { status: 200, headers: { "content-length": "42", "content-type": "text/event-stream" } }),
  )
  await Bun.sleep(0)
  expect(counts).toEqual({ pull: 0, cancel: 1 })
  expect(res.written).toEqual([])
  expect(res.ended).toBe(1)
  expect(headers["content-length"]).toBe("42")
  expect(headers["content-type"]).toBe("text/event-stream")
})

test("a client that aborts during a slow handler still gets its request span ended and exported, and the waitUntil flush settles", async () => {
  const spans: ReadonlySpan[] = []
  const background: Promise<unknown>[] = []
  let answered!: () => void
  const handled = new Promise<void>((resolve) => (answered = resolve))
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    runtime: { name: "vercel" },
    lifetime: "request",
    startup: "request",
    server: { tracing: { sample: 1 } },
    serverRoot: rootPlugins([
      {
        name: "spans",
        load: async () => ({
          default: (server: HamurServer) =>
            void server.addSpanExporter({ export: async (batch) => void spans.push(...batch) }),
        }),
      } as never,
    ]),
    serverRoutes: rawRoutes([
      {
        name: "slow",
        path: "/api/slow",
        handler: async () => ({
          default: eventHandler(async () => {
            await new Promise((resolve) => setTimeout(resolve, 80))
            setTimeout(answered, 0)
            return "late"
          }),
        }),
      },
    ]),
  })
  const withContext = {
    ...handler,
    fetch: (request: Request, platform?: Parameters<typeof handler.fetch>[1]) =>
      handler.fetch(request, { waitUntil: (promise) => void background.push(promise), ...platform }),
  }
  const port = freePort()
  const server = listenNode(nodeListener(withContext), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    const controller = new AbortController()
    const response = fetch(`http://127.0.0.1:${port}/api/slow`, { signal: controller.signal }).catch(() => undefined)
    setTimeout(() => controller.abort(), 20)
    await response
    await handled
    const settled = await Promise.race([
      Promise.all(background).then(() => true),
      new Promise((resolve) => setTimeout(() => resolve(false), 500)),
    ])
    expect(settled).toBe(true)
    expect(spans.map((span) => span.name)).toContain("GET /api/slow")
  } finally {
    await handler.close()
    await new Promise((resolve) => server.close(resolve))
  }
})

test("the node listener ends a sampled request span on the response's finish event, after the last chunk was written", async () => {
  const spans: ReadonlySpan[] = []
  let lastChunk = 0
  const slow = () => {
    let step = 0
    return new Response(
      new ReadableStream<Uint8Array>({
        async pull(controller) {
          if (step++ === 0) return controller.enqueue(new TextEncoder().encode("a"))
          await new Promise((resolve) => setTimeout(resolve, 40))
          lastChunk = performance.timeOrigin + performance.now()
          controller.enqueue(new TextEncoder().encode("b"))
          controller.close()
        },
      }),
    )
  }
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    server: { tracing: { sample: 1 } },
    serverRoot: rootPlugins([
      {
        name: "spans",
        load: async () => ({
          default: (server: HamurServer) =>
            void server.addSpanExporter({ export: async (batch) => void spans.push(...batch) }),
        }),
      } as never,
    ]),
    serverRoutes: rawRoutes([
      { name: "slow", path: "/api/slow", handler: async () => ({ default: eventHandler(slow) }) },
    ]),
  })
  const port = freePort()
  const server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    const response = await fetch(`http://127.0.0.1:${port}/api/slow`)
    expect(await response.text()).toBe("ab")
    await new Promise((resolve) => setTimeout(resolve, 20))
    await handler.close()
    const root = spans.find((span) => span.name === "GET /api/slow")
    expect(root?.endTime).toBeGreaterThanOrEqual(lastChunk)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test("the node preset writes a 103 Early Hints with the page's Link before the 200, and the 200 carries it too", async () => {
  const handler = createAppHandler({
    routes: [{ name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }],
    adapter: { render: async () => ({ body: "page" }) } as never,
    rootId: "r",
    server: { earlyHints: true },
    manifest: { entry: "/_hamur/entry.js", css: [], routes: { index: { js: ["/_hamur/index.js"], css: [] } } },
  })
  const port = freePort()
  const server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    const raw = await new Promise<string>((resolve, reject) => {
      const socket = connect(port, "127.0.0.1", () =>
        socket.write("GET / HTTP/1.1\r\nhost: localhost\r\naccept: text/html\r\nconnection: close\r\n\r\n"),
      )
      let text = ""
      socket.on("data", (chunk) => (text += chunk))
      socket.on("end", () => resolve(text))
      socket.on("error", reject)
    })
    const early = raw.indexOf("HTTP/1.1 103 Early Hints")
    const final = raw.indexOf("HTTP/1.1 200")
    expect(early).toBe(0)
    expect(final).toBeGreaterThan(early)
    expect(raw.slice(early, final).toLowerCase()).toContain(
      "link: </_hamur/entry.js>; rel=modulepreload; crossorigin, </_hamur/index.js>; rel=modulepreload; crossorigin",
    )
    expect(raw.slice(final).toLowerCase()).toContain("link: </_hamur/entry.js>; rel=modulepreload; crossorigin")
  } finally {
    await handler.close()
    await new Promise((resolve) => server.close(resolve))
  }
})

test("with the default the node preset writes no 103", async () => {
  const handler = createAppHandler({
    routes: [{ name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }],
    adapter: { render: async () => ({ body: "page" }) } as never,
    rootId: "r",
    manifest: { entry: "/_hamur/entry.js", css: [], routes: { index: { js: [], css: [] } } },
  })
  const port = freePort()
  const server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    const raw = await new Promise<string>((resolve, reject) => {
      const socket = connect(port, "127.0.0.1", () =>
        socket.write("GET / HTTP/1.1\r\nhost: localhost\r\naccept: text/html\r\nconnection: close\r\n\r\n"),
      )
      let text = ""
      socket.on("data", (chunk) => (text += chunk))
      socket.on("end", () => resolve(text))
      socket.on("error", reject)
    })
    expect(raw).not.toContain("103 Early Hints")
    expect(raw.toLowerCase()).not.toContain("\r\nlink:")
  } finally {
    await handler.close()
    await new Promise((resolve) => server.close(resolve))
  }
})

test("an answer node:http cannot send is a 500 without its headers, and the server keeps serving", async () => {
  const locked = () => {
    const response = new Response("a", { headers: { "x-mine": "1" } })
    response.body!.getReader()
    return response
  }
  const answers: Record<string, () => Response> = {
    "/header": () => new Response("a", { status: 201, headers: { "content-length": "1", "x-mine": "a\x01b" } }),
    "/cookie": () => new Response("a", { headers: { "x-mine": "1", "set-cookie": "a=\x01" } }),
    "/status": () => Response.error(),
    "/locked": locked,
    "/ok": () => new Response("ok"),
  }
  const handler = { fetch: async (request: Request) => answers[new URL(request.url).pathname]!() }
  const port = freePort()
  const server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    for (const path of ["/header", "/cookie", "/status", "/locked"]) {
      const answer = await fetch(`http://127.0.0.1:${port}${path}`)
      expect([path, answer.status, answer.headers.get("x-mine"), await answer.text()]).toEqual([
        path,
        500,
        null,
        "Internal Server Error",
      ])
    }
    expect(await (await fetch(`http://127.0.0.1:${port}/ok`)).text()).toBe("ok")
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test("sendResponse leaves out a Trailer header, which announces fields that never come", async () => {
  const res = new FakeResponse()
  const names: string[] = []
  res.setHeader = ((name: string) => void names.push(name)) as typeof res.setHeader
  const response = new Response("a", { headers: { trailer: "x-sum", "x-mine": "1", "content-type": "text/plain" } })
  await sendResponse(res as unknown as ServerResponse, response)
  expect(names.sort()).toEqual(["content-type", "x-mine"])
})

test("an upgrade answer whose body cannot be read closes its connection", async () => {
  const response = new Response("a")
  response.body!.getReader()
  const handler = { fetch: async () => response }
  const sockets = nodeWebSockets({ maxPayload: 1024 })
  const port = freePort()
  const server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
  server.on("upgrade", nodeUpgradeListener(handler, sockets))
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    const closed = new Promise<boolean>((resolve) => {
      const socket = connect(port, "127.0.0.1", () =>
        socket.write("GET / HTTP/1.1\r\nhost: localhost\r\nconnection: Upgrade\r\nupgrade: websocket\r\n\r\n"),
      )
      socket.on("error", () => {})
      socket.on("close", () => resolve(true))
      socket.resume()
    })
    expect(await Promise.race([closed, Bun.sleep(2000).then(() => false)])).toBe(true)
  } finally {
    sockets.destroyAll()
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
  }
})

test("a host with an underscore is the request's own, and one that is not a host is localhost", async () => {
  const urls: string[] = []
  const handler = { fetch: async (request: Request) => (urls.push(request.url), new Response("ok")) }
  const port = freePort()
  const server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" })
  try {
    await new Promise((resolve) => server.once("listening", resolve))
    for (const host of ["my_app:3000", "app.test", "a b", "app.test/x", "user@app.test", "my_app:3000:1"])
      await new Promise((resolve, reject) => {
        const socket = connect(port, "127.0.0.1", () =>
          socket.write(`GET /x HTTP/1.1\r\nhost: ${host}\r\nconnection: close\r\n\r\n`),
        )
        socket.on("error", reject)
        socket.on("close", resolve)
        socket.resume()
      })
    expect(urls).toEqual([
      "http://my_app:3000/x",
      "http://app.test/x",
      ...Array.from({ length: 4 }, () => "http://localhost/x"),
    ])
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test("the built node server makes one Web request on first read and follows the client across that read", async () => {
  const app = await createApp(
    {
      "probe.mjs": `
      import { channel } from "node:diagnostics_channel"
      const Native = globalThis.Request
      let count = 0
      globalThis.Request = class extends Native {
        constructor(...args) { super(...args); count++ }
      }
      globalThis.probe = { pages: 0, Native, count: () => count }
      channel("http.server.request.start").subscribe(({response, request}) => {
        if (request.url.startsWith("/leave")) probe.closed = new Promise(resolve => response.once("close", resolve))
      })
    `,
      "app/pages/plain-page.ts": `export default () => "<h1>rendered " + ++probe.pages + "</h1>"`,
      "app/pages/read-page.ts": `
        import { read } from "hamur/app"
        import { pageRequest } from "#server"
        export const reads = { path: read(pageRequest) }
        export default () => "<h1>read page</h1>"
      `,
      "server/index.ts": `export {first,timed,upload,expire,pageRequest,count,plain,read,replace,forward,fields,leave,post} from "./routes.ts"`,
      "server/early.ts": `
      import { defineMiddleware } from "hamur/server"
      export const early = defineMiddleware({server: ({event,next}) => {
        probe.early = event.request.signal
        return next()
      }})
      `,
      "server/routes.ts": `
      import { early } from "./early.ts"
      import { defineHandler, getRequestHeader, after } from "hamur/server"
      function signals({order}, ctx) {
        const count = probe.count()
        const first = order === "ctx" ? ctx.signal : ctx.event.request.signal
        return [probe.count() - count, first === ctx.signal, first === ctx.event.request.signal]
      }
      export const first = defineHandler({route:"/first/:order", method:"GET", handler: signals})
      export const timed = defineHandler({route:"/timed/:order", method:"GET", timeout: 1, handler: signals})
      export const upload = defineHandler({route:"/upload/:order", method:"POST", timeout: 1, handler: signals})
      export const expire = defineHandler({route:"/expire", method:"GET", middleware:[early], timeout: 1, handler(_, ctx) {
        const signal = ctx.signal
        return new Promise(resolve => signal.addEventListener("abort", () => {
          process.stdout.write("expired:" + (signal === probe.early && signal === ctx.event.request.signal) + ":" + signal.reason.status + "\\n")
          resolve(null)
        }))
      }})
      export const pageRequest = defineHandler({method:"GET", handler: (_, {event}) => new URL(event.request.url).pathname})
      export const count = defineHandler({route: "/count", method:"GET", handler: () => probe.count()})
      export const plain = defineHandler({route: "/plain", method:"GET", handler: () => ({ok:true})})
      export const post = defineHandler({route:"/post", method:"POST", handler: () => probe.count()})
      export const read = defineHandler({route:"/read", method:"GET", async handler(_, {event}) {
        const first = event.request
        await Promise.resolve()
        after(event, () => process.stdout.write("finished:" + (first === event.request && !first.signal.aborted) + "\\n"))
        return [first === event.request, first instanceof probe.Native, first instanceof Request]
      }})
      export const replace = defineHandler({route:"/replace", method:"GET", handler(_, {event}) {
        const other = new Request("http://example.org/other", {method:"POST"})
        event.request = other
        return [event.request === other, event.url.pathname, event.method]
      }})
      export const forward = defineHandler({route:"/forward", method:"GET", async handler(_, {event}) {
        if (getRequestHeader(event, "x-forwarded-test")) return {ok:true}
        const request = event.request
        request.headers.set("x-forwarded-test", "1")
        const clone = request.clone()
        clone.headers.delete("x-forwarded-test")
        return [new Request(request).url === request.url, clone !== request, event.request === request,
          getRequestHeader(event, "x-forwarded-test"), await (await fetch(event.request)).json()]
      }})
      export const fields = defineHandler({route:"/fields", method:"GET", handler(_, {event}) {
        const names = ["COOKIE","set-cookie","X-test","x-empty","x-absent"]
        const count = probe.count()
        const values = names.map(name => getRequestHeader(event, name) ?? null)
        return [count === probe.count(), values, names.map(name => event.request.headers.get(name))]
      }})
      export const leave = defineHandler({route:"/leave/:when", method:"GET", async handler({when}, {event}) {
        const before = when === "late" ? event.request.clone() : undefined
        process.stdout.write("ready:" + when + "\\n")
        await probe.closed
        const signal = event.request.signal
        const clone = before ?? event.request.clone()
        process.stdout.write("left:" + when + ":" + (signal.aborted && clone.signal.aborted && signal.reason === clone.signal.reason) + "\\n")
        return null
      }})
    `,
    },
    `import {defineConfig} from ${JSON.stringify(join(import.meta.dir, "../config/use.ts"))}
    export default defineConfig(() => ({framework:"fake", preset:"node", server:{compress:true, requestLog:true, metrics:{prometheus:true}, tracing:{sample:1}}}))`,
  )
  try {
    await build(await createContext({ rootDir: app.root }))
    const server = await serveOutput(app.root, "node", { NODE_OPTIONS: "--import=./probe.mjs" })
    try {
      const get = (path: string, method = "GET") =>
        new Promise<unknown>((resolve, reject) => {
          const req = send(server.origin + path, { method }, (res) => {
            let body = ""
            res.on("data", (chunk) => (body += chunk))
            res.on("end", () => {
              if (res.statusCode !== 200) return reject(new Error(path + " " + body))
              try {
                resolve(body ? JSON.parse(body) : undefined)
              } catch (error) {
                reject(error)
              }
            })
          })
          req.on("error", reject)
          req.end()
        })
      const output = async (text: string) => {
        for (let i = 0; i < 200 && !server.output().includes(text); i++) await Bun.sleep(25)
        expect(server.output()).toContain(text)
      }
      const start = Number(await get("/count"))
      const page = async (path: string) => (await fetch(server.origin + path)).text()
      expect(await page("/plain-page")).toContain("<h1>rendered 1</h1>")
      expect(await page("/plain-page")).toContain("<h1>rendered 2</h1>")
      expect(await get("/plain")).toEqual({ ok: true })
      expect(await get("/plain", "HEAD")).toBeUndefined()
      expect(await get("/count")).toBe(start)
      expect(await get("/read")).toEqual([true, true, true])
      await output("finished:true")
      expect(await get("/count")).toBe(start + 1)
      expect(await get("/replace")).toEqual([true, "/replace", "GET"])
      expect(await get("/count")).toBe(start + 2)
      expect(await get("/post", "POST")).toBe(start + 3)
      expect(await get("/forward")).toEqual([true, true, true, "1", { ok: true }])
      for (const route of ["first", "timed"]) {
        for (const order of ["ctx", "event"]) expect(await get("/" + route + "/" + order)).toEqual([1, true, true])
      }
      for (const order of ["ctx", "event"]) expect(await get("/upload/" + order, "POST")).toEqual([0, true, true])
      const expired = await fetch(server.origin + "/expire")
      expect(expired.status).toBe(504)
      await expired.text()
      await output("expired:true:504")
      const count = Number(await get("/count"))
      const missing = await fetch(server.origin + "/missing")
      expect(missing.status).toBe(404)
      await missing.text()
      expect(await get("/count")).toBe(count)
      expect(await page("/read-page")).toContain("<h1>read page</h1>")
      expect(await get("/count")).toBe(count + 1)
      const raw = (target: string, lines: string[] = []) =>
        new Promise<string>((resolve, reject) => {
          const socket = connect(Number(new URL(server.origin).port), "127.0.0.1", () => {
            socket.write(
              ["GET " + target + " HTTP/1.1", "Host: localhost", ...lines, "Connection: close", "", ""].join("\r\n"),
            )
          })
          let text = ""
          socket.on("data", (chunk) => (text += chunk))
          socket.on("error", reject)
          socket.on("end", () => resolve(text))
        })
      expect(await raw("http://user:password@localhost/plain")).toStartWith("HTTP/1.1 500 ")
      const answer = await raw("/fields", [
        "Cookie: a=1",
        "cookie: b=2",
        "Set-Cookie: x",
        "Set-Cookie: y",
        "x-test:  one\t",
        "X-Test:",
        "x-empty:",
      ])
      const fields = ["a=1; b=2", "x, y", "one,", "", null]
      expect(answer).toContain(JSON.stringify([true, fields, fields]))
      for (const when of ["early", "late"]) {
        const socket = connect(Number(new URL(server.origin).port), "127.0.0.1", () => {
          socket.write("GET /leave/" + when + " HTTP/1.1\r\nHost: localhost\r\n\r\n")
        })
        try {
          await output("ready:" + when)
        } finally {
          socket.destroy()
        }
        await output("left:" + when + ":true")
      }
    } finally {
      await server.stop()
    }
  } finally {
    await app.cleanup()
  }
}, 120_000)
