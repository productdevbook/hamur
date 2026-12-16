import { join } from "node:path"
import { AsyncLocalStorage } from "node:async_hooks"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import type { LogRecord } from "../../log/index.ts"
import { resolveCsp } from "../../config/defaults.ts"
import { createAppHandler, type AppHandlerOptions } from "../../runtime/handler.ts"
import type { ClientReport } from "../../shared/client-reports.ts"
import type { HamurServer } from "../plugin.ts"
import { createClientReports, type ClientReportsSetting } from "./client-reports.ts"
import { createServerMetrics, type MetricsSnapshot } from "./metrics.ts"
import type { ReadonlySpan } from "./trace.ts"
import type { RequestStore } from "../context.ts"
import { rootPlugins } from "../../../../../tests/utils/route.ts"
import { createApp, serveOutput, type ServedOutput, type FakeApp } from "../../../../../tests/utils/app.ts"
import { build } from "../../build/build.ts"
import { createContext } from "../../build/context.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../config/use.ts"))

const TRACEPARENT = "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01"
const setting: ClientReportsSetting = { path: "/_hamur/reports", errors: true, vitals: true, maxPerPage: 10 }

const error = (patch: Record<string, unknown> = {}) => ({
  type: "error",
  message: "boom",
  source: "render",
  route: "home",
  path: "/about",
  time: 1,
  ...patch,
})
const navigation = (patch: Record<string, unknown> = {}) => ({
  type: "navigation",
  from: "/a",
  to: "/about",
  route: "about",
  duration: 412,
  dataMs: 30,
  chunkMs: 12,
  renderMs: 8,
  time: 1,
  buildId: "b1",
  ...patch,
})
const vital = (patch: Record<string, unknown> = {}) => ({
  type: "vital",
  name: "LCP",
  value: 1834.4,
  rating: "good",
  route: "about",
  path: "/about",
  navigationType: "navigate",
  ...patch,
})

