import { afterEach, beforeEach, expect, test } from "bun:test"
import { createHooks } from "../hooks/index.ts"
import type { ClientReport } from "../shared/client-reports.ts"
import { setLogReporter } from "./client-log.ts"
import { installChunkReports } from "./client-chunks.ts"
import { installTraceReports } from "./client-traces.ts"
import { installClientReports, type ClientReportsOptions } from "./client-reports.ts"
import { rate } from "./web-vitals.ts"
import { createError } from "./error.ts"
import type { AppHooks } from "./hooks.ts"
import { setNavigationTiming } from "./navigation.ts"
import { setTiming, timedRead } from "./timing.ts"
import { createTiming, marks } from "../adapter/timing.ts"

type Entry = Record<string, unknown>
const g = globalThis as Record<string, unknown>
const KEYS = [
  "PerformanceObserver",
  "addEventListener",
  "document",
  "location",
  "navigator",
  "fetch",
  "setTimeout",
  "clearTimeout",
  "Math",
]
let saved: Record<string, unknown>
let listeners: Map<string, Array<(event?: unknown) => void>>
let observers: Map<string, { callback: (list: { getEntries(): Entry[] }) => void; init: Record<string, unknown> }>
let buffered: Map<string, Entry[]>
let beacons: Array<{ path: string; body: Blob }>
let fetched: Array<{ path: string; init: RequestInit }>
let timers: Array<{ fn: () => void; ms: number; live: boolean }>
let visibility: string
let random: number

