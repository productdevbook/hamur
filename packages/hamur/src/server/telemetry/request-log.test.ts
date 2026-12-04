import { afterEach, expect, spyOn, test } from "bun:test"
import type { Loader, LoaderContext } from "../../app/loader.ts"
import type { LazyRoute } from "../../app/routes.ts"
import type { Logger, LogRecord, LogSink } from "../../log/index.ts"
import { createAppHandler, type AppHandlerOptions } from "../../runtime/handler.ts"
import { createEvent, useLogger, type HamurEvent } from "../event.ts"
import { eventHandler } from "../handler.ts"
import type { HamurServer } from "../plugin.ts"
import { rawRoutes, rootPlugins } from "../../../../../tests/utils/route.ts"

const typedLoad = <T>(load: Loader<T>) => load

const ENV = "HAMUR_REQUEST_LOG"
const saved = process.env[ENV]
afterEach(() => {
  if (saved === undefined) delete process.env[ENV]
  else process.env[ENV] = saved
})

const serverRoute = (name: string, path: string, run: (event: HamurEvent) => unknown) => ({
  name,
  path,
  handler: async () => ({ default: eventHandler(run) }),
})

const blog: LazyRoute = {
  name: "blog-slug",
  path: "/blog/:slug",
  children: [],
  component: async () => ({ default: "blog" }),
  loader: async () => ({ load: typedLoad((ctx: LoaderContext) => (ctx.event.log.info("loader ran"), {})) }),
}

function make(options: Partial<AppHandlerOptions> = {}) {
  const records: LogRecord[] = []
  let server: HamurServer | undefined
  const sink: LogSink = { write: (record) => void records.push(record) }
  const handler = createAppHandler({
    routes: [blog],
    adapter: { render: async () => ({ body: "page" }) },
    rootId: "r",
    errorPage: "E",
    server: { logFormat: false, requestLog: true },
    files: { read: async (path) => (path === "robots.txt" ? { open: () => "ok", size: 2, mtimeMs: 0 } : undefined) },
    serverRoutes: rawRoutes([
      serverRoute("health", "/health", () => "ok"),
      serverRoute("crash", "/api/crash", () => {
        throw new Error("crash")
      }),
    ]),
    serverRoot: rootPlugins([
      {
        name: "sink",
        load: async () => ({ default: (plugin: HamurServer) => void ((server = plugin), plugin.addLogSink(sink)) }),
      },
    ]),
    ...options,
  })
  const get = async (path: string, accept = "text/html") => {
    const response = await handler.fetch(new Request(`http://localhost${path}`, { headers: { accept } }))
    await response.arrayBuffer()
    return response
  }
  return {
    get,
    records,
    requests: () => records.filter((record) => record.fields?.method !== undefined),
    server: () => server!,
    handler,
  }
}

test("GET /blog/a?token=x logs one record with the route, the duration and the request id; the loader's record carries the same id", async () => {
  const { get, records, requests } = make()
  const response = await get("/blog/a?token=x")
  const [record] = requests()
  expect(requests()).toHaveLength(1)
  expect(record!.level).toBe("info")
  expect(record!.msg).toMatch(/^GET \/blog\/a 200 \d+(\.\d)?ms$/)
  expect(record!.fields).toEqual({
    method: "GET",
    path: "/blog/a",
    status: 200,
    duration: expect.any(Number),
    route: "/blog/:slug",
  })
  expect(record!.msg).toBe(`GET /blog/a 200 ${record!.fields!.duration}ms`)
  expect(record!.bindings).toEqual({ reqId: response.headers.get("x-request-id"), name: "hamur" })
  const loader = records.find((entry) => entry.msg === "loader ran")!
  expect(loader.bindings).toEqual({ reqId: response.headers.get("x-request-id") })
})

test("query: true logs the query with redacted values", async () => {
  const { get, requests } = make({ server: { logFormat: false, requestLog: { query: true } } })
  await get("/blog/a?token=x&page=2&api_key=k")
  expect(requests()[0]!.fields!.path).toBe("/blog/a?token=[redacted]&page=2&api_key=[redacted]")
  expect(requests()[0]!.msg).toStartWith("GET /blog/a?token=[redacted]&page=2&api_key=[redacted] 200 ")
})

test("a 404 is warn and a thrown 500 is error", async () => {
  const { get, requests } = make()
  await get("/missing", "application/json")
  const error = spyOn(console, "error").mockImplementation(() => {})
  await get("/api/crash", "application/json").finally(() => error.mockRestore())
  expect(requests().map((record) => [record.level, record.fields!.status])).toEqual([
    ["warn", 404],
    ["error", 500],
  ])
})

test("a public file is logged only with assets: true, and skip leaves a path out", async () => {
  const quiet = make({ server: { logFormat: false, requestLog: { skip: ["/health"] } } })
  await quiet.get("/robots.txt")
  await quiet.get("/health")
  expect(quiet.requests()).toEqual([])
  const assets = make({ server: { logFormat: false, requestLog: { assets: true } } })
  await assets.get("/robots.txt")
  await assets.get("/health")
  expect(assets.requests().map((record) => record.fields!.path)).toEqual(["/robots.txt", "/health"])
})

test("the request log is on in dev, HAMUR_REQUEST_LOG=0 turns it off and =1 turns it on in a build", async () => {
  const devDefault = make({ dev: true, server: { logFormat: false } })
  await devDefault.get("/health")
  expect(devDefault.requests()).toHaveLength(1)
  process.env[ENV] = "0"
  const off = make({ dev: true, server: { logFormat: false } })
  await off.get("/health")
  expect(off.requests()).toEqual([])
  const build = make({ server: { logFormat: false } })
  await build.get("/health")
  expect(build.requests()).toEqual([])
  process.env[ENV] = "1"
  const on = make({ server: { logFormat: false } })
  await on.get("/health")
  expect(on.requests()).toHaveLength(1)
})

test("useLogger() is the server logger and useLogger(event) is event.log", async () => {
  const { get, server, records } = make()
  await get("/health")
  expect(useLogger()).toBe(server().log)
  const event = createEvent(new Request("http://localhost/"))
  expect(useLogger(event)).toBe(event.log)
  useLogger().info("from the server logger")
  expect(records.at(-1)!).toMatchObject({ msg: "from the server logger", bindings: {} })
  const typed: Logger = useLogger()
  const fromEvent: (event: HamurEvent) => HamurEvent["log"] = useLogger
  const same: ReturnType<typeof useLogger> extends Logger
    ? Logger extends ReturnType<typeof useLogger>
      ? true
      : false
    : false = true
  expect([typed.level, fromEvent(event), same]).toEqual(["info", event.log, true])
})