function setup(options: Partial<AppHandlerOptions> = {}, reports: Partial<ClientReportsSetting> | false = {}) {
  const records: LogRecord[] = []
  const hooked: Array<[ClientReport, string]> = []
  const spans: ReadonlySpan[] = []
  const snapshots: MetricsSnapshot[] = []
  const plugin = {
    name: "memory",
    load: async () => ({
      default: (server: HamurServer) => {
        server.addLogSink({ write: (record) => void records.push(record) })
        server.addSpanExporter({ export: async (batch) => void spans.push(...batch) })
        server.addMetricExporter({ export: async (snapshot) => void snapshots.push(snapshot) })
        server.hooks.hook("client:report", (report, event) => void hooked.push([report, event.request.url]))
      },
    }),
  }
  const handler = createAppHandler({
    routes: [{ name: "about", path: "/about", children: [], component: async () => ({ default: "about" }) }],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    createClientReports,
    server: { clientReports: reports === false ? false : { ...setting, ...reports } },
    ...options,
    serverRoot: [...rootPlugins([plugin as never]), ...(options.serverRoot ?? [])],
  })
  const post = (body: unknown, headers: Record<string, string> = {}, path = "/_hamur/reports") =>
    handler.fetch(
      new Request(`http://localhost${path}`, {
        method: "POST",
        headers: { "content-type": "text/plain", ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    )
  const clientRecords = () => records.filter((record) => record.bindings.name === "client")
  return { handler, post, records, clientRecords, hooked, spans, snapshots }
}

test("a valid body answers 204, calls client:report per report and logs an error at error and a vital at info", async () => {
  const { post, hooked, clientRecords } = setup()
  const response = await post({ reports: [error(), vital()] })
  expect(response.status).toBe(204)
  expect(hooked.map(([report]) => report.type)).toEqual(["error", "vital"])
  const [errorRecord, vitalRecord] = clientRecords()
  expect(errorRecord).toMatchObject({
    level: "error",
    msg: "boom",
    fields: { source: "render", route: "home", path: "/about" },
  })
  expect(vitalRecord).toMatchObject({ level: "info", msg: "LCP 1834ms good /about" })
})

test("a cross-site request is 403, a body over 16384 bytes 413, other content types 415, other methods 405", async () => {
  const { post, handler, hooked, clientRecords } = setup()
  expect((await post({ reports: [error()] }, { "sec-fetch-site": "cross-site" })).status).toBe(403)
  expect((await post({ reports: [error()] }, { "sec-fetch-site": "same-origin" })).status).toBe(204)
  expect((await post({ reports: [error({ stack: "s".repeat(16384) })] })).status).toBe(413)
  expect((await post("x".repeat(16384))).status).toBe(400)
  expect((await post("x".repeat(16385))).status).toBe(413)
  expect((await post({ reports: [error()] }, { "content-type": "text/html" })).status).toBe(415)
  const get = await handler.fetch(new Request("http://localhost/_hamur/reports"))
  expect(get.status).toBe(405)
  expect(get.headers.get("allow")).toBe("POST")
  expect(hooked).toHaveLength(1)
  expect(clientRecords()).toHaveLength(1)
})

test("21 reports, a non-array, an invalid entry and an unknown type are 400 with no hook call and no log", async () => {
  const { post, hooked, clientRecords } = setup()
  expect((await post({ reports: Array.from({ length: 21 }, () => error()) })).status).toBe(400)
  expect((await post({ reports: [] })).status).toBe(400)
  expect((await post({ reports: error() })).status).toBe(400)
  expect((await post({ reports: [error({ type: "other" })] })).status).toBe(400)
  expect((await post({ reports: [error(), error({ source: "nowhere" })] })).status).toBe(400)
  expect((await post({ reports: [vital({ name: "FID" })] })).status).toBe(400)
  expect((await post({ reports: [vital({ value: "1" })] })).status).toBe(400)
  expect((await post("{not json")).status).toBe(400)
  expect((await post("null")).status).toBe(400)
  expect((await post({ reports: [error()] })).status).toBe(204)
  expect(hooked).toHaveLength(1)
  expect(clientRecords()).toHaveLength(1)
})

test("unknown fields are dropped, strings are cut, the query is cut off a path, and control characters cannot forge a log line", async () => {
  const { post, hooked, clientRecords } = setup()
  await post({
    reports: [
      error({
        message: `${"m".repeat(5000)}`,
        extra: "x",
        path: "/p?token=1#h",
        stack: `a\nb${"s".repeat(5000)}`,
        status: 99,
      }),
      error({ message: "line\n[hamur] forged\u001b[31m", status: 404 }),
    ],
  })
  const [first, second] = hooked.map(([report]) => report as Extract<ClientReport, { type: "error" }>)
  expect(first!.message).toHaveLength(1000)
  expect(first!.path).toBe("/p")
  expect(first!.stack).toHaveLength(4000)
  expect(first!.stack!.startsWith("a\\nb")).toBe(true)
  expect("extra" in first!).toBe(false)
  expect("status" in first!).toBe(false)
  expect(second).toMatchObject({ message: "line\\n[hamur] forged [31m", status: 404 })
  expect(clientRecords().every((record) => !/[\n\u001b]/.test(record.msg))).toBe(true)
})

test("the 101st report in one second is dropped and counted at debug, and the window rolls with the clock", () => {
  let now = 5000
  const logged: string[] = []
  let hooked = 0
  const log = {
    child: () => ({ error() {}, info() {}, debug: (message: string) => void logged.push(message) }),
  } as never
  const reports = createClientReports(setting, {
    baseURL: "/",
    log,
    event: () => ({}) as never,
    hook: async () => void hooked++,
    onHookError() {},
    tracer: () => undefined,
    now: () => now,
  })
  const request = () =>
    new Request("http://localhost/_hamur/reports", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ reports: Array.from({ length: 20 }, () => vital()) }),
    })
  return (async () => {
    for (let i = 0; i < 5; i++) await reports.handle(request())
    expect(logged).toEqual([])
    expect(hooked).toBe(100)
    await reports.handle(request())
    expect(hooked).toBe(100)
    expect(logged).toEqual(["dropped 20 client reports over 100 per second"])
    now += 1000
    await reports.handle(request())
    expect(hooked).toBe(120)
    expect(logged).toHaveLength(1)
  })()
})

test("errors: false and vitals: false drop that kind and still answer 204", async () => {
  const off = setup({}, { errors: false })
  expect((await off.post({ reports: [error(), vital()] })).status).toBe(204)
  expect(off.hooked.map(([report]) => report.type)).toEqual(["vital"])
  const none = setup({}, { vitals: false })
  await none.post({ reports: [error(), vital()] })
  expect(none.hooked.map(([report]) => report.type)).toEqual(["error"])
})

