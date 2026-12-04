import { afterEach, expect, test } from "bun:test"
import { join } from "node:path"
import { createLogger } from "../../log/index.ts"
import { createServerMetrics, deltaSnapshot, type MetricsSnapshot } from "./metrics.ts"
import { createOtlpMetricExporter, encodeMetrics } from "./otlp-metrics.ts"
import type { SpanAttributes } from "./trace.ts"

const FIXTURE = join(import.meta.dir, "../../../../../tests/fixtures/otlp/metrics.json")
const RESOURCE: SpanAttributes = {
  "service.name": "shop",
  "service.version": "1.2.3",
  "telemetry.sdk.name": "hamur",
  "telemetry.sdk.language": "webjs",
  "telemetry.sdk.version": "0.0.1",
}

const SNAPSHOT: MetricsSnapshot = {
  start: 1761382800000,
  time: 1761382860000,
  metrics: [
    {
      name: "shop.orders",
      description: "Orders placed.",
      unit: "{order}",
      type: "counter",
      points: [{ attributes: { payment: "card" }, value: 3 }],
    },
    {
      name: "shop.queue.depth",
      description: "",
      unit: "{item}",
      type: "gauge",
      points: [{ attributes: {}, value: 2.5 }],
    },
    {
      name: "http.server.request.duration",
      description: "Duration of HTTP server requests.",
      unit: "s",
      type: "histogram",
      points: [
        {
          attributes: { "http.request.method": "GET", "http.route": "/posts/:id", "http.response.status_code": 200 },
          sum: 0.75,
          count: 3,
          bounds: [0.1, 1],
          buckets: [1, 2, 0],
        },
      ],
    },
  ],
}

interface Stub {
  url: string
  requests: Array<{ url: string; headers: Headers; body: string }>
  stop(): void
}

const stubs: Stub[] = []
function collector(): Stub {
  const requests: Stub["requests"] = []
  const server = Bun.serve({
    port: 0,
    async fetch(request) {
      requests.push({ url: new URL(request.url).pathname, headers: request.headers, body: await request.text() })
      return new Response("{}", { status: 200, headers: { "content-type": "application/json" } })
    },
  })
  const made = { url: `http://localhost:${server.port}`, requests, stop: () => void server.stop(true) }
  stubs.push(made)
  return made
}
afterEach(() => {
  for (const made of stubs.splice(0)) made.stop()
})

const log = () => createLogger({ level: "debug", sink: { write() {} } })

test("the body of a counter, a gauge and the request histogram equals the fixture byte for byte", async () => {
  const made = collector()
  const exporter = createOtlpMetricExporter({ endpoint: `${made.url}/v1/metrics` }, {}, log(), RESOURCE, "cumulative")
  await exporter!.export(SNAPSHOT)
  expect(made.requests).toHaveLength(1)
  expect(made.requests[0]!.headers.get("content-type")).toBe("application/json")
  expect(made.requests[0]!.body).toBe(await Bun.file(FIXTURE).text())
  expect(made.requests[0]!.body).toBe(JSON.stringify(encodeMetrics(SNAPSHOT, RESOURCE, "cumulative")))
})

test("delta temporality is 1, cumulative 2; a fractional counter is a double and an integer one an int", () => {
  const counter = (value: number): MetricsSnapshot => ({
    start: 0,
    time: 1000,
    metrics: [{ name: "n", description: "", unit: "", type: "counter", points: [{ attributes: {}, value }] }],
  })
  const sum = (snapshot: MetricsSnapshot, temporality: "cumulative" | "delta") =>
    (
      encodeMetrics(snapshot, {}, temporality).resourceMetrics[0]!.scopeMetrics[0]!.metrics[0] as {
        sum: { aggregationTemporality: number; dataPoints: Array<Record<string, unknown>> }
      }
    ).sum
  expect(sum(counter(2), "delta").aggregationTemporality).toBe(1)
  expect(sum(counter(2), "cumulative").aggregationTemporality).toBe(2)
  expect(sum(counter(2), "delta").dataPoints[0]!.asInt).toBe("2")
  expect(sum(counter(0.5), "delta").dataPoints[0]!.asDouble).toBe(0.5)
})

test("endpoint: the config as is, the metrics env as is, the base env with /v1/metrics, none is off", async () => {
  const made = collector()
  const send = (config: Parameters<typeof createOtlpMetricExporter>[0], env: Record<string, string>) =>
    createOtlpMetricExporter(config, env, log(), RESOURCE, "cumulative")!.export(SNAPSHOT)
  await send({ endpoint: `${made.url}/custom` }, { OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: "http://no.invalid/x" })
  await send(
    {},
    {
      OTEL_EXPORTER_OTLP_METRICS_ENDPOINT: `${made.url}/metrics-only`,
      OTEL_EXPORTER_OTLP_ENDPOINT: "http://no.invalid",
    },
  )
  await send(undefined, { OTEL_EXPORTER_OTLP_ENDPOINT: `${made.url}/` })
  expect(made.requests.map((request) => request.url)).toEqual(["/custom", "/metrics-only", "/v1/metrics"])
  expect(createOtlpMetricExporter({}, {}, log(), RESOURCE, "cumulative")).toBeUndefined()
  expect(
    createOtlpMetricExporter(false, { OTEL_EXPORTER_OTLP_ENDPOINT: made.url }, log(), RESOURCE, "cumulative"),
  ).toBeUndefined()
})