beforeEach(() => {
  saved = Object.fromEntries(KEYS.map((key) => [key, g[key]]))
  listeners = new Map()
  observers = new Map()
  buffered = new Map()
  beacons = []
  fetched = []
  timers = []
  visibility = "visible"
  random = 0
  class FakeObserver {
    static supportedEntryTypes = ["largest-contentful-paint", "paint", "navigation", "layout-shift", "event"]
    constructor(private callback: (list: { getEntries(): Entry[] }) => void) {}
    observe(init: { type: string } & Record<string, unknown>) {
      observers.set(init.type, { callback: this.callback, init })
      const entries = buffered.get(init.type)
      if (entries) this.callback({ getEntries: () => entries })
    }
  }
  g.PerformanceObserver = FakeObserver
  g.addEventListener = (type: string, fn: (event?: unknown) => void) =>
    void listeners.set(type, [...(listeners.get(type) ?? []), fn])
  g.document = {
    get visibilityState() {
      return visibility
    },
    querySelector: () => ({ content: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01" }),
  }
  g.location = { pathname: "/about" }
  g.navigator = { sendBeacon: (path: string, body: Blob) => (beacons.push({ path, body }), true) }
  g.fetch = (path: string, init: RequestInit) => (
    fetched.push({ path, init }),
    Promise.resolve(new Response(null, { status: 204 }))
  )
  g.setTimeout = (fn: () => void, ms: number) => {
    timers.push({ fn, ms, live: true })
    return timers.length - 1
  }
  g.clearTimeout = (id?: number) => {
    if (id !== undefined && timers[id]) timers[id]!.live = false
  }
  g.Math = Object.create(Math, { random: { value: () => random } })
})

afterEach(() => {
  for (const key of KEYS) g[key] = saved[key]
  setLogReporter(undefined)
})

const options = (patch: Partial<ClientReportsOptions> = {}): ClientReportsOptions => ({
  path: "/_hamur/reports",
  errors: true,
  vitals: 0,
  maxPerPage: 10,
  navigations: true,
  ...patch,
})

let ready: Promise<void>

function setup(patch?: Partial<ClientReportsOptions>) {
  const hooks = createHooks<AppHooks>()
  ready = installClientReports({ hooks }, options(patch), "build1")
  return hooks
}

const fire = (type: string, event?: unknown) => (listeners.get(type) ?? []).forEach((fn) => fn(event))
const emit = (type: string, entries: Entry[]) => observers.get(type)!.callback({ getEntries: () => entries })
const hide = () => {
  visibility = "hidden"
  fire("visibilitychange")
}
const dueTimer = () => timers.filter((timer) => timer.live).at(-1)

async function sent(): Promise<ClientReport[]> {
  const bodies = beacons.map((beacon) => beacon.body.text())
  return (await Promise.all(bodies)).flatMap((text) => (JSON.parse(text) as { reports: ClientReport[] }).reports)
}

test("an error report has the fields and limits of 05 13.10 and is sent 1 s after the last error", async () => {
  const hooks = setup()
  await hooks.callHook("page:finish", { name: "about" } as never)
  const error = new Error("x".repeat(1500))
  error.stack = `Error: boom\n    at first (a.js:1:1)\n${"y".repeat(5000)}`
  await hooks.callHook("app:error", createError({ status: 500, message: "wrapped", cause: error }), {
    source: "render",
  })
  expect(beacons).toHaveLength(0)
  const timer = dueTimer()!
  expect(timer.ms).toBe(1000)
  timer.fn()
  const [report] = (await sent()) as Array<Extract<ClientReport, { type: "error" }>>
  expect(beacons[0]!.path).toBe("/_hamur/reports")
  expect(beacons[0]!.body.type).toStartWith("text/plain")
  expect(report).toMatchObject({
    type: "error",
    source: "render",
    status: 500,
    route: "about",
    path: "/about",
    buildId: "build1",
    traceparent: "00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01",
  })
  expect(report.message).toHaveLength(1000)
  expect(report.stack).toHaveLength(4000)
  expect(typeof report.time).toBe("number")
})

test("a later error moves the send back and hidden sends at once", async () => {
  const hooks = setup()
  await hooks.callHook("app:error", createError({ status: 500, message: "one" }), { source: "hook" })
  const first = dueTimer()!
  await hooks.callHook("app:error", createError({ status: 500, message: "two" }), { source: "hook" })
  expect(first.live).toBe(false)
  hide()
  expect((await sent()).map((report) => (report as { message: string }).message)).toEqual(["one", "two"])
})

test("a prerendered document sends nothing until prerenderingchange, then sends the queue once", async () => {
  const waiting: Array<() => void> = []
  let prerendering = true
  g.document = {
    get visibilityState() {
      return visibility
    },
    get prerendering() {
      return prerendering
    },
    addEventListener: (type: string, fn: () => void) => void (type === "prerenderingchange" && waiting.push(fn)),
    querySelector: () => null,
  }
  const hooks = setup()
  await hooks.callHook("app:error", createError({ status: 500, message: "early" }), { source: "hook" })
  dueTimer()!.fn()
  hide()
  expect(beacons).toHaveLength(0)
  expect(waiting).toHaveLength(1)
  prerendering = false
  waiting[0]!()
  expect((await sent()).map((report) => (report as { message: string }).message)).toEqual(["early"])
})

test("the same error twice sends once and the 11th distinct error is dropped", async () => {
  const hooks = setup()
  for (const name of ["a", "a"])
    await hooks.callHook("app:error", createError({ status: 500, message: name }), { source: "hook" })
  for (let i = 0; i < 12; i++)
    await hooks.callHook("app:error", createError({ status: 500, message: `e${i}` }), { source: "hook" })
  hide()
  const messages = (await sent()).map((report) => (report as { message: string }).message)
  expect(messages).toEqual(["a", ...Array.from({ length: 9 }, (_, i) => `e${i}`)])
})

test("a console error queued by logClient is one report, and the same error from app:error is not sent twice", async () => {
  const hooks = setup()
  const error = new Error("shared")
  await hooks.callHook("app:error", createError({ status: 500, message: "shared", cause: error }), {
    source: "navigation",
  })
  const { logClient } = await import("./client-log.ts")
  const original = console.error
  console.error = () => {}
  try {
    logClient("error", error)
    logClient("error", "plain text")
  } finally {
    console.error = original
  }
  hide()
  expect(
    (await sent()).map((report) => [(report as { message: string }).message, (report as { source: string }).source]),
  ).toEqual([
    ["shared", "navigation"],
    ["plain text", "console"],
  ])
})

test("errors: false sends no error reports", async () => {
  const hooks = setup({ errors: false })
  await hooks.callHook("app:error", createError({ status: 500, message: "x" }), { source: "hook" })
  hide()
  expect(beacons).toHaveLength(0)
})

test("without sendBeacon the reports go through fetch with keepalive", async () => {
  g.navigator = {}
  const hooks = setup()
  await hooks.callHook("app:error", createError({ status: 500, message: "x" }), { source: "hook" })
  hide()
  expect(fetched).toHaveLength(1)
  expect(fetched[0]!.path).toBe("/_hamur/reports")
  expect(fetched[0]!.init).toMatchObject({ method: "POST", keepalive: true })
})

test("vitals come from fixed entry lists and go once at the first hidden", async () => {
  setup({ vitals: 1 })
  await ready
  emit("largest-contentful-paint", [{ startTime: 1200 }, { startTime: 1834.4 }])
  emit("paint", [
    { name: "first-paint", startTime: 100 },
    { name: "first-contentful-paint", startTime: 900.2 },
  ])
  emit("navigation", [{ responseStart: 120.6, type: "reload" }])
  emit("layout-shift", [
    { startTime: 100, value: 0.05 },
    { startTime: 600, value: 0.02 },
    { startTime: 5000, value: 0.03 },
    { startTime: 5200, value: 0.5, hadRecentInput: true },
  ])
  emit("event", [
    { interactionId: 1, duration: 80 },
    { interactionId: 1, duration: 250 },
    { interactionId: 0, duration: 900 },
    { interactionId: 2, duration: 56 },
  ])
  fire("pointerdown")
  emit("largest-contentful-paint", [{ startTime: 9000 }])
  expect(observers.get("event")!.init.durationThreshold).toBe(40)
  hide()
  const vitals = Object.fromEntries(
    (await sent()).map((report) => [
      (report as { name: string }).name,
      report as Extract<ClientReport, { type: "vital" }>,
    ]),
  )
  expect(vitals.LCP).toMatchObject({ value: 1834, rating: "good", route: "", path: "/about", navigationType: "reload" })
  expect(vitals.FCP).toMatchObject({ value: 900, rating: "good" })
  expect(vitals.TTFB).toMatchObject({ value: 121, rating: "good" })
  expect(vitals.CLS).toMatchObject({ value: 0.07, rating: "good" })
  expect(vitals.INP).toMatchObject({ value: 250, rating: "needs-improvement" })
  const count = beacons.length
  hide()
  expect(beacons).toHaveLength(count)
})

test("INP is the 98th percentile once there are 50 interactions", async () => {
  setup({ vitals: 1 })
  await ready
  const entries = Array.from({ length: 50 }, (_, i) => ({ interactionId: i + 1, duration: (i + 1) * 10 }))
  emit("event", entries)
  hide()
  expect(((await sent())[0] as { name: string; value: number }).value).toBe(490)
})

test("CLS keeps the largest session window: a gap above 1 s or a window above 5 s starts another", async () => {
  setup({ vitals: 1 })
  await ready
  emit("layout-shift", [
    { startTime: 0, value: 0.1 },
    { startTime: 900, value: 0.1 },
    { startTime: 2500, value: 0.05 },
    { startTime: 3400, value: 0.05 },
    { startTime: 4300, value: 0.05 },
    { startTime: 5200, value: 0.05 },
    { startTime: 6100, value: 0.05 },
    { startTime: 7000, value: 0.05 },
    { startTime: 7600, value: 0.05 },
  ])
  hide()
  expect(((await sent())[0] as { name: string; value: number }).value).toBe(0.3)
})

test("ratings at the threshold edges", () => {
  expect(rate("LCP", 2500)).toBe("good")
  expect(rate("LCP", 2501)).toBe("needs-improvement")
  expect(rate("LCP", 4000)).toBe("needs-improvement")
  expect(rate("LCP", 4001)).toBe("poor")
  expect(rate("INP", 200)).toBe("good")
  expect(rate("INP", 500)).toBe("needs-improvement")
  expect(rate("INP", 501)).toBe("poor")
  expect(rate("CLS", 0.1)).toBe("good")
  expect(rate("CLS", 0.25)).toBe("needs-improvement")
  expect(rate("CLS", 0.26)).toBe("poor")
  expect(rate("FCP", 1800)).toBe("good")
  expect(rate("FCP", 3000)).toBe("needs-improvement")
  expect(rate("TTFB", 800)).toBe("good")
  expect(rate("TTFB", 1800)).toBe("needs-improvement")
  expect(rate("TTFB", 1801)).toBe("poor")
})

test("vitals: 0.5 with Math.random 0.7 observes nothing and sends no vitals", async () => {
  random = 0.7
  const hooks = setup({ vitals: 0.5 })
  expect(observers.size).toBe(0)
  await hooks.callHook("app:error", createError({ status: 500, message: "still reported" }), { source: "hook" })
  hide()
  expect((await sent()).map((report) => report.type)).toEqual(["error"])
})

test("a vital the browser cannot observe is left out, and CLS is 0 when supported and nothing shifted", async () => {
  ;(g.PerformanceObserver as { supportedEntryTypes: string[] }).supportedEntryTypes = ["paint", "layout-shift"]
  setup({ vitals: 1 })
  await ready
  emit("paint", [{ name: "first-contentful-paint", startTime: 500 }])
  hide()
  expect(
    (await sent()).map((report) => [(report as { name: string }).name, (report as { value: number }).value]),
  ).toEqual([
    ["FCP", 500],
    ["CLS", 0],
  ])
})

test("reports go out in requests that stay under the server's body limit", async () => {
  const hooks = setup()
  for (let i = 0; i < 10; i++) {
    const error = new Error(`m${i}`)
    error.stack = `Error\n    at f${i}\n${"s".repeat(4000)}`
    await hooks.callHook("app:error", createError({ status: 500, cause: error }), { source: "hook" })
  }
  hide()
  expect(beacons.length).toBeGreaterThan(1)
  for (const beacon of beacons) expect(beacon.body.size).toBeLessThanOrEqual(16384)
})

test("a burst with maxPerPage 50 goes out in requests of at most 20 reports", async () => {
  const hooks = setup({ maxPerPage: 50, vitals: 1 })
  await ready
  emit("paint", [{ name: "first-contentful-paint", startTime: 500 }])
  for (let i = 0; i < 50; i++)
    await hooks.callHook("app:error", createError({ status: 500, message: `short ${i}` }), { source: "hook" })
  hide()
  expect(beacons.length).toBeGreaterThan(2)
  let total = 0
  for (const beacon of beacons) {
    const { reports } = JSON.parse(await beacon.body.text()) as { reports: unknown[] }
    expect(reports.length).toBeLessThanOrEqual(20)
    total += reports.length
  }
  expect(total).toBeGreaterThanOrEqual(51)
})

test("CJK reports keep every request at 16384 bytes or fewer", async () => {
  const hooks = setup()
  for (let i = 0; i < 8; i++) {
    const error = new Error(`${"漢".repeat(990)}${i}`)
    error.stack = `Error\n    at f${i}\n${"字".repeat(3900)}`
    await hooks.callHook("app:error", createError({ status: 500, cause: error }), { source: "hook" })
  }
  hide()
  expect(beacons.length).toBeGreaterThan(1)
  let total = 0
  for (const beacon of beacons) {
    expect(beacon.body.size).toBeLessThanOrEqual(16384)
    total += (JSON.parse(await beacon.body.text()) as { reports: unknown[] }).reports.length
  }
  expect(total).toBe(8)
})

test("a single report over the cap is sent alone without its stack", async () => {
  const hooks = setup()
  const error = new Error("small")
  error.stack = `Error\n    at f\n${"\u0001".repeat(4000)}`
  await hooks.callHook("app:error", createError({ status: 500, cause: error }), { source: "hook" })
  hide()
  expect(beacons).toHaveLength(1)
  expect(beacons[0]!.body.size).toBeLessThanOrEqual(16384)
})

test("a committed navigation queues one report with pathnames and integer times, at most maxPerPage of them", async () => {
  const hooks = setup({ maxPerPage: 3 })
  const route = (name: string) => ({ name, path: "/b" }) as never
  for (let i = 0; i < 4; i++) {
    const to = route(`r${i}`)
    setNavigationTiming(to, { from: "/a", to: "/b", duration: 412, dataMs: 30, chunkMs: 12, renderMs: 8 })
    await hooks.callHook("page:rendered", to)
  }
  await hooks.callHook("page:rendered", route("untimed"))
  await hooks.callHook("app:error", createError({ status: 500, message: "over" }), { source: "hook" })
  expect(beacons).toHaveLength(0)
  hide()
  const reports = await sent()
  expect(reports.map((report) => report.type)).toEqual(["navigation", "navigation", "navigation", "error"])
  expect(reports[0]).toEqual({
    type: "navigation",
    from: "/a",
    to: "/b",
    duration: 412,
    dataMs: 30,
    chunkMs: 12,
    renderMs: 8,
    route: "r0",
    time: expect.any(Number),
    buildId: "build1",
  } as never)
})

test("navigations: false queues no navigation report", async () => {
  const hooks = setup({ navigations: false })
  const to = { name: "b", path: "/b" } as never
  setNavigationTiming(to, { from: "/a", to: "/b", duration: 1, dataMs: 0, chunkMs: 0, renderMs: 0 })
  await hooks.callHook("page:rendered", to)
  hide()
  expect(beacons).toHaveLength(0)
})

test("navigations have their own maxPerPage count, so ten navigations leave the error reports their budget", async () => {
  const hooks = setup()
  for (let i = 0; i < 12; i++) {
    const to = { name: `r${i}`, path: "/b" } as never
    setNavigationTiming(to, { from: "/a", to: "/b", duration: 1, dataMs: 0, chunkMs: 0, renderMs: 0 })
    await hooks.callHook("page:rendered", to)
  }
  await hooks.callHook("app:error", createError({ status: 500, message: "after navigations" }), { source: "hook" })
  hide()
  const reports = await sent()
  expect(reports.filter((report) => report.type === "navigation")).toHaveLength(10)
  expect(
    reports.filter((report) => report.type === "error").map((report) => (report as { message: string }).message),
  ).toEqual(["after navigations"])
})

test("with chunks on, a finished page reports the new client JS files it fetched and with it off nothing is sent", async () => {
  const resources: Array<{ name: string }> = [
    { name: "https://x.dev/_hamur/0123456789abcdef.js" },
    { name: "https://x.dev/_hamur/app.css" },
    { name: "https://x.dev/logo.png" },
  ]
  const realPerformance = g.performance
  g.performance = { getEntriesByType: () => resources }
  try {
    const hooks = setup({ chunks: installChunkReports })
    await hooks.callHook("page:finish", { name: "home" } as never)
    resources.push({ name: "https://x.dev/_hamur/fedcba9876543210.js" })
    await hooks.callHook("page:finish", { name: "about" } as never)
    await hooks.callHook("page:finish", { name: "about" } as never)
    hide()
    const reports = (await sent()) as Array<Extract<ClientReport, { type: "chunks" }>>
    expect(reports).toEqual([
      { type: "chunks", route: "home", path: "/about", chunks: ["0123456789abcdef.js"], buildId: "build1" },
      { type: "chunks", route: "about", path: "/about", chunks: ["fedcba9876543210.js"], buildId: "build1" },
    ])
    beacons.length = 0
    const off = setup()
    await off.callHook("page:finish", { name: "home" } as never)
    hide()
    expect(beacons).toHaveLength(0)
  } finally {
    g.performance = realPerformance
  }
})

test("with traces on a client navigation is one trace report: navigate, chunk and handler spans under the document's trace, each call sending its span's traceparent", async () => {
  const entries = [
    { name: "https://x.dev/_hamur/0123456789abcdef.js", startTime: 20, duration: 5 },
    { name: "https://x.dev/_hamur/app.css", startTime: 21, duration: 1 },
    { name: "https://x.dev/_hamur/old.js", startTime: 3, duration: 1 },
  ]
  const realPerformance = g.performance
  let clock = 100
  g.performance = { timeOrigin: 1_000_000, now: () => clock, getEntriesByType: () => entries }
  g.location = { pathname: "/about", href: "http://x.dev/about", origin: "http://x.dev" }
  try {
    const hooks = setup({ traces: (app, push, max) => installTraceReports(app, push, max, "/") })
    await hooks.callHook("page:start", { name: "about" } as never, { startTime: 10 })
    await fetch("/_hamur/fn/abc123", { method: "POST", headers: { "x-a": "1" } })
    await fetch("http://x.dev/about/_payload.json")
    await fetch("http://x.dev/about/_search/lang~3Den/_payload.json?_b=b1")
    await fetch("http://other.dev/_hamur/fn/zzz")
    clock = 150
    await hooks.callHook("page:finish", { name: "about" } as never, { startTime: 10, duration: 140 })
    await hooks.callHook("page:finish", { name: "about" } as never, { startTime: 10, duration: 140 })
    hide()
    const [report] = (await sent()) as Array<Extract<ClientReport, { type: "trace" }>>
    const trace = "0af7651916cd43dd8448eb211c80319c"
    const id = report!.spans[0]!.spanId
    expect(report!.spans.map((span) => [span.name, span.traceId, span.parentSpanId])).toEqual([
      ["navigate /about", trace, "b7ad6b7169203331"],
      ["handler abc123", trace, id],
      ["GET /about/_payload.json", trace, id],
      ["GET /about/_search/lang~3Den/_payload.json", trace, id],
      ["chunk 0123456789abcdef.js", trace, id],
    ])
    expect(report!.spans[0]).toMatchObject({ start: 1_000_010, end: 1_000_150 })
    const sentHeaders = fetched.map((call) => (call.init?.headers as Headers | undefined) ?? new Headers())
    expect(sentHeaders.map((headers) => headers.get("traceparent"))).toEqual([
      `00-${trace}-${report!.spans[1]!.spanId}-01`,
      `00-${trace}-${report!.spans[2]!.spanId}-01`,
      `00-${trace}-${report!.spans[3]!.spanId}-01`,
      null,
    ])
    expect(sentHeaders[0]!.get("x-a")).toBe("1")
    beacons.length = 0
    const off = setup()
    await off.callHook("page:start", { name: "about" } as never, { startTime: 10 })
    await off.callHook("page:finish", { name: "about" } as never, { startTime: 10 })
    hide()
    expect(beacons).toHaveLength(0)
  } finally {
    g.performance = realPerformance
  }
})

test("with traces on the measure of a read names the span its request carries, which is the one of the report", async () => {
  g.location = { pathname: "/about", href: "http://x.dev/about", origin: "http://x.dev" }
  performance.clearMeasures()
  setTiming(createTiming())
  try {
    const hooks = setup({ traces: (app, push, max) => installTraceReports(app, push, max, "/") })
    await hooks.callHook("page:start", { name: "about" } as never, { startTime: performance.now() })
    await timedRead("post", "about", true, (traceparent) =>
      fetch("/_hamur/fn/abc123", { headers: { traceparent: traceparent! } }),
    )
    await hooks.callHook("page:finish", { name: "about" } as never, { startTime: 0, duration: 1 })
    hide()
    const [report] = (await sent()) as Array<Extract<ClientReport, { type: "trace" }>>
    const { traceId: trace, spanId: span } = report!.spans.find(({ name }) => name === "handler abc123")!
    const mark = (marks() as PerformanceMeasure[]).find(({ name }) => name === "hamur:read:post")!
    expect(mark.detail.hamur).toEqual({ kind: "read", name: "post", level: "about", trace, span })
    expect((fetched[0]!.init!.headers as Headers).get("traceparent")).toBe(`00-${trace}-${span}-01`)
  } finally {
    setTiming(undefined)
    performance.clearMeasures()
  }
})