test("path changes the route, baseURL prefixes it, and with the feature off the route is a 404", async () => {
  const moved = setup({ baseURL: "/app/" }, { path: "/r" })
  expect((await moved.post({ reports: [error()] }, {}, "/app/r")).status).toBe(204)
  expect((await moved.post({ reports: [error()] }, {}, "/_hamur/reports")).status).not.toBe(204)
  const off = setup({}, false)
  expect((await off.post({ reports: [error()] })).status).toBe(404)
  const bare = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "x" }) },
    rootId: "r",
    server: { clientReports: { ...setting } },
  })
  expect(
    (await bare.fetch(new Request("http://localhost/_hamur/reports", { method: "POST", body: "{}" }))).status,
  ).toBe(404)
})

test("with metrics on a vital lands in hamur.web_vitals, and a route the app does not have is recorded as unknown", async () => {
  const { post, handler, snapshots } = setup({
    createMetrics: createServerMetrics,
    server: { clientReports: { ...setting }, metrics: true },
  })
  await post({
    reports: [
      vital(),
      vital({ name: "CLS", value: 0.05, route: "made-up-1" }),
      vital({ name: "LCP", value: 5000, rating: "poor", route: "made-up-2" }),
    ],
  })
  await handler.close()
  const metric = snapshots[0]!.metrics.find((entry) => entry.name === "hamur.web_vitals")!
  const points = metric.points.map((point) => [point.attributes, point.count, point.sum])
  expect(points).toEqual([
    [{ vital: "LCP", route: "about", rating: "good" }, 1, 1.8344],
    [{ vital: "CLS", route: "unknown", rating: "good" }, 1, 0.05],
    [{ vital: "LCP", route: "unknown", rating: "poor" }, 1, 5],
  ])
})

test("with tracing on an error report with a traceparent becomes a client error span in that trace", async () => {
  const { post, handler, spans } = setup({
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    server: { clientReports: { ...setting }, tracing: { sample: 1 } },
  })
  await post({
    reports: [
      error({ traceparent: TRACEPARENT, stack: "Error\n    at x" }),
      error({ message: "no trace" }),
      error({ message: "bad", traceparent: "00-zz" }),
    ],
  })
  await handler.close()
  const found = spans.filter((span) => span.name === "client error")
  expect(found).toHaveLength(1)
  expect(found[0]).toMatchObject({
    traceId: "0af7651916cd43dd8448eb211c80319c",
    parentSpanId: "b7ad6b7169203331",
    kind: "internal",
    status: { code: "error" },
  })
  expect(found[0]!.events[0]).toMatchObject({
    name: "exception",
    attributes: { "exception.message": "boom", "exception.stacktrace": "Error\\n    at x" },
  })
  expect(spans.some((span) => span.kind === "server")).toBe(false)
})

test("a trace report exports its valid spans with hamur.client, drops invalid ones and is ignored without traces: true", async () => {
  const trace = "0af7651916cd43dd8448eb211c80319c"
  const span = (patch: Record<string, unknown> = {}) => ({
    traceId: trace,
    spanId: "1111111111111111",
    parentSpanId: "b7ad6b7169203331",
    name: "navigate /about",
    start: 1000,
    end: 1400,
    ...patch,
  })
  const body = {
    reports: [
      {
        type: "trace",
        spans: [
          span(),
          span({ spanId: "2222222222222222", parentSpanId: "1111111111111111", name: "chunk about.js" }),
          span({ spanId: "NOPE" }),
          span({ end: 10 }),
          span({ name: "x".repeat(257) }),
          span({ traceId: "0".repeat(32) }),
        ],
      },
    ],
  }
  const on = setup({
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    server: { clientReports: { ...setting, traces: true }, tracing: { sample: 1 } },
  })
  expect((await on.post(body)).status).toBe(204)
  await on.handler.close()
  expect(
    on.spans.map((found) => [
      found.name,
      found.kind,
      found.traceId,
      found.parentSpanId,
      found.startTime,
      found.endTime,
      found.attributes,
    ]),
  ).toEqual([
    ["navigate /about", "client", trace, "b7ad6b7169203331", 1000, 1400, { "hamur.client": true }],
    ["chunk about.js", "client", trace, "1111111111111111", 1000, 1400, { "hamur.client": true }],
  ])
  const off = setup({
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    server: { clientReports: { ...setting }, tracing: { sample: 1 } },
  })
  expect((await off.post(body)).status).toBe(204)
  await off.handler.close()
  expect(off.spans).toEqual([])
  expect((await setup().post({ reports: [{ type: "trace", spans: "x" }] })).status).toBe(400)
})

