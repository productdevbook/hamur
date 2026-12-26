import { socketHandlers } from "./socket-peers.ts"
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { Server } from "node:http"
import { createApp, freePort, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { fail } from "../app/action.ts"
import { createError } from "../app/error.ts"
import { defineMiddleware } from "../app/server-function.ts"
import { buildClient } from "../build/client.ts"
import { createContext } from "../build/context.ts"
import { doorFiles, functionTableModule } from "../build/functions.ts"
import { bunServe } from "../presets/bun-sockets.ts"
import { listenNode, nodeListener, nodeUpgradeListener } from "../presets/node.ts"
import { nodeWebSockets } from "../presets/node-ws.ts"
import { defineHandler } from "../runtime/function.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { useEvent, type RequestStore } from "./context.ts"
import type { ErrorPhase } from "./error-context.ts"
import { createEvent } from "./event.ts"
import { getOpenAPIDocument } from "./openapi.ts"
import type { LazyServerRoute } from "./routes.ts"
import type { StandardSchemaV1 } from "./standard-schema.ts"
import { MAX_QUEUED_MESSAGES, type PlatformSocket } from "./websocket.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"

const numbers: StandardSchemaV1<{ a: number; b: number }> = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate: (value) => {
      const given = value as { a?: unknown; b?: unknown } | null
      return typeof given?.a === "number" && typeof given.b === "number"
        ? { value: given as { a: number; b: number } }
        : { issues: [{ message: "a must be a number", path: [{ key: "a" }] }] }
    },
  },
}

let release: () => void = () => {}
let released = Promise.resolve()
const gate = () => (released = new Promise<void>((resolve) => (release = resolve)))
let holding: () => void = () => {}
let aborted: () => void = () => {}
const ran: string[] = []
let counted = 0

const who = defineMiddleware<{}, { who: string }>({ server: ({ next }) => next({ context: { who: "ada" } }) })
const methods = {
  add: defineHandler({ input: numbers, handler: ({ a, b }) => a + b }),
  echo: defineHandler({ handler: (input: unknown) => input }),
  nothing: defineHandler({ handler: () => undefined }),
  whoami: defineHandler({ middleware: [who], handler: (_: unknown, { context }) => context.who }),
  taken: defineHandler({
    handler: () => {
      throw createError({ status: 409, message: "Taken", data: { field: "name" } })
    },
  }),
  refused: defineHandler({ handler: () => fail(422, { field: "email" }) }),
  boom: defineHandler({
    handler: () => {
      throw new Error('connect "postgres://app:s3cret@db"')
    },
  }),
  count: defineHandler({ method: "GET", handler: () => ++counted }),
  whereami: defineHandler({ handler: () => useEvent().url.pathname }),
  wait: defineHandler({ handler: async () => (await released, "first") }),
  release: defineHandler({ handler: () => (ran.push("release"), release(), "second") }),
  hold: defineHandler({
    handler: (_: unknown, { signal }) =>
      new Promise((resolve) => {
        signal.addEventListener("abort", () => (aborted(), resolve(null)))
        holding()
      }),
  }),
}

const rpc = defineHandler({ route: "/rpc", jsonRpc: { methods, maxBatchSize: 3 } })
const rpcSocket = defineHandler({ route: "/rpc/ws", websocket: { origin: "any" }, jsonRpc: { methods } })
const timedSocket = defineHandler({
  route: "/rpc/timed",
  timeout: 30,
  websocket: { origin: "any" },
  jsonRpc: { methods },
})
const hooked = defineHandler({
  handler: () => {
    throw new Error("hooked raw")
  },
})
const objectSocket = defineHandler({
  route: "/rpc/object",
  websocket: {},
  jsonRpc: { methods: { hooked, whereami: methods.whereami } },
})