test("headers: the config wins over OTEL_EXPORTER_OTLP_METRICS_HEADERS, which wins over OTEL_EXPORTER_OTLP_HEADERS", async () => {
  const made = collector()
  const endpoint = `${made.url}/v1/metrics`
  await createOtlpMetricExporter(
    { endpoint, headers: { authorization: "config" } },
    { OTEL_EXPORTER_OTLP_METRICS_HEADERS: "authorization=metrics" },
    log(),
    RESOURCE,
    "cumulative",
  )!.export(SNAPSHOT)
  await createOtlpMetricExporter(
    { endpoint },
    { OTEL_EXPORTER_OTLP_METRICS_HEADERS: "authorization=metrics", OTEL_EXPORTER_OTLP_HEADERS: "authorization=all" },
    log(),
    RESOURCE,
    "cumulative",
  )!.export(SNAPSHOT)
  await createOtlpMetricExporter(
    { endpoint },
    { OTEL_EXPORTER_OTLP_HEADERS: "authorization=all" },
    log(),
    RESOURCE,
    "cumulative",
  )!.export(SNAPSHOT)
  expect(made.requests.map((request) => request.headers.get("authorization"))).toEqual(["config", "metrics", "all"])
})

test("a snapshot without metrics posts nothing", async () => {
  const made = collector()
  await createOtlpMetricExporter({ endpoint: `${made.url}/v1/metrics` }, {}, log(), RESOURCE, "delta")!.export({
    start: 0,
    time: 1,
    metrics: [],
  })
  expect(made.requests).toHaveLength(0)
})

test("deltaSnapshot: counters and histograms as differences from the last one, gauges and unmoved points left out", () => {
  const before: MetricsSnapshot = {
    start: 0,
    time: 1000,
    metrics: [
      {
        name: "c",
        description: "",
        unit: "",
        type: "counter",
        points: [
          { attributes: { a: 1 }, value: 2 },
          { attributes: { a: 2 }, value: 5 },
        ],
      },
      { name: "g", description: "", unit: "", type: "gauge", points: [{ attributes: {}, value: 1 }] },
      {
        name: "h",
        description: "",
        unit: "s",
        type: "histogram",
        points: [{ attributes: {}, sum: 1, count: 2, bounds: [1], buckets: [1, 1] }],
      },
    ],
  }
  const after: MetricsSnapshot = {
    start: 0,
    time: 2000,
    metrics: [
      {
        name: "c",
        description: "",
        unit: "",
        type: "counter",
        points: [
          { attributes: { a: 1 }, value: 3 },
          { attributes: { a: 2 }, value: 5 },
          { attributes: { a: 3 }, value: 1 },
        ],
      },
      { name: "g", description: "", unit: "", type: "gauge", points: [{ attributes: {}, value: 9 }] },
      {
        name: "h",
        description: "",
        unit: "s",
        type: "histogram",
        points: [{ attributes: {}, sum: 3.5, count: 3, bounds: [1], buckets: [1, 2] }],
      },
    ],
  }
  expect(deltaSnapshot(after, before)).toEqual({
    start: 1000,
    time: 2000,
    metrics: [
      {
        name: "c",
        description: "",
        unit: "",
        type: "counter",
        points: [
          { attributes: { a: 1 }, value: 1 },
          { attributes: { a: 3 }, value: 1 },
        ],
      },
      {
        name: "h",
        description: "",
        unit: "s",
        type: "histogram",
        points: [{ attributes: {}, sum: 2.5, count: 1, bounds: [1], buckets: [0, 1] }],
      },
    ],
  })
  expect(deltaSnapshot(after, undefined).start).toBe(0)
})

test("createServerMetrics with delta posts what each request recorded, once, and starts no timer", async () => {
  const made = collector()
  const server = createServerMetrics(
    { otlp: { endpoint: `${made.url}/v1/metrics` } },
    { baseURL: "/", env: {}, log: log(), resource: RESOURCE, delta: true },
  )
  server.begin()
  server.end("GET", "/a", 200, 0.02)
  await server.flush()
  await server.flush()
  server.begin()
  server.end("GET", "/a", 200, 0.3)
  await server.flush()
  const bodies = made.requests.map(
    (request) =>
      JSON.parse(request.body).resourceMetrics[0].scopeMetrics[0].metrics as Array<{
        name: string
        histogram: { aggregationTemporality: number; dataPoints: Array<{ count: string }> }
      }>,
  )
  expect(bodies).toHaveLength(2)
  for (const metrics of bodies) {
    expect(metrics.map((metric) => metric.name)).toEqual(["http.server.request.duration"])
    expect(metrics[0]!.histogram.aggregationTemporality).toBe(1)
    expect(metrics[0]!.histogram.dataPoints[0]!.count).toBe("1")
  }
  await server.close()
})

test("createServerMetrics on a long-lived process exports cumulative metrics at close", async () => {
  const made = collector()
  const server = createServerMetrics(
    { otlp: {} },
    { baseURL: "/", env: { OTEL_EXPORTER_OTLP_ENDPOINT: made.url }, log: log(), resource: RESOURCE },
  )
  server.begin()
  server.end("GET", undefined, 200, 0.02)
  await server.close()
  expect(made.requests.map((request) => request.url)).toEqual(["/v1/metrics"])
  const metrics = JSON.parse(made.requests[0]!.body).resourceMetrics[0].scopeMetrics[0].metrics as Array<{
    name: string
    histogram?: { aggregationTemporality: number }
  }>
  expect(metrics.map((metric) => metric.name)).toEqual(["http.server.request.duration", "http.server.active_requests"])
  expect(metrics[0]!.histogram!.aggregationTemporality).toBe(2)
})