test("a failing hook is reported and does not fail the request", async () => {
  const plugin = {
    name: "bad",
    load: async () => ({
      default: (server: HamurServer) =>
        void server.hooks.hook("client:report", () => Promise.reject(new Error("hook broke"))),
    }),
  }
  const { post, clientRecords } = setup({ serverRoot: rootPlugins([plugin as never]) })
  expect((await post({ reports: [error()] })).status).toBe(204)
  expect(clientRecords()).toHaveLength(1)
})

test("a navigation report is logged as navigation /a → /b, loses query and hash, needs non-negative times and is dropped with navigations: false", async () => {
  const { post, hooked, clientRecords } = setup()
  expect(
    (await post({ reports: [navigation({ from: "/a?token=1#x", to: "/about?q=secret", duration: 411.6, extra: 1 })] }))
      .status,
  ).toBe(204)
  expect(hooked[0]![0]).toEqual({
    type: "navigation",
    from: "/a",
    to: "/about",
    route: "about",
    duration: 412,
    dataMs: 30,
    chunkMs: 12,
    renderMs: 8,
    time: 1,
    buildId: "b1",
  })
  expect(clientRecords()[0]).toMatchObject({
    level: "info",
    msg: "navigation /a → /about 412ms",
    fields: { route: "about", clientTime: 1 },
  })
  for (const bad of [{ duration: -1 }, { dataMs: Number.NaN }, { to: 1 }, { chunkMs: "3" }])
    expect((await post({ reports: [navigation(bad)] })).status).toBe(400)
  const off = setup({}, { navigations: false })
  expect((await off.post({ reports: [navigation(), error()] })).status).toBe(204)
  expect(off.hooked.map(([report]) => report.type)).toEqual(["error"])
})

test("with metrics on a navigation lands in hamur.client_navigation in ms, an unknown route as unknown", async () => {
  const { post, handler, snapshots } = setup({
    createMetrics: createServerMetrics,
    server: { clientReports: { ...setting }, metrics: true },
  })
  await post({ reports: [navigation(), navigation({ route: "made-up", duration: 90 })] })
  await handler.close()
  const metric = snapshots[0]!.metrics.find((entry) => entry.name === "hamur.client_navigation")!
  expect(metric.unit).toBe("ms")
  expect(metric.points.map((point) => [point.attributes, point.count, point.sum])).toEqual([
    [{ route: "about" }, 1, 412],
    [{ route: "unknown" }, 1, 90],
  ])
})

const violation = (patch: Record<string, unknown> = {}) => ({
  type: "csp-violation",
  age: 10,
  url: "https://app.example/about?token=secret",
  user_agent: "Mozilla/5.0",
  body: {
    documentURL: "https://app.example/about?token=secret#top",
    referrer: "",
    blockedURL: "https://evil.example/x.js",
    effectiveDirective: "script-src-elem",
    originalPolicy: "script-src 'self'; report-uri /_hamur/reports; report-to hamur",
    sourceFile: "https://app.example/about",
    sample: "",
    disposition: "enforce",
    statusCode: 200,
    lineNumber: 1,
    columnNumber: 1,
    ...patch,
  },
})
const legacy = (patch: Record<string, unknown> = {}) => ({
  "csp-report": {
    "document-uri": "https://app.example/about?token=secret",
    referrer: "",
    "violated-directive": "script-src-elem",
    "effective-directive": "script-src-elem",
    "original-policy": "script-src 'self'; report-uri /_hamur/reports",
    disposition: "report",
    "blocked-uri": "inline",
    "status-code": 200,
    "script-sample": "alert(1)",
    ...patch,
  },
})
const REPORTS_JSON = { "content-type": "application/reports+json" }
const CSP_REPORT = { "content-type": "application/csp-report" }
const cspSetup = (options: Partial<AppHandlerOptions> = {}) => {
  const context = setup({ ...options, server: { csp: resolveCsp({ report: true }), ...options.server } })
  return { ...context, cspRecords: () => context.records.filter((record) => record.bindings.name === "csp") }
}

