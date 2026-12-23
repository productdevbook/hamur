import { expect, test } from "bun:test"
import type { SpanRow } from "../dev/timeline.ts"
import { clientEvents, formatMs, hookRows, nestSpans, tickStep, timelineRows, type MarkLike } from "./timeline-model.ts"

const TRACE = "0123456789abcdef0123456789abcdef"

const span = (
  spanId: string,
  parentSpanId: string | undefined,
  startTime: number,
  endTime: number,
  name = spanId,
): SpanRow => ({
  traceId: TRACE,
  spanId,
  ...(parentSpanId ? { parentSpanId } : {}),
  name,
  kind: "server",
  startTime,
  endTime,
  status: { code: "unset" },
  attributes: {},
  events: [],
})

const mark = (name: string, startTime: number, duration: number, hamur: Record<string, unknown> = {}): MarkLike => ({
  name,
  startTime,
  duration,
  detail: { devtools: { track: "Hamur" }, hamur },
})

test("nestSpans puts the spans whose parent is the client span at depth 1 and their children below, by start", () => {
  const spans = [
    span("c2", "req", 6, 7),
    span("req", "client", 1, 9, "GET /api/x"),
    span("c1", "req", 2, 5),
    span("g1", "c1", 3, 4),
    span("other", "elsewhere", 1, 2),
  ]
  expect(nestSpans(spans, "client").map(({ span, depth }) => [span.spanId, depth])).toEqual([
    ["req", 1],
    ["c1", 2],
    ["g1", 3],
    ["c2", 2],
  ])
})

test("nestSpans survives a parent cycle", () => {
  expect(nestSpans([span("a", "b", 1, 2), span("b", "a", 1, 2)], "client")).toEqual([])
  expect(
    nestSpans([span("a", "client", 1, 2), span("b", "a", 1, 2), span("a", "b", 1, 2)], "client").map(
      ({ span }) => span.spanId,
    ),
  ).toEqual(["a", "b"])
})

test("clientEvents reads navigation, hydration, middleware and loader marks and the fetches and chunks of Resource Timing, on the epoch axis", () => {
  const events = clientEvents(
    [
      mark("hamur:navigation", 100, 40, { name: "/", phase: "hydrate" }),
      mark("hamur:navigation", 500, 30, { name: "/timeline", phase: "push" }),
      mark("hamur:navigation", 510, 5, { name: "/timeline", phase: "update" }),
      mark("hamur:middleware:auth", 501, 2, { name: "auth" }),
      mark("hamur:loader:timeline", 503, 20, { name: "timeline", trace: TRACE, span: "cccccccccccccccc" }),
      mark("hamur:plugin:a", 1, 1),
      mark("hamur:hook:page:start", 2, 1),
    ],
    [
      { name: "http://localhost:3000/_bun/chunk-1.js", initiatorType: "script", startTime: 120, duration: 5 },
      { name: "http://localhost:3000/api/data?x=1", initiatorType: "fetch", startTime: 600, duration: 9 },
      { name: "http://localhost:3000/_hamur/devtools/api/tabs", initiatorType: "fetch", startTime: 610, duration: 1 },
      { name: "http://localhost:3000/_hamur/reload?x=1", initiatorType: "other", startTime: 1, duration: 1 },
      { name: "http://localhost:3000/logo.png", initiatorType: "img", startTime: 130, duration: 4 },
    ],
    1000,
  )
  expect(events.map((event) => [event.kind, event.name, event.start, event.end])).toEqual([
    ["hydration", "/", 1100, 1140],
    ["chunk", "/_bun/chunk-1.js", 1120, 1125],
    ["navigation", "/timeline", 1500, 1530],
    ["middleware", "auth", 1501, 1503],
    ["loader", "timeline", 1503, 1523],
    ["update", "/timeline", 1510, 1515],
    ["fetch", "/api/data?x=1", 1600, 1609],
  ])
  expect(events.find((event) => event.kind === "loader")).toMatchObject({ trace: TRACE, span: "cccccccccccccccc" })
})

test("timelineRows nests the server spans of a loader's trace under its row and leaves other events alone", () => {
  const events = clientEvents(
    [
      mark("hamur:loader:timeline", 10, 30, { name: "timeline", trace: TRACE, span: "cccccccccccccccc" }),
      mark("hamur:middleware:auth", 5, 1),
    ],
    [],
    0,
  )
  const spans = new Map([
    [TRACE, [span("req", "cccccccccccccccc", 12, 30, "GET /api/timeline"), span("handler", "req", 14, 28, "handler")]],
  ])
  const rows = timelineRows(events, spans)
  expect(rows.map((row) => [row.kind, row.label, row.depth])).toEqual([
    ["middleware", "auth", 0],
    ["loader", "timeline", 0],
    ["server", "GET /api/timeline", 1],
    ["server", "handler", 2],
  ])
  expect(timelineRows(events, new Map()).map((row) => row.kind)).toEqual(["middleware", "loader"])
})

test("hookRows adds the app hooks' marks to the runner's build and server hooks and sorts by total time", () => {
  const rows = hookRows(
    [
      { hook: "build:before", kind: "build", calls: 1, totalMs: 40 },
      { hook: "request", kind: "server", calls: 3, totalMs: 6 },
    ],
    [
      mark("hamur:hook:page:start", 1, 2),
      mark("hamur:hook:page:start", 5, 3),
      mark("hamur:hook:app:created", 0, 50),
      mark("hamur:plugin:x", 0, 99),
    ],
  )
  expect(rows).toEqual([
    { hook: "app:created", kind: "app", calls: 1, totalMs: 50 },
    { hook: "build:before", kind: "build", calls: 1, totalMs: 40 },
    { hook: "request", kind: "server", calls: 3, totalMs: 6 },
    { hook: "page:start", kind: "app", calls: 2, totalMs: 5 },
  ])
})

test("formatMs and tickStep", () => {
  expect(formatMs(1.234)).toBe("1.2 ms")
  expect(formatMs(1234)).toBe("1.23 s")
  expect(tickStep(100)).toBe(20)
  expect(tickStep(7)).toBe(2)
  expect(tickStep(1000)).toBe(200)
})

test("a read is a row of its own kind with its level, and the server spans of its request nest below it", () => {
  const events = clientEvents(
    [
      mark("hamur:read:post", 10, 30, { name: "post", level: "blog-slug", trace: TRACE, span: "cccccccccccccccc" }),
      mark("hamur:read:stock", 11, 4, { name: "stock", level: "layout:default" }),
    ],
    [],
    0,
  )
  expect(events.map(({ detail }) => detail)).toEqual([
    { level: "blog-slug", trace: TRACE, span: "cccccccccccccccc" },
    { level: "layout:default" },
  ])
  const spans = new Map([[TRACE, [span("req", "cccccccccccccccc", 12, 30, "GET")]]])
  expect(timelineRows(events, spans).map((row) => [row.kind, row.label, row.depth])).toEqual([
    ["read", "post", 0],
    ["server", "GET", 1],
    ["read", "stock", 0],
  ])
})