const ADAPTER = { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry

function rpcApp() {
  const errors: Array<[unknown, ErrorPhase]> = []
  const hookedNames: string[] = []
  const handler = createAppHandler({
    routes: [],
    adapter: ADAPTER,
    rootId: "r",
    server: { logLevel: "silent", maxBodySize: 1024 },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    serverRoutes: rawRoutes([
      { name: "rpc", path: "/rpc", method: "POST", handler: async () => ({ default: rpc }) },
      { name: "rpc-ws", path: "/rpc/ws", websocket: true, handler: async () => ({ default: rpcSocket }) },
      { name: "rpc-timed", path: "/rpc/timed", websocket: true, handler: async () => ({ default: timedSocket }) },
      { name: "rpc-object", path: "/rpc/object", websocket: true, handler: async () => ({ default: objectSocket }) },
    ]),
  })
  handler.hooks.hook("error", (error, _event, context) => void errors.push([error, context.phase]))
  handler.hooks.hook("function:error", (_error, { name }) => void hookedNames.push(name))
  return { handler, errors, hookedNames }
}

const JSON_HEADERS: Record<string, string> = { "content-type": "application/json" }
const call = (method: string, params?: unknown, id: unknown = 1) => ({
  jsonrpc: "2.0",
  method,
  ...(params === undefined ? {} : { params }),
  id,
})
const note = (method: string, params?: unknown) => ({
  jsonrpc: "2.0",
  method,
  ...(params === undefined ? {} : { params }),
})

describe("a jsonRpc route over HTTP", () => {
  const app = rpcApp()
  const post = (body: unknown, headers: Record<string, string> = JSON_HEADERS) =>
    app.handler.fetch(
      new Request("http://localhost/rpc", {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    )
  const answer = async (body: unknown) => {
    const response = await post(body)
    expect([response.status, response.headers.get("content-type")]).toEqual([200, "application/json"])
    return response.json()
  }

  afterEach(() => void app.errors.splice(0))

  test("a single call answers 200 with its result, and the id is echoed as a string, a number or null", async () => {
    expect(await answer(call("add", { a: 1, b: 2 }, "x"))).toEqual({ jsonrpc: "2.0", result: 3, id: "x" })
    expect(await answer(call("add", { a: 1, b: 2 }, 7))).toEqual({ jsonrpc: "2.0", result: 3, id: 7 })
    expect(await answer(call("add", { a: 1, b: 2 }, null))).toEqual({ jsonrpc: "2.0", result: 3, id: null })
  })

  test("params may be an array or an object; a method that returns nothing answers null; its middleware runs", async () => {
    expect(await answer(call("echo", [1, "two"]))).toEqual({ jsonrpc: "2.0", result: [1, "two"], id: 1 })
    expect(await answer(call("nothing"))).toEqual({ jsonrpc: "2.0", result: null, id: 1 })
    expect(await answer(call("whoami"))).toEqual({ jsonrpc: "2.0", result: "ada", id: 1 })
    expect(await answer(call("whereami"))).toEqual({ jsonrpc: "2.0", result: "/rpc", id: 1 })
  })

  test("a batch answers in request order and leaves notifications out", async () => {
    const answers = await answer([
      call("add", { a: 1, b: 1 }, "a"),
      note("add", { a: 0, b: 0 }),
      call("echo", { x: 1 }, "b"),
    ])
    expect(answers).toEqual([
      { jsonrpc: "2.0", result: 2, id: "a" },
      { jsonrpc: "2.0", result: { x: 1 }, id: "b" },
    ])
  })

  test("the calls of a batch run together: the first waits for the second, and the answers keep request order", async () => {
    gate()
    expect(await answer([call("wait", undefined, 1), call("release", undefined, 2)])).toEqual([
      { jsonrpc: "2.0", result: "first", id: 1 },
      { jsonrpc: "2.0", result: "second", id: 2 },
    ])
  })

  test("a notification and an all-notification batch answer 204 with no body", async () => {
    for (const body of [note("add", { a: 1, b: 2 }), [note("add", { a: 1, b: 2 }), note("echo")]]) {
      const response = await post(body)
      expect([response.status, await response.text()]).toEqual([204, ""])
    }
  })

  test("text that is not JSON is -32700 with id null", async () => {
    for (const body of ['{"jsonrpc": "2.0", "method": "add"', ""])
      expect(await answer(body)).toEqual({ jsonrpc: "2.0", error: { code: -32700, message: "Parse error" }, id: null })
  })

  test("an empty batch and a batch above maxBatchSize are one -32600 with id null", async () => {
    const invalid = { jsonrpc: "2.0", error: { code: -32600, message: "Invalid Request" }, id: null }
    expect(await answer([])).toEqual(invalid)
    expect(
      await answer([call("echo", [1], 1), call("echo", [2], 2), call("echo", [3], 3), call("echo", [4], 4)]),
    ).toEqual(invalid)
    expect(await answer([call("echo", [1], 1), call("echo", [2], 2), call("echo", [3], 3)])).toHaveLength(3)
  })

  test("a request that is not a JSON-RPC 2.0 request object is -32600; its id is echoed when it is one", async () => {
    const invalid = (id: unknown) => ({ jsonrpc: "2.0", error: { code: -32600, message: "Invalid Request" }, id })
    expect(await answer({ jsonrpc: "1.0", method: "add", id: 4 })).toEqual(invalid(4))
    expect(await answer({ method: "add", id: 4 })).toEqual(invalid(4))
    expect(await answer({ jsonrpc: "2.0", method: 1, id: "m" })).toEqual(invalid("m"))
    expect(await answer({ jsonrpc: "2.0", method: "echo", params: "bar", id: 5 })).toEqual(invalid(5))
    expect(await answer({ jsonrpc: "2.0", method: "echo", params: 1, id: 5 })).toEqual(invalid(5))
    expect(await answer({ jsonrpc: "2.0", method: "echo", params: null, id: 5 })).toEqual(invalid(5))
    expect(await answer({ jsonrpc: "2.0", method: "echo", id: { x: 1 } })).toEqual(invalid(null))
    expect(await answer({ jsonrpc: "2.0", method: "echo", id: true })).toEqual(invalid(null))
    expect(await answer({ jsonrpc: "2.0", method: 1, params: "bar" })).toEqual(invalid(null))
    expect(await answer(1)).toEqual(invalid(null))
    expect(await answer([1, 2])).toEqual([invalid(null), invalid(null)])
  })

  test("an unknown method is -32601, an inherited name included; a notification of one has no answer", async () => {
    const missing = (id: unknown) => ({ jsonrpc: "2.0", error: { code: -32601, message: "Method not found" }, id })
    expect(await answer(call("nope", undefined, 2))).toEqual(missing(2))
    expect(await answer(call("toString", undefined, 3))).toEqual(missing(3))
    expect(await answer(call("__proto__", undefined, 4))).toEqual(missing(4))
    expect((await post(note("nope"))).status).toBe(204)
  })

  test("input issues are -32602 with the issues in data", async () => {
    expect(await answer(call("add", { a: "1", b: 2 }, 9))).toEqual({
      jsonrpc: "2.0",
      error: {
        code: -32602,
        message: "Invalid params",
        data: { issues: [{ path: ["a"], message: "a must be a number" }] },
      },
      id: 9,
    })
  })

  test("a thrown HamurError is -32000 with its message and data: { status, data }; a fail() is the same with its status text", async () => {
    expect(await answer(call("taken"))).toEqual({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Taken", data: { status: 409, data: { field: "name" } } },
      id: 1,
    })
    expect(await answer(call("refused"))).toEqual({
      jsonrpc: "2.0",
      error: { code: -32000, message: "Unprocessable Content", data: { status: 422, data: { field: "email" } } },
      id: 1,
    })
  })

  test("a plain throw is -32603 Internal error outside dev; function:error runs for a method no page imports, and the error hook gets the original with phase function", async () => {
    app.hookedNames.splice(0)
    const response = await post(call("boom"))
    const text = await response.text()
    expect(JSON.parse(text)).toEqual({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: 1 })
    expect(text).not.toContain("s3cret")
    expect(app.errors.map(([error, phase]) => [(error as Error).message, phase])).toEqual([
      ['connect "postgres://app:s3cret@db"', "function"],
    ])
    expect(app.hookedNames).toEqual(["boom"])
  })

  test("a method other than POST answers 405", async () => {
    for (const method of ["GET", "PUT", "DELETE"])
      expect((await app.handler.fetch(new Request("http://localhost/rpc", { method }))).status).toBe(405)
  })

  test("a content type other than application/json answers 415 with accept-post", async () => {
    for (const type of ["text/plain", "application/x-www-form-urlencoded", "application/jsonx"]) {
      const response = await post(call("echo"), { "content-type": type, "sec-fetch-site": "same-origin" })
      expect([response.status, response.headers.get("accept-post")]).toEqual([415, "application/json"])
    }
    const missing = await app.handler.fetch(
      new Request("http://localhost/rpc", {
        method: "POST",
        body: JSON.stringify(call("echo")),
        headers: { "sec-fetch-site": "same-origin" },
      }),
    )
    expect(missing.status).toBe(415)
    expect((await post(call("echo", [1]), { "content-type": "application/json; charset=utf-8" })).status).toBe(200)
  })

  test("behind the origin check: a cross-site form-style post answers 403 and runs no method", async () => {
    ran.splice(0)
    const response = await post(call("release"), {
      "content-type": "text/plain",
      origin: "https://evil.example",
      "sec-fetch-site": "cross-site",
    })
    expect(response.status).toBe(403)
    expect(ran).toEqual([])
  })

  test("a body above server.maxBodySize answers 413", async () => {
    expect((await post(call("echo", ["x".repeat(2048)]))).status).toBe(413)
  })
})

describe("jsonRpc definition errors", () => {
  const define = (options: unknown) => () => defineHandler(options as never)
  const methodsOf = (extra: Record<string, unknown>) => ({
    route: "/rpc",
    jsonRpc: { methods: { ...methods, ...extra } },
  })
  const ANSWER =
    "jsonRpc cannot be used with handler, input, output, raw, status, events, cache, prerender, batch or live: its methods answer"
  const schema = { "~standard": { version: 1, vendor: "test", validate: (value: unknown) => ({ value }) } }

  test("each misuse throws a coded error with its message", () => {
    expect(define({ jsonRpc: { methods } })).toThrow(new DiagnosticError("HAMUR_E2093", "jsonRpc needs a route"))
    for (const key of [
      { handler: () => 1 },
      { input: schema },
      { output: schema },
      { raw: true },
      { status: 201 },
      { events: schema },
      { cache: {} },
      { prerender: true },
      { batch: true },
      { live: true },
    ]) {
      expect(define({ route: "/rpc", jsonRpc: { methods }, ...key })).toThrow(
        new DiagnosticError("HAMUR_E2092", ANSWER),
      )
    }
    for (const method of ["GET", "PUT"])
      expect(define({ route: "/rpc", method, jsonRpc: { methods } })).toThrow(
        new DiagnosticError("HAMUR_E2091", 'jsonRpc needs method "POST"'),
      )
    expect(define(methodsOf({ add: () => 1 }))).toThrow(
      new DiagnosticError("HAMUR_E2098", 'jsonRpc method "add" must be a handler made with defineHandler'),
    )
    const socket = defineHandler({ route: "/ws", websocket: {} })
    const routed = defineHandler({ route: "/x", handler: () => 1 })
    const raw = defineHandler({ route: "/y", raw: true, handler: () => new Response() })
    const batched = defineHandler({ batch: true, handler: (inputs: unknown[]) => inputs })
    for (const fn of [socket, routed, raw, batched, rpc])
      expect(define(methodsOf({ add: fn }))).toThrow(
        new DiagnosticError(
          "HAMUR_E2092",
          'jsonRpc method "add" cannot be used with route, raw, websocket, batch, live or jsonRpc: a method answers a call by its name',
        ),
      )
    for (const [size, shown] of [
      [0, "0"],
      [-1, "-1"],
      [1.5, "1.5"],
      ["5", '"5"'],
    ] as const) {
      expect(define({ route: "/rpc", jsonRpc: { methods, maxBatchSize: size } })).toThrow(
        new DiagnosticError("HAMUR_E2099", `jsonRpc maxBatchSize must be a positive integer (got ${shown})`),
      )
    }
    expect(define({ route: "/rpc/ws", websocket: { message() {} }, jsonRpc: { methods } })).toThrow(
      new DiagnosticError(
        "HAMUR_E2092",
        "websocket message cannot be used with jsonRpc: the methods answer each message",
      ),
    )
    expect(define({ route: "/rpc/ws", websocket: { orign: "any" }, jsonRpc: { methods } })).toThrow(
      'websocket key "orign" is not a key',
    )
    expect(define({ route: "/rpc/ws", method: "POST", websocket: {}, jsonRpc: { methods } })).toThrow(
      'websocket needs method "GET"',
    )
  })

  test("the documented forms are accepted", () => {
    expect(() => defineHandler({ route: "/rpc", method: "POST", jsonRpc: { methods: {} } })).not.toThrow()
    expect(() =>
      defineHandler({
        route: "/rpc/ws",
        websocket: { origin: "same", open() {}, close() {} },
        jsonRpc: { methods, maxBatchSize: 1 },
      }),
    ).not.toThrow()
  })

  test("OpenAPI lists no JSON-RPC route", async () => {
    const record = (path: string, handler: unknown, extra: Partial<LazyServerRoute["fn"]>): LazyServerRoute => ({
      name: path,
      path,
      method: "POST",
      fn: { id: path, name: path, file: "rpc.ts", export: "rpc", raw: true, ...extra },
      handler: async () => ({ default: handler as never }),
    })
    const document = await getOpenAPIDocument({
      routes: [
        record("/rpc", rpc, { jsonRpc: true }),
        record("/rpc/ws", rpcSocket, { jsonRpc: true, websocket: true }),
      ],
    })
    expect(document.paths).toEqual({})
  })
})

describe("jsonRpc at build", () => {
  const TIMEOUT = 60_000
  const H = `import { defineHandler } from "hamur/server";\n`
  const RPC = `${H}const add = defineHandler({ handler: (input) => input });
export const rpc = defineHandler({ route: "/rpc", jsonRpc: { methods: { add } } });
export const rpcSocket = defineHandler({ route: "/rpc/ws", websocket: { origin: "same" }, jsonRpc: { methods: { add } } });\n`
  const DOOR = { "server/index.ts": `export { rpc, rpcSocket } from "./rpc.ts";\n`, "server/rpc.ts": RPC }
  const apps: FakeApp[] = []

  afterEach(async () => {
    for (const app of apps.splice(0)) await app.cleanup()
  })

  async function appOf(files: Record<string, string>): Promise<FakeApp> {
    const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files })
    apps.push(app)
    await linkPackages(app.root)
    return app
  }

  const refusal = async (options: string) => {
    const app = await appOf({
      "server/index.ts": `export { rpc } from "./rpc.ts";\n`,
      "server/rpc.ts": `${H}export const rpc = defineHandler({ ${options} });\n`,
    })
    return createContext({ rootDir: app.root }).then(
      () => "",
      (error: Error) => error.message,
    )
  }

  test(
    "a jsonRpc route is one raw record, POST or a socket, with no stub and no id endpoint",
    async () => {
      const app = await appOf(DOOR)
      const hamur = await createContext({ rootDir: app.root })
      const records = hamur.serverRoutes
        .filter(({ fn }) => fn?.file.endsWith("rpc.ts"))
        .sort((a, b) => (a.path < b.path ? -1 : 1))
      expect(records.map(({ path, method, fn }) => [path, method, fn?.raw, fn?.jsonRpc, fn?.websocket])).toEqual([
        ["/rpc", "POST", true, true, undefined],
        ["/rpc/ws", "GET", true, true, true],
      ])
      expect(functionTableModule(doorFiles(hamur))).toBe("export default new Map();\n")
    },
    TIMEOUT,
  )

  test(
    "each misuse of jsonRpc is refused at build, with no module run",
    async () => {
      const refused = (text: string) => `server/rpc.ts: ${diagnostic("HAMUR_E1170", `export "rpc": ${text}`)}`
      const key = "jsonRpc: { methods: {} }"
      expect(await refusal(key)).toBe(refused(`jsonRpc needs a route`))
      for (const other of [
        "input: schema",
        "output: schema",
        "raw: true",
        "status: 201",
        "events: schema",
        "cache: {}",
        "prerender: true",
        "batch: true",
        "handler: () => 1",
      ]) {
        expect(await refusal(`route: "/rpc", ${other}, ${key}`)).toBe(
          refused(
            `jsonRpc cannot be used with handler, input, output, raw, status, events, cache, prerender, batch or live: its methods answer`,
          ),
        )
      }
      expect(await refusal(`route: "/rpc", method: "GET", ${key}`)).toBe(refused(`jsonRpc needs method "POST"`))
    },
    TIMEOUT,
  )

  test(
    "a client import of a JSON-RPC route fails naming it",
    async () => {
      const app = await appOf({
        ...DOOR,
        "app/pages/index.ts": `import { rpc } from "#server";\nexport default () => rpc.url;`,
      })
      const message = await createContext({ rootDir: app.root })
        .then(buildClient)
        .then(
          () => "",
          (error: AggregateError) => (error.errors ?? [error]).map(String).join("\n"),
        )
      expect(message).toContain(
        `app/pages/index.ts imports rpc from "#server", but it is a JSON-RPC route: it answers a URL, not a call`,
      )
    },
    TIMEOUT,
  )
})

function connect(url: string) {
  const ws = new WebSocket(url)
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
  const next = async () =>
    JSON.parse(messages.length ? messages.shift()! : await new Promise<string>((resolve) => waiting.push(resolve)))
  return { ws, opened, closed, next }
}

interface Served {
  origin: string
  app: ReturnType<typeof rpcApp>
  stop(): Promise<void>
}

const presets: Array<[string, () => Promise<Served>]> = [
  [
    "bun",
    async () => {
      const app = rpcApp()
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
      const app = rpcApp()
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
  describe(`the same methods over a WebSocket on the ${preset} preset`, () => {
    let served: Served
    beforeAll(async () => {
      served = await start()
    })
    afterAll(() => served.stop())

    const open = async () => {
      const client = connect(`ws://${served.origin}/rpc/ws`)
      await client.opened
      return client
    }
    const done = async (client: ReturnType<typeof connect>) => {
      client.ws.close(1000)
      await client.closed
    }

    test("one request per text frame, answered on the same peer; a batch answers in order without its notifications", async () => {
      const client = await open()
      client.ws.send(JSON.stringify(call("add", { a: 2, b: 3 }, "s")))
      expect(await client.next()).toEqual({ jsonrpc: "2.0", result: 5, id: "s" })
      client.ws.send(JSON.stringify([call("whoami", undefined, 1), note("echo"), call("echo", [true], 2)]))
      expect(await client.next()).toEqual([
        { jsonrpc: "2.0", result: "ada", id: 1 },
        { jsonrpc: "2.0", result: [true], id: 2 },
      ])
      await done(client)
    })

    test("a notification gets no frame back: the next frame answers the call after it", async () => {
      const client = await open()
      client.ws.send(JSON.stringify(note("add", { a: 1, b: 1 })))
      client.ws.send(JSON.stringify([note("echo"), note("echo")]))
      client.ws.send(JSON.stringify(call("echo", [1], "after")))
      expect(await client.next()).toEqual({ jsonrpc: "2.0", result: [1], id: "after" })
      await done(client)
    })

    test("a frame that is not JSON is -32700, a binary frame -32600, and the socket stays open", async () => {
      const client = await open()
      client.ws.send("{")
      expect(await client.next()).toEqual({ jsonrpc: "2.0", error: { code: -32700, message: "Parse error" }, id: null })
      client.ws.send(new TextEncoder().encode(JSON.stringify(call("echo", [1]))))
      expect(await client.next()).toEqual({
        jsonrpc: "2.0",
        error: { code: -32600, message: "Invalid Request" },
        id: null,
      })
      client.ws.send(JSON.stringify(call("echo", [2], 3)))
      expect(await client.next()).toEqual({ jsonrpc: "2.0", result: [2], id: 3 })
      await done(client)
    })

    test("errors: -32601, -32602 with issues, -32000 with data, -32603 masked after function:error and reported with phase function", async () => {
      served.app.hookedNames.splice(0)
      const client = await open()
      client.ws.send(
        JSON.stringify([
          call("nope", undefined, 1),
          call("add", { a: "x", b: 1 }, 2),
          call("taken", undefined, 3),
          call("boom", undefined, 4),
        ]),
      )
      expect(await client.next()).toEqual([
        { jsonrpc: "2.0", error: { code: -32601, message: "Method not found" }, id: 1 },
        {
          jsonrpc: "2.0",
          error: {
            code: -32602,
            message: "Invalid params",
            data: { issues: [{ path: ["a"], message: "a must be a number" }] },
          },
          id: 2,
        },
        {
          jsonrpc: "2.0",
          error: { code: -32000, message: "Taken", data: { status: 409, data: { field: "name" } } },
          id: 3,
        },
        { jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: 4 },
      ])
      expect(
        served.app.errors.filter(([, phase]) => phase === "function").map(([error]) => (error as Error).message),
      ).toContain('connect "postgres://app:s3cret@db"')
      expect([...served.app.hookedNames].sort()).toEqual(["add", "boom", "taken"])
      await done(client)
    })

    test("a GET method's memo lasts one frame: the next frame runs it again", async () => {
      const client = await open()
      client.ws.send(JSON.stringify(call("count", undefined, 1)))
      const first = (await client.next()).result as number
      client.ws.send(JSON.stringify(call("count", undefined, 2)))
      expect(await client.next()).toEqual({ jsonrpc: "2.0", result: first + 1, id: 2 })
      await done(client)
    })

    test("a method over the socket runs in the request context: useEvent() is the upgrade event", async () => {
      const client = await open()
      client.ws.send(JSON.stringify(call("whereami")))
      expect(await client.next()).toEqual({ jsonrpc: "2.0", result: "/rpc/ws", id: 1 })
      await done(client)
    })

    test("ctx.signal aborts when the peer closes on a route whose timeout armed a deadline on the upgrade", async () => {
      const client = connect(`ws://${served.origin}/rpc/timed`)
      await client.opened
      const started = new Promise<void>((resolve) => (holding = resolve))
      const abort = new Promise<void>((resolve) => (aborted = resolve))
      client.ws.send(JSON.stringify(call("hold")))
      await started
      client.ws.close(1000)
      await client.closed
      await abort
    })

    test("ctx.signal of a method called over the socket aborts when the peer closes", async () => {
      const client = await open()
      const started = new Promise<void>((resolve) => (holding = resolve))
      const abort = new Promise<void>((resolve) => (aborted = resolve))
      client.ws.send(JSON.stringify(call("hold")))
      await started
      client.ws.close(1000)
      await client.closed
      await abort
    })

    test("the socket route answers a plain request with 426, and the HTTP route serves POST beside it", async () => {
      expect((await fetch(`http://${served.origin}/rpc/ws`)).status).toBe(426)
      const response = await fetch(`http://${served.origin}/rpc`, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(call("add", { a: 4, b: 4 })),
      })
      expect(await response.json()).toEqual({ jsonrpc: "2.0", result: 8, id: 1 })
    })
  })
}

describe("the socket of the cloudflare object and the hook queue", () => {
  const frames = (socket: { sent: unknown[] }) => socket.sent.map((frame) => JSON.parse(String(frame)))

  test("on the event socketRoute builds for the object, a throw of a method with no handler-table row runs function:error and is masked, and useEvent() is that event", async () => {
    const app = rpcApp()
    const binding = (await app.handler.socketRoute("/rpc/object", new Request("http://localhost/rpc/object"), {}, {}))!
    const socket = {
      data: binding,
      sent: [] as unknown[],
      send(data: unknown) {
        socket.sent.push(data)
      },
      close() {},
    }
    const events = socketHandlers()
    await events.open(socket as unknown as PlatformSocket)
    await events.message(
      socket as unknown as PlatformSocket,
      JSON.stringify([call("hooked", undefined, 1), call("whereami", undefined, 2)]),
    )
    expect(frames(socket)).toEqual([
      [
        { jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: 1 },
        { jsonrpc: "2.0", result: "/rpc/object", id: 2 },
      ],
    ])
    expect(app.hookedNames).toEqual(["hooked"])
    expect(app.errors.map(([error, phase]) => [(error as Error).message, phase])).toEqual([["hooked raw", "function"]])
  })

  test(`a peer with ${MAX_QUEUED_MESSAGES} messages waiting on its hook queue is closed with 1008 at the next, which never reaches message`, async () => {
    let open: () => void = () => {}
    const blocked = new Promise<void>((resolve) => (open = resolve))
    const seen: unknown[] = []
    const closes: unknown[] = []
    const socket: PlatformSocket = {
      data: {
        hooks: { message: async (_peer, message) => (seen.push(message), blocked) },
        event: createEvent(new Request("http://localhost/ws")),
      },
      send() {},
      close: (...args) => void closes.push(args),
    }
    const events = socketHandlers()
    await events.open(socket)
    const queued = Array.from({ length: MAX_QUEUED_MESSAGES }, (_, index) => events.message(socket, String(index)))
    expect(closes).toEqual([])
    await events.message(socket, "over")
    expect(closes).toEqual([[1008, "too many queued messages"]])
    open()
    await Promise.all(queued)
    expect(seen).toHaveLength(MAX_QUEUED_MESSAGES)
    expect(seen).not.toContain("over")
  })
})