test("an application/reports+json CSP report is logged once at warn with blockedURL and its document without the query, and client:report sees type csp", async () => {
  const { post, hooked, cspRecords, clientRecords } = cspSetup()
  expect((await post([violation()], REPORTS_JSON)).status).toBe(204)
  expect(hooked.map(([report]) => report)).toEqual([
    {
      type: "csp",
      effectiveDirective: "script-src-elem",
      blockedURL: "https://evil.example/x.js",
      documentURL: "https://app.example/about",
      disposition: "enforce",
    },
  ])
  expect(cspRecords()).toHaveLength(1)
  expect(cspRecords()[0]).toMatchObject({
    level: "warn",
    msg: "script-src-elem blocked https://evil.example/x.js on https://app.example/about",
    fields: {
      effectiveDirective: "script-src-elem",
      blockedURL: "https://evil.example/x.js",
      documentURL: "https://app.example/about",
    },
  })
  expect(JSON.stringify(cspRecords())).not.toContain("secret")
  expect(clientRecords()).toHaveLength(0)
})

test("an application/csp-report body is read from its csp-report object, with its sample", async () => {
  const { post, hooked, cspRecords } = cspSetup()
  expect((await post(legacy(), CSP_REPORT)).status).toBe(204)
  expect(hooked[0]![0]).toEqual({
    type: "csp",
    effectiveDirective: "script-src-elem",
    blockedURL: "inline",
    documentURL: "https://app.example/about",
    disposition: "report",
    sample: "alert(1)",
  })
  expect(cspRecords()).toHaveLength(1)
  expect(cspRecords()[0]).toMatchObject({ level: "warn", fields: { blockedURL: "inline" } })
  const old = cspSetup()
  expect(
    (await old.post(legacy({ "effective-directive": undefined, "violated-directive": "img-src 'self'" }), CSP_REPORT))
      .status,
  ).toBe(204)
  expect(old.hooked[0]![0]).toMatchObject({ effectiveDirective: "img-src" })
})

test("a CSP report is accepted cross-site and with server.clientReports off; client reports there are 415", async () => {
  const { post, hooked } = cspSetup()
  expect((await post([violation()], { ...REPORTS_JSON, "sec-fetch-site": "cross-site" })).status).toBe(204)
  expect((await post(legacy(), { ...CSP_REPORT, "sec-fetch-site": "same-site" })).status).toBe(204)
  expect((await post({ reports: [error()] })).status).toBe(415)
  expect((await post({ reports: [error()] }, { "sec-fetch-site": "cross-site" })).status).toBe(403)
  expect(hooked.map(([report]) => report.type)).toEqual(["csp", "csp"])
  const both = cspSetup({ server: { clientReports: { ...setting } } })
  expect((await both.post({ reports: [error()] })).status).toBe(204)
  expect((await both.post([violation()], REPORTS_JSON)).status).toBe(204)
  expect(both.hooked.map(([report]) => report.type)).toEqual(["error", "csp"])
})

test("a CSP body above 16384 bytes is 413; malformed JSON and other shapes are 400 with no hook call and no log", async () => {
  const { post, hooked, cspRecords } = cspSetup()
  expect((await post([violation({ sample: "s".repeat(16384) })], REPORTS_JSON)).status).toBe(413)
  expect(
    (await post(legacy({ "script-sample": "s".repeat(16384) }), { ...CSP_REPORT, "sec-fetch-site": "cross-site" }))
      .status,
  ).toBe(413)
  for (const body of [
    "{",
    "null",
    "[]",
    JSON.stringify(Array.from({ length: 21 }, () => violation())),
    JSON.stringify({ reports: [violation()] }),
    JSON.stringify([{ ...violation(), type: "deprecation" }]),
    JSON.stringify([violation({ effectiveDirective: 1 })]),
    JSON.stringify([violation({ disposition: "block" })]),
    JSON.stringify([null]),
  ]) {
    expect((await post(body, REPORTS_JSON)).status).toBe(400)
  }
  for (const body of [
    "{",
    "[]",
    JSON.stringify({}),
    JSON.stringify(legacy({ "document-uri": 3 })),
    JSON.stringify({ "csp-report": "x" }),
  ])
    expect((await post(body, CSP_REPORT)).status).toBe(400)
  expect(hooked).toHaveLength(0)
  expect(cspRecords()).toHaveLength(0)
})

test("CSP text is cut and cleaned before the log, and without server.csp.report the CSP types are 415", async () => {
  const { post, hooked, cspRecords } = cspSetup()
  expect(
    (
      await post(
        [violation({ blockedURL: "https://evil.example/\nforged\u001b[31m", sample: "x".repeat(400) })],
        REPORTS_JSON,
      )
    ).status,
  ).toBe(204)
  expect(cspRecords()[0]!.msg).not.toMatch(/[\n\u001b]/)
  expect((hooked[0]![0] as { sample: string }).sample).toHaveLength(256)
  const off = setup()
  expect((await off.post([violation()], REPORTS_JSON)).status).toBe(415)
  expect((await off.post(legacy(), CSP_REPORT)).status).toBe(415)
})

test("blockedURL loses its query and fragment like documentURL, and a keyword stays as sent", async () => {
  const { post, hooked, cspRecords } = cspSetup()
  expect(
    (
      await post(
        [
          violation({ blockedURL: "https://app.example/api/avatar?sig=SECRET#x", effectiveDirective: "img-src" }),
          violation({ blockedURL: "inline" }),
          violation({ blockedURL: "eval" }),
          violation({ blockedURL: "data" }),
        ],
        REPORTS_JSON,
      )
    ).status,
  ).toBe(204)
  expect(hooked.map(([report]) => (report as { blockedURL: string }).blockedURL)).toEqual([
    "https://app.example/api/avatar",
    "inline",
    "eval",
    "data",
  ])
  expect(JSON.stringify(cspRecords())).not.toContain("SECRET")
  expect((await post(legacy({ "blocked-uri": "wss://live.example/socket?token=SECRET" }), CSP_REPORT)).status).toBe(204)
  expect(hooked.at(-1)![0]).toMatchObject({ blockedURL: "wss://live.example/socket" })
})

test("a csp-report body without disposition takes the server's mode: report under reportOnly or hamur dev, else enforce", async () => {
  const bare = legacy({ disposition: undefined })
  const enforced = cspSetup()
  await enforced.post(bare, CSP_REPORT)
  expect(enforced.hooked[0]![0]).toMatchObject({ disposition: "enforce" })
  const reportOnly = cspSetup({ server: { csp: resolveCsp({ report: true, reportOnly: true }) } })
  await reportOnly.post(bare, CSP_REPORT)
  expect(reportOnly.hooked[0]![0]).toMatchObject({ disposition: "report" })
  const dev = cspSetup({ dev: true })
  await dev.post(bare, CSP_REPORT)
  expect(dev.hooked[0]![0]).toMatchObject({ disposition: "report" })
  await reportOnly.post(legacy({ disposition: "enforce" }), CSP_REPORT)
  expect(reportOnly.hooked[1]![0]).toMatchObject({ disposition: "enforce" })
})

test("CSP reports have their own 100-per-second budget, so a flood of them leaves the client reports' budget whole", async () => {
  const logged: string[] = []
  const hooked: string[] = []
  const child = { error() {}, info() {}, warn() {}, debug: (message: string) => void logged.push(message) }
  const log = { child: () => child } as never
  const reports = createClientReports(setting, {
    baseURL: "/",
    csp: true,
    log,
    event: () => ({}) as never,
    hook: async (report) => void hooked.push(report.type),
    onHookError() {},
    tracer: () => undefined,
    now: () => 5000,
  })
  const request = (body: unknown, type: string) =>
    new Request("http://localhost/_hamur/reports", {
      method: "POST",
      headers: { "content-type": type },
      body: JSON.stringify(body),
    })
  for (let i = 0; i < 6; i++)
    await reports.handle(
      request(
        Array.from({ length: 20 }, () => violation()),
        "application/reports+json",
      ),
    )
  expect(hooked.filter((type) => type === "csp")).toHaveLength(100)
  expect(logged).toContain("dropped 20 CSP reports over 100 per second")
  for (let i = 0; i < 5; i++)
    await reports.handle(request({ reports: Array.from({ length: 20 }, () => vital()) }, "text/plain"))
  expect(hooked.filter((type) => type === "vital")).toHaveLength(100)
  expect(logged.filter((line) => line.includes("client reports"))).toEqual([])
})

test("with server.csp.report a failing hook is reported and the CSP report is still logged", async () => {
  const plugin = {
    name: "bad",
    load: async () => ({
      default: (server: HamurServer) =>
        void server.hooks.hook("client:report", () => Promise.reject(new Error("hook broke"))),
    }),
  }
  const { post, cspRecords } = cspSetup({ serverRoot: rootPlugins([plugin as never]) })
  expect((await post([violation()], REPORTS_JSON)).status).toBe(204)
  expect(cspRecords()).toHaveLength(1)
})

for (const runtime of ["bun", "node"] as const) {
  describe(`server.csp.report in a ${runtime} build without server.clientReports`, () => {
    let app: FakeApp
    let served: ServedOutput

    beforeAll(async () => {
      app = await createApp(
        { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}", server: { csp: { report: true } } }));`,
      )
      await build(await createContext({ rootDir: app.root }))
      served = await serveOutput(app.root, runtime)
    }, 30_000)

    afterAll(async () => {
      await served?.stop()
      await app?.cleanup()
    })

    test("a page sends report-uri, report-to and Reporting-Endpoints, and a posted report is one JSON warn line with blockedURL", async () => {
      const page = await fetch(served.origin, { headers: { accept: "text/html" } })
      expect(page.headers.get("content-security-policy")).toEndWith("; report-uri /_hamur/reports; report-to hamur")
      expect(page.headers.get("reporting-endpoints")).toBe('hamur="/_hamur/reports"')
      await page.text()
      const response = await fetch(`${served.origin}/_hamur/reports`, {
        method: "POST",
        headers: { ...REPORTS_JSON, "sec-fetch-site": "cross-site" },
        body: JSON.stringify([violation()]),
      })
      expect(response.status).toBe(204)
      expect(
        (
          await fetch(`${served.origin}/_hamur/reports`, {
            method: "POST",
            headers: CSP_REPORT,
            body: "x".repeat(16385),
          })
        ).status,
      ).toBe(413)
      const records = () =>
        served
          .output()
          .split("\n")
          .filter((line) => line.startsWith("{"))
          .map((line) => JSON.parse(line) as Record<string, unknown>)
          .filter((record) => record.name === "csp")
      const deadline = performance.now() + 5000
      while (records().length === 0 && performance.now() < deadline) await Bun.sleep(25)
      expect(records()).toHaveLength(1)
      expect(records()[0]).toMatchObject({
        level: "warn",
        effectiveDirective: "script-src-elem",
        blockedURL: "https://evil.example/x.js",
        documentURL: "https://app.example/about",
      })
    })
  })
}

test("a chunks report reaches the hook and the log only with chunks on, and a bad file name is 400", async () => {
  const chunks = (patch: Record<string, unknown> = {}) => ({
    type: "chunks",
    route: "about",
    path: "/about",
    chunks: ["0123456789abcdef.js"],
    buildId: "b1",
    ...patch,
  })
  const off = setup()
  expect((await off.post({ reports: [chunks()] })).status).toBe(204)
  expect(off.hooked).toHaveLength(0)
  expect(off.clientRecords()).toHaveLength(0)
  const on = setup({}, { chunks: true })
  expect((await on.post({ reports: [chunks(), vital()] })).status).toBe(204)
  expect(on.hooked.map(([report]) => report)).toEqual([
    { type: "chunks", route: "about", path: "/about", chunks: ["0123456789abcdef.js"], buildId: "b1" },
    expect.objectContaining({ type: "vital" }),
  ])
  expect(on.clientRecords()[0]).toMatchObject({ level: "info", msg: "chunks /about 0123456789abcdef.js" })
  expect((await on.post({ reports: [chunks({ chunks: ["../x.js"] })] })).status).toBe(400)
  expect((await on.post({ reports: [chunks({ chunks: "a.js" })] })).status).toBe(400)
})
